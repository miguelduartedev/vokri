import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse } from 'csv-parse/sync';
import { inspectCourse } from '@/backup/course-validation';
import { inspectDatabase, schemaObjects } from '@/backup/validation';
import { courseLessons, courseUnits, introductionForms, packageRevision, resolveLesson } from '@/domain/course';
import { validateUnit } from '@/domain/course/schema';
import { counterpartCueSets, enterStep, evaluate, exerciseAt, nextPracticeRoute } from '@/domain/course/interaction';
import { authoredPresentation } from '@/i18n/authored-course';
import { getVocabularyItem } from '@/domain/vocabulary/registry';
import { migrateLearning } from '@/learning/database';
import { LearningStore } from '@/learning/store';
import { cardsTables, inventory, walkLesson } from './course-fixture';
import { testDatabase } from './learning-db';

const fi = courseLessons('fi');
const units = new Set(['unit.fi-ext-shopping', 'unit.fi-ext-dates']);
const lessons = fi.filter(({ unitId }) => units.has(unitId));

const ledger = parse(readFileSync('docs/curriculum/vocabulary/finnish_a1_extension_vocabulary_occurrences.csv'), {
  columns: true,
}) as { lessonId: string; wordId: string; lesson: string; role: string; forms: string }[];

it('encodes the ten reserved IDs, prerequisite edges, exact vocabulary forms and 140 minutes', () => {
  expect(courseUnits('fi')).toHaveLength(12);
  expect(fi).toHaveLength(66);
  expect(courseLessons('sv')).toHaveLength(124);
  expect(packageRevision('fi')).toBe(11);
  const lexical = fi.flatMap((unit) => unit.lesson.steps.flatMap((step) => introductionForms(unit, step)))
    .filter(({ target }) => target.startsWith('vocab.'));
  const targets = new Set(lexical.map(({ target }) => target));
  const productive = new Set(lexical.filter(({ role }) => role === 'production').map(({ target }) => target));
  expect([targets.size, productive.size, targets.size - productive.size]).toEqual([271, 190, 81]);
  expect(() => resolveLesson('fi', 'lesson.fi-ext-past.say-what-happened')).toThrow();
  const allocations = ledger.filter(({ lesson }) => /^(11|12)\./u.test(lesson));
  const distinct = <T>(values: T[]) => [...new Set(values)];
  expect(lessons.map(({ lesson }) => lesson.id)).toEqual(distinct(allocations.map(({ lessonId }) => lessonId))
    .flatMap((id, i, ids) => i === 3 ? [id, 'lesson.fi-ext-shopping.make-a-shop-choice']
      : i === ids.length - 1 ? [id, 'lesson.fi-ext-dates.choose-an-appointment'] : [id]));
  expect(lessons.map(({ lesson }) => lesson.prerequisites)).toEqual(
    lessons.map((_, i) => [lessons[i - 1]?.lesson.id ?? 'lesson.fi-ext-housing.check-the-key-collection']),
  );
  expect(lessons.reduce((minutes, unit) => minutes + unit.lesson.minutes[0], 0)).toBe(140);
  expect(allocations.filter(({ role }) => role === 'P')).toHaveLength(22);
  expect(allocations.filter(({ role }) => role === 'R')).toHaveLength(23);
  expect(allocations.filter(({ role }) => role === 'M').map(({ wordId }) => wordId))
    .toEqual(['vocab.kuitti', 'vocab.tunti', 'vocab.minuutti', 'vocab.myohassa']);
  for (const unit of lessons) {
    validateUnit(unit);
    const expected = allocations.filter(({ lessonId }) => lessonId === unit.lesson.id).flatMap(({ wordId, role, forms }) => {
      expect(getVocabularyItem({ languageId: 'fi', wordId })).toBeDefined();
      return forms.split(' | ').map((form) => ({ target: wordId, form, role: role === 'R' ? 'recognition' : 'production' }));
    });
    const observed = unit.lesson.steps.flatMap((step) => introductionForms(unit, step))
      .filter(({ target }) => target.startsWith('vocab.'))
      .map(({ target, form, role }) => ({ target, form, role }));
    expect(observed).toEqual(expected);
  }
});

function routeFixture(suffix: string, parallel: boolean) {
  const unit = lessons.find(({ lesson }) => lesson.id.endsWith(suffix))!;
  const step = unit.lesson.steps.find((step) => step.kind === 'checkpoint')!;
  if (step.kind !== 'checkpoint' || !step.routes) throw Error('Missing checkpoint');
  const variants = {
    primary: step.routes.primary.id,
    parallel: step.routes.parallel.id,
  };
  const variant = variants[parallel ? 'parallel' : 'primary'];
  const route = [0, 1, 2].map((turn) => exerciseAt(unit.lesson, step.id, turn, variant)!);
  const score = (turn: number, raw: string | null, assisted = false, dimensions: string[] = []) =>
    evaluate(unit.lesson, route[turn], 1, route[turn].id, raw, assisted, false, dimensions);
  return { unit, step, variant, variants, route, score };
}

it.each([
  { parallel: false, fit: 'b', chooseWrong: 'a', item: 'paitaa', size: 'M', wrongSize: 'S', stock: 'paidat' },
  { parallel: true, fit: 'a', chooseWrong: 'b', item: 'takkia', size: 'L', wrongSize: 'M', stock: 'takit' },
])('preserves independent shopping evidence and scoped correction on route $parallel', (sample) => {
  const { unit, step, variant, variants, route, score } = routeFixture('make-a-shop-choice', sample.parallel);
  expect(variants).toEqual({ primary: 'fi-shopping-primary', parallel: 'fi-shopping-parallel' });
  expect(route.map((e) => e.capability)).toEqual(['choose', 'request', 'stock']);
  expect(score(0, sample.fit).dimensions).toEqual({ Fit: 'demonstrated', Price: 'demonstrated' });
  expect(score(0, sample.chooseWrong).dimensions).toEqual({ Fit: 'difficulty', Price: 'demonstrated' });
  expect(step.visitorRepairs?.[route[1].id]?.selectionId).toBe(route[0].id);
  expect(score(1, `Saanko sovittaa tätä ${sample.item}?\n${sample.size}`)).toMatchObject({
    classification: 'accepted', assisted: false, assistedDimensions: ['Garment'],
    dimensions: { Request: 'demonstrated', Garment: 'demonstrated', Size: 'demonstrated' },
  });
  expect(score(1, `Voinko sovittaa tätä ${sample.item}?\nKoko ${sample.wrongSize}.`).dimensions)
    .toEqual({ Request: 'demonstrated', Garment: 'demonstrated', Size: 'difficulty' });
  expect(score(1, `Voinko sovittaa tätä ${sample.item}?\nKoko ${sample.size}.`, false, ['Size']))
    .toMatchObject({ assistedDimensions: ['Size', 'Garment'], assisted: false });
  expect(score(2, `Punaiset ${sample.stock}.`)).toMatchObject({ classification: 'accepted', assisted: false });
  expect(score(2, `Punainen ${sample.stock}`).dimensions)
    .toEqual({ Agreement: 'difficulty', 'Plural noun': 'demonstrated' });
  expect(score(2, null).assisted).toBe(true);
  expect(nextPracticeRoute(step, variant).id).toBe(sample.parallel ? variants.primary : variants.parallel);
  const attempt = enterStep(unit.lesson, step.id, 1, [], [], variant);
  expect(attempt).toMatchObject({ variant, child: 1, disclosed: [route[0].id] });
});

it.each([
  { parallel: false, slot: 'b', badSlot: 'a', date: '3.5.', hour: '16', badHour: '15.30', probe: 'viidentenä toukokuuta', partial: 'viides toukokuuta' },
  { parallel: true, slot: 'a', badSlot: 'b', date: '5.6.', hour: '15', badHour: '14.30', probe: 'kolmantena kesäkuuta', partial: 'kolmas kesäkuuta' },
])('keeps schedule, proposal and date-form evidence distinct on route $parallel', (sample) => {
  const { unit, step, variants, variant, route, score } = routeFixture('choose-an-appointment', sample.parallel);
  expect(variants).toEqual({ primary: 'fi-dates-primary', parallel: 'fi-dates-parallel' });
  expect(route.map((e) => e.capability)).toEqual(['choose', 'suggest', 'date']);
  expect(score(0, sample.slot).dimensions).toEqual({
    'Viable slot': 'demonstrated', 'Indoor suitability': 'demonstrated', Duration: 'demonstrated', Cutoff: 'demonstrated',
  });
  expect(score(0, sample.badSlot).dimensions).toMatchObject({
    'Viable slot': 'difficulty', 'Indoor suitability': 'difficulty', Duration: 'demonstrated', Cutoff: 'demonstrated',
  });
  expect(score(1, `Käykö ${sample.date} kello ${sample.hour}:00?`).classification).toBe('accepted');
  expect(score(1, `Sopiiko ${sample.date} kello ${sample.badHour}?`).dimensions)
    .toMatchObject({ Date: 'demonstrated', Time: 'difficulty' });
  expect(score(2, sample.probe)).toMatchObject({
    classification: 'accepted', dimensions: { 'Ordinal form': 'demonstrated', 'Month form': 'demonstrated' },
  });
  expect(score(2, sample.partial).dimensions).toEqual({ 'Ordinal form': 'difficulty', 'Month form': 'demonstrated' });
  expect(score(2, sample.probe.replaceAll('ä', 'a'))?.classification).not.toBe('accepted');
  expect(score(2, sample.probe, true).assisted).toBe(true);
  expect(JSON.stringify(route.slice(0, 2))).not.toContain(sample.probe);
  expect(enterStep(unit.lesson, step.id, 2, [], [], variant).disclosed).toEqual(route.slice(0, 2).map((e) => e.id));
});

it('shows the fitting reply only on the next child and preserves assessed Finnish sources', () => {
  const unit = lessons.find(({ lesson }) => lesson.id.endsWith('write-an-order'))!;
  const step = unit.lesson.steps.find((step) => step.kind === 'checkpoint')!;
  const question = exerciseAt(unit.lesson, step.id, 0)!;
  const reply = exerciseAt(unit.lesson, step.id, 1)!;
  expect(question.stimulus).toBeNull();
  expect(question.prompt).not.toContain('huomenna');
  expect(reply.stimulus).toContain('Tule huomenna kello kolme.');
  for (const locale of ['en', 'sv', 'fi'] as const) {
    const display = authoredPresentation(unit, locale, 'sv')!;
    expect(display.exercise(reply.id, 'sv')?.stimulus).toBeUndefined();
  }
});

it('covers every stable teaching and exercise field, with Swedish-only replacement cues', () => {
  for (const unit of lessons) {
    for (const locale of ['en', 'sv', 'fi'] as const) {
      const display = authoredPresentation(unit, locale, 'sv')!;
      if (locale !== 'en') {
        expect(display.title).toBeTruthy();
        expect(display.objective).toBeTruthy();
        expect(display.completion).toBeTruthy();
      }
      for (const step of unit.lesson.steps) {
        if ('encounters' in step) {
          const blocks = display.blocks(step.id, step.blocks);
          for (const [i, block] of blocks.entries()) {
            if (block.kind === 'example') {
              expect(block.text).toBe(step.blocks[i].text);
              expect(block.translationLocale).toBe('sv');
            } else if (locale !== 'en') expect(block.text).not.toBe(step.blocks[i].text);
          }
          for (const { target, form, sense } of introductionForms(unit, step)) {
            if (target.startsWith('vocab.')) expect(display.sense(step.id, target, form, sense)).toBeTruthy();
          }
        }
        if (step.kind === 'checkpoint' && locale !== 'en') {
          expect(display.checkpoint(step.id)?.instruction).toBeTruthy();
          if (step.routes) expect(display.checkpoint(step.id)?.route(step.routes.parallel.id)).toBeTruthy();
        }
      }
      for (const exercise of unit.lesson.exercises) {
        const translated = display.exercise(exercise.id, 'sv')!;
        if (locale !== 'en') {
          expect(translated.instruction).toBeTruthy();
          expect(translated.feedback('correct')).toBeTruthy();
          for (const key of Object.keys(exercise.feedback.specific)) expect(translated.feedback('specific', key)).toBeTruthy();
          for (const key of Object.keys(exercise.feedback.near ?? {})) expect(translated.feedback('near', key)).toBeTruthy();
        }
        expect(translated.stimulus).toBeUndefined();
        if (exercise.cue) {
          expect(translated.cue?.locale).toBe('sv');
          expect(translated.cue?.text).not.toBe(exercise.cue.text);
          expect(exercise.accepted).not.toContain(translated.cue?.text);
          expect(display.exercise(exercise.id, 'fi')?.cue).toEqual({
            locale: 'en', text: exercise.cue.text,
          });
        }
      }
    }
  }
});

it('unlocks both registered units and recovers saved Swedish writing, feedback and original receipts', () => {
  const dir = mkdtempSync(join(tmpdir(), 'vokri-fi-shopping-dates-'));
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
    const cards = inventory(db, cardsTables);
    const first = lessons[0].lesson.id;
    expect(() => course.begin('fi', first)).toThrow('Complete the preceding lesson first.');
    const earlier = fi.slice(0, fi.findIndex(({ lesson }) => lesson.id === first));
    for (const unit of earlier) walkLesson(course, course.begin('fi', unit.lesson.id));
    const foundations = course.foundationsReport('fi');
    expect(foundations).toHaveLength(8);

    for (const unit of lessons) {
      const { lesson } = unit;
      expect(course.recommended('fi').lesson.id).toBe(lesson.id);
      const lessonAttempt = course.begin('fi', lesson.id, { counterpart: 'sv' });
      expect(lessonAttempt.checkpoint.foundationsCounterpart).toBe('finnish-extension-sv-v1');
      const final = lesson.id.endsWith('make-a-shop-choice') || lesson.id.endsWith('choose-an-appointment');
      const fitting = lesson.id.endsWith('write-an-order');
      if (!final && !fitting) {
        walkLesson(course, lessonAttempt);
        continue;
      }

      const atWriting = walkLesson(course, lessonAttempt, ({ checkpoint }) =>
        final ? checkpoint.variant !== undefined && checkpoint.child === 1
          : checkpoint.stepId.endsWith('.shop-reply') && checkpoint.child === 0);
      const active = atWriting.checkpoint;
      const ex = exerciseAt(lesson, active.stepId, active.child, active.variant)!;
      course.draft(atWriting, ex.accepted[0]);
      const drafted = course.current('fi', lesson.id)!;
      course = reopen();
      expect(course.begin('fi', lesson.id, { counterpart: 'en' })).toEqual(drafted);
      if (ex.cue) {
        const frozen = counterpartCueSets[drafted.checkpoint.foundationsCounterpart!].counterpart;
        expect(authoredPresentation(unit, 'fi', 'en')!.exercise(ex.id, frozen)?.cue?.locale).toBe('sv');
      }
      course.act(drafted, { type: 'submit', raw: ex.accepted[0] });
      const pending = course.current('fi', lesson.id)!;
      course = reopen();
      expect(course.current('fi', lesson.id)).toEqual(pending);
      if (fitting) {
        expect(pending.checkpoint.child).toBe(0);
        expect(ex.stimulus).toBeNull();
        course.act(pending, { type: 'continue' });
        const afterFeedback = course.current('fi', lesson.id)!;
        expect(afterFeedback.checkpoint.child).toBe(1);
        expect(exerciseAt(lesson, active.stepId, 1)?.stimulus).toContain('Tule huomenna');
        walkLesson(course, afterFeedback);
        continue;
      }

      walkLesson(course, pending);
      const original = inventory(db, ['course_completions']);
      const practice = course.begin('fi', lesson.id, { practice: true });
      expect(practice.checkpoint.variant).toBe(lesson.id.includes('shopping') ? 'fi-shopping-parallel' : 'fi-dates-parallel');
      expect(practice.checkpoint.foundationsCounterpart).toBeUndefined();
      walkLesson(course, practice, () => false, true);
      expect(inventory(db, ['course_completions'])).toEqual(original);
    }

    expect(course.completed('fi').size).toBe(66);
    expect(course.extensionComplete('fi')).toBe(false);
    expect(course.extensionReport('fi')).toEqual([]);
    expect(course.foundationsReport('fi')).toEqual(foundations);
    expect(inventory(db, cardsTables)).toEqual(cards);
    inspectDatabase(db, schemaObjects(db));
    inspectCourse(db);
  } finally {
    db.closeSync();
    rmSync(dir, { recursive: true, force: true });
  }
});
