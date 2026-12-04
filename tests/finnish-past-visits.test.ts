import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse } from 'csv-parse/sync';
import { inspectDatabase, schemaObjects } from '@/backup/validation';
import past from '@/content/course/fi-ext-past.json';
import visits from '@/content/course/fi-ext-visits.json';
import { courseLessons, introductionForms, resolveLesson } from '@/domain/course';
import { counterpartCueSets, evaluate, exerciseAt, normalizeResponse } from '@/domain/course/interaction';
import { validateUnit, type CourseUnit } from '@/domain/course/schema';
import { authoredPresentation } from '@/i18n/authored-course';
import { migrateLearning } from '@/learning/database';
import { LearningStore } from '@/learning/store';
import { cardsTables, inventory, walkLesson } from './course-fixture';
import { testDatabase } from './learning-db';

const allFinnish = courseLessons('fi');
const fi = allFinnish.slice(0, allFinnish.findIndex(({ unitId }) => unitId === 'unit.fi-ext-work'));
const packages = [past, visits];
const lessons = fi.filter(({ unitId }) => packages.some((p) => p.unitId === unitId));
const introduced = (unit: CourseUnit) => unit.lesson.steps.flatMap((step) => introductionForms(unit, step))
  .filter(({ target }) => target.startsWith('vocab.'));
const proposal = lessons[8];
const writing = proposal.lesson.exercises.find((e) => e.kind === 'text_input' && e.selfCheck)!;
const checkpoint = (unit: CourseUnit) => {
  const step = unit.lesson.steps.at(-1)!;
  if (step.kind !== 'checkpoint' || !step.routes) throw Error('Missing checkpoint');
  return { ...step, routes: step.routes };
};

it('registers the reserved lesson chain, exact forms and stable manuscript content', () => {
  expect([new Set(fi.map(({ unitId }) => unitId)).size, fi.length, courseLessons('sv').length]).toEqual([14, 76, 124]);
  expect(lessons.map(({ lesson }) => lesson.id)).toEqual([
    'say-what-happened', 'tell-a-short-sequence', 'fill-in-a-past-report', 'say-what-did-not-happen', 'send-a-weekend-report',
    'choose-what-to-bring', 'find-place-by-landmark', 'answer-an-invitation', 'offer-another-plan', 'settle-a-visit',
  ].map((name, i) => `lesson.${i < 5 ? 'fi-ext-past' : 'fi-ext-visits'}.${name}`));
  expect(lessons.map(({ lesson }) => lesson.minutes[0])).toEqual([14,14,15,15,16,14,14,14,15,16]);

  const ledger = parse(readFileSync('docs/curriculum/vocabulary/finnish_a1_extension_vocabulary_occurrences.csv'), { columns: true }) as {
    lessonId: string; wordId: string; forms: string; role: string; sense: string; unitId: string;
  }[];
  const allocations = ledger.filter(({ unitId }) => packages.some((pkg) => pkg.unitId === unitId));
  expect(Object.fromEntries(['P','R','M','F'].map((role) => [role, allocations.filter((r) => r.role === role).length])))
    .toEqual({ P: 17, R: 15, M: 2, F: 15 });
  expect(allocations.filter(({ role }) => role === 'M').map(({ wordId }) => wordId)).toEqual(['vocab.eilen', 'vocab.poyta']);

  for (const [i, unit] of lessons.entries()) {
    validateUnit(unit);
    expect(unit.lesson.prerequisites).toEqual([lessons[i - 1]?.lesson.id ?? 'lesson.fi-ext-dates.choose-an-appointment']);
    expect(unit.source.contentRevision).toBe(1);
    expect(unit.lesson.normalization.profile).toBe('N1');
    const expected = allocations.filter(({ lessonId }) => lessonId === unit.lesson.id).flatMap(({ wordId, role, forms, sense }) =>
      forms.split(' | ').map((form) => ({ target: wordId, form, sense, role: role === 'R' ? 'recognition' : 'production' })));
    expect(introduced(unit)).toEqual(expected);
  }
  expect(introduced(lessons[4])).toEqual([]);
  expect(introduced(lessons[9])).toEqual([]);
  const targets = new Set(fi.flatMap(introduced).map(({ target }) => target));
  const productive = new Set(fi.flatMap(introduced).filter(({ role }) => role === 'production').map(({ target }) => target));
  expect([targets.size, productive.size, targets.size - productive.size]).toEqual([303, 209, 94]);
  expect(resolveLesson('fi', 'lesson.fi-ext-work.read-a-shift-board').lesson.prerequisites).toEqual([lessons.at(-1)!.lesson.id]);

  for (const pkg of packages) {
    const manuscript = readFileSync(pkg.source.manuscript, 'utf8');
    const authoredKeys = Array.from(manuscript.matchAll(/^\*\*Accepted\*\* (.+)$/gm), ([, line]) =>
      Array.from(line.matchAll(/`([^`]+)`/g), ([, answer]) => answer.replaceAll('\\n', '\n')));
    expect(authoredKeys).toEqual(pkg.lessons.flatMap((lesson) => lesson.exercises.map((e) => e.accepted)));
    const sources = Array.from(manuscript.matchAll(/^\x60{3}text\n([\s\S]*?)\n\x60{3}$/gm), ([, lines]) => lines);
    expect(sources).toEqual(pkg.lessons.flatMap((lesson) => lesson.exercises.flatMap((e) => e.stimulus ? [e.stimulus] : [])));
  }
});

function routeAt(unit: CourseUnit, route: 'primary' | 'parallel') {
  const step = checkpoint(unit);
  const items = (route === 'primary' ? step.children : step.parallel!).map((_, i) =>
    exerciseAt(unit.lesson, step.id, i, step.routes[route].id)!);
  const score = (turn: number, raw: string | null, assisted = false) =>
    evaluate(unit.lesson, items[turn], 1, items[turn].id, raw, assisted);
  return { items, score };
}

it.each([
  { route: 'primary', where: 'library', report: 'Ostin tiistaina kahvia.', present: 'Tiistaina ostan kahvia.',
    negative: 'Eilen en mennyt kouluun.', wrongPlace: 'En mennyt eilen kirjastoon.' },
  { route: 'parallel', where: 'shop', report: 'Join teetä perjantaina.', present: 'Perjantaina juon teetä.',
    negative: 'Eilen en mennyt kauppaan.', wrongPlace: 'En mennyt eilen kouluun.' },
] as const)('checks the $route weekend report with separate past, time, polarity and destination evidence', (sample) => {
  const { items, score } = routeAt(lessons[4], sample.route);
  expect(items.map((e) => e.capability)).toEqual(['locate', 'report', 'correct']);
  expect(score(0, sample.where).classification).toBe('accepted');
  expect(score(1, sample.report).dimensions).toEqual({ Event: 'demonstrated', Time: 'demonstrated', 'Past form': 'demonstrated' });
  expect(score(1, sample.present).dimensions).toEqual({ Event: 'demonstrated', Time: 'demonstrated', 'Past form': 'difficulty' });
  expect(score(2, sample.negative).classification).toBe('accepted');
  expect(score(2, sample.wrongPlace).dimensions).toMatchObject({
    Polarity: 'demonstrated', Destination: 'difficulty', 'Negative past': 'demonstrated',
  });
  expect(score(2, sample.negative, true).assisted).toBe(true);
});

it.each([
  { route: 'primary', item: 'mehua', reason: 'Perjantai ei sovi. Olen töissä.', day: 'lauantai', hour: 16,
    label: 'door', reply: 'Sopii. Odotan oven edessä.' },
  { route: 'parallel', item: 'salaattia', reason: 'Lauantai ei sovi. Olen töissä.', day: 'sunnuntai', hour: 17,
    label: 'table', reply: 'Sopii. Odotan pöydän vieressä.' },
] as const)('checks the $route visit without revealing the reply or scoring writing support as reading support', (sample) => {
  const unit = lessons[9];
  const { items, score } = routeAt(unit, sample.route);
  expect(items.map((e) => e.capability)).toEqual(['amount', 'propose', 'read-reply']);
  expect(items[0].stimulus).toContain(`vähän ${sample.item}`);
  expect(score(0, 'some').dimensions).toEqual({ Item: 'demonstrated', Amount: 'demonstrated' });
  expect(score(0, 'plenty').dimensions).toEqual({ Item: 'demonstrated', Amount: 'difficulty' });
  const reply = `${sample.reason} Sopiiko ${sample.day} kello ${sample.hour}:00?`;
  expect(score(1, reply).classification).toBe('accepted');
  expect(score(1, reply.replace('töissä', 'toissa')).classification).toBe('unresolved');
  expect(score(1, `${sample.reason} Sopiiko ${sample.day} kello ${sample.hour - 1}?`).dimensions)
    .toMatchObject({ Reason: 'demonstrated', Day: 'demonstrated', Time: 'difficulty' });
  expect(JSON.stringify(items.slice(0, 2))).not.toContain(sample.reply);
  expect(items[2].stimulus).toBe(sample.reply);
  expect(score(2, sample.label)).toMatchObject({ classification: 'accepted', assisted: false, modality: 'written_recognition' });
});

it('localises each turn and checklist and preserves target text, cue selection and writing participation semantics', () => {
  for (const unit of lessons) {
    for (const locale of ['en', 'sv', 'fi'] as const) {
      const presentation = authoredPresentation(unit, locale, 'sv')!;
      for (const ex of unit.lesson.exercises) {
        const rendered = presentation.exercise(ex.id, 'sv')!;
        expect(rendered.stimulus).toBeUndefined();
        if (locale !== 'en') expect(rendered.instruction).toBeTruthy();
        if (ex.cue) {
          expect(rendered.cue).toMatchObject({ locale: 'sv', text: expect.any(String) });
          expect(presentation.exercise(ex.id, 'fi')?.cue).toEqual({ locale: 'en', text: ex.cue.text });
          if (locale === 'fi') {
            const instruction = normalizeResponse(rendered.instruction!, unit.lesson.normalization);
            for (const answer of ex.accepted)
              expect(instruction).not.toContain(normalizeResponse(answer, unit.lesson.normalization));
          }
        }
      }
    }
  }
  for (const locale of ['fi','sv'] as const) {
    const display = authoredPresentation(proposal, locale, 'sv')!.exercise(writing.id, 'sv')!;
    for (const item of ['time','reason','proposal','readable']) expect(display.checklist(item)).toBeTruthy();
  }
  expect(() => evaluate(proposal.lesson, writing, 1, writing.id, null, false)).toThrow('Enter or choose an answer.');
  const result = evaluate(proposal.lesson, writing, 1, writing.id, 'Torstai sopii minulle.', false);
  expect(result).toMatchObject({ classification: 'unresolved', observations: [], model: writing.accepted[0] });
  expect(result.capability).toBeUndefined();
});

it('reopens the frozen proposal and withheld-reply boundaries and preserves original receipts during alternate practice', () => {
  const dir = mkdtempSync(join(tmpdir(), 'vokri-fi-past-visits-'));
  const file = join(dir, 'course.db');
  let db = testDatabase(file);
  const reopen = () => {
    db.closeSync();
    db = testDatabase(file);
    return new LearningStore(db, () => true).course;
  };

  try {
    migrateLearning(db);
    let { course } = new LearningStore(db, () => true);
    expect(() => course.begin('fi', lessons[0].lesson.id)).toThrow('Complete the preceding lesson first.');
    const cards = inventory(db, cardsTables);
    for (const unit of fi.slice(0, 66)) walkLesson(course, course.begin('fi', unit.lesson.id));
    const foundations = course.foundationsReport('fi');
    expect(foundations).toHaveLength(8);

    for (const unit of lessons) {
      const id = unit.lesson.id;
      expect(course.recommended('fi').lesson.id).toBe(id);
      const a = course.begin('fi', id, { counterpart: 'sv' });
      if (unit === proposal) {
        const writingAttempt = walkLesson(course, a, ({ checkpoint }) => checkpoint.stepId.endsWith('.write-an-alternative-plan'));
        expect(course.latest(writingAttempt, writing.id)).toBeUndefined();
        expect(() => course.act(writingAttempt, { type: 'submit', raw: null })).toThrow();
        course.draft(writingAttempt, 'Torstai sopii minulle.');
        const draft = course.current('fi', id)!;
        course = reopen();
        expect(course.begin('fi', id, { counterpart: 'en' })).toEqual(draft);
        const cue = counterpartCueSets[draft.checkpoint.foundationsCounterpart!].counterpart;
        expect(authoredPresentation(unit, 'fi', 'en')?.exercise(writing.id, cue)?.cue?.locale).toBe('sv');
        expect(course.latest(draft, writing.id)).toBeUndefined();
        course.act(draft, { type: 'submit', raw: draft.checkpoint.draft });
        const pending = course.current('fi', id)!;
        course = reopen();
        expect(course.current('fi', id)).toEqual(pending);
        expect(course.latest(pending, writing.id)?.outcome).toMatchObject({ classification: 'unresolved', observations: [] });
        walkLesson(course, pending);
      } else if (unit === lessons[4] || unit === lessons[9]) {
        const atWriting = walkLesson(course, a, ({ checkpoint }) => checkpoint.variant !== undefined && checkpoint.child === 1);
        const step = checkpoint(unit);
        const route = routeAt(unit, 'primary');
        expect(atWriting.checkpoint.variant).toBe(step.routes.primary.id);
        course.act(atWriting, { type: 'submit', raw: null });
        const pending = course.current('fi', id)!;
        expect(pending.checkpoint.pending).toBe(true);
        course = reopen();
        expect(course.begin('fi', id, { counterpart: 'en' })).toEqual(pending);
        expect(exerciseAt(unit.lesson, step.id, pending.checkpoint.child, pending.checkpoint.variant)?.id).toBe(route.items[1].id);
        expect(pending.checkpoint.disclosed).not.toContain(route.items[2].id);
        course.act(pending, { type: 'continue' });
        const next = course.current('fi', id)!;
        expect(exerciseAt(unit.lesson, step.id, next.checkpoint.child, next.checkpoint.variant)?.id).toBe(route.items[2].id);
        const original = walkLesson(course, next);
        if (unit === lessons[9])
          expect(course.latest(original, route.items[2].id)?.outcome).toMatchObject({ assisted: false, classification: 'accepted' });
        const receipt = inventory(db, ['course_completions']);
        const practice = course.begin('fi', id, { practice: true, counterpart: 'en' });
        expect(practice.checkpoint.variant).toBe(step.routes.parallel.id);
        expect(practice.checkpoint.foundationsCounterpart).toBeUndefined();
        walkLesson(course, practice);
        expect(inventory(db, ['course_completions'])).toEqual(receipt);
      } else {
        walkLesson(course, a);
      }
    }
    expect(course.completed('fi').size).toBe(76);
    expect(course.foundationsReport('fi')).toEqual(foundations);
    expect(course.extensionComplete('fi')).toBe(false);
    expect(course.extensionReport('fi')).toEqual([]);
    expect(inventory(db, cardsTables)).toEqual(cards);
    inspectDatabase(db, schemaObjects(db));
  } finally {
    db.closeSync();
    rmSync(dir, { recursive: true, force: true });
  }
});
