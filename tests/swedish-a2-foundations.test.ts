import { learningStepWithoutPresentationIds } from './course-fixture';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse } from 'csv-parse/sync';
import { courseLessons, courseUnits, introductionForms, resolveLesson, unitLessons } from '@/domain/course';
import { practicalProgress } from '@/domain/course/progress';
import { evaluate, exerciseAt } from '@/domain/course/interaction';
import { validateUnit } from '@/domain/course/schema';
import { inspectDatabase, schemaObjects } from '@/backup/validation';
import { extensionExit } from '@/domain/course/extension';
import { migrateLearning } from '@/learning/database';
import { LearningStore } from '@/learning/store';
import { bilingualInventory } from './backup-inventory';
import { cardsTables, inventory, walkLesson } from './course-fixture';
import { testDatabase } from './learning-db';

const restaurantFirst = 'lesson.restaurant-requests.read-the-menu';
const first = 'lesson.food-preferences.read-the-meal-plan';
const packageNames = {
  'food-preferences': 'food-and-preferences',
  'restaurant-requests': 'at-the-restaurant',
  'working-day': 'work-and-professions',
  'work-history': 'talking-about-the-past-at-work',
} as const;
type UnitKey = keyof typeof packageNames;
const docs = 'docs/curriculum/swedish/';
const occurrence = parse(readFileSync(docs + 'vocabulary/a2_foundations_vocabulary_occurrences.csv'), { columns: true }) as {
  unitId: string; lessonId: string; role: string; wordId: string; forms: string; sense: string;
}[];

it.each([
  ['food-preferences', 75, { P: 11, R: 3, N: 1 }],
  ['restaurant-requests', 76, { P: 9, R: 4, M: 2 }],
  ['working-day', 92, { P: 11, R: 4, M: 1, F: 2 }],
  ['work-history', 77, { P: 7, R: 2, M: 3, F: 2 }],
] as const)('reconciles all %s records and taught form/sense roles', (key, minutes, counts) => {
  const pkg = JSON.parse(readFileSync('src/content/course/sv-' + packageNames[key] + '.json', 'utf8'));
  const authored = Array.from(readFileSync(pkg.source.manuscript, 'utf8').matchAll(/^~~~json\n(.*)\n~~~$/gm), ([, row]) => JSON.parse(row));
  const { lessons, ...metadata } = pkg;
  expect(authored.shift()).toEqual(metadata);
  for (const { steps, exercises, ...header } of lessons) {
    expect(authored.shift()).toEqual(header);
    const used: string[] = [];
    for (const step of steps) {
      expect(authored.shift()).toEqual(learningStepWithoutPresentationIds(step));
      const uses: string[] = step.exerciseId ? [step.exerciseId] : [...step.children ?? [], ...step.parallel ?? []];
      for (const id of uses) {
      const exercise = exercises.find((e: { id: string }) => e.id === id);
      const manuscript = authored.shift();
      expect(manuscript).toEqual(exercise.selfCheck
        ? { ...exercise, selfCheck: exercise.selfCheck.map(({ text }: { text: string }) => text) }
        : exercise);
    }
      used.push(...uses);
    }
    expect(exercises.map((e: { id: string }) => e.id).sort()).toEqual(used.sort());
  }
  expect(authored).toEqual([]);

  const all = courseLessons('sv');
  const actual: string[] = [];
  const productive = new Set<string>();
  const reached = new Map<string, 'production' | 'recognition' | 'support'>();
  const candidate = all.filter((u) => u.unitId === 'unit.' + key);
  expect(candidate).toHaveLength(key === 'working-day' ? 6 : 5);
  expect(candidate.reduce((total, { lesson }) => total + lesson.minutes[0], 0)).toBe(minutes);
  for (const unit of all.slice(0, all.indexOf(candidate.at(-1)!) + 1)) {
    const inside = candidate.includes(unit);
    if (inside) {
      validateUnit(unit);
      expect(unit.lesson.prerequisites).toEqual([all[all.indexOf(unit) - 1].lesson.id]);
    }
    for (const step of unit.lesson.steps) {
      for (const form of introductionForms(unit, step)) {
        if (!form.target.startsWith('sv-')) continue;
        if (form.role === 'production') productive.add(form.target + '|' + form.form);
        if (reached.get(form.target) !== 'production') reached.set(form.target, form.role);
        if (inside) actual.push([unit.lesson.id, form.target, form.role, form.form, form.sense].join('|'));
      }
      if (!inside) continue;
      const uses = step.kind === 'exercise' ? [step.exerciseId] :
        step.kind === 'checkpoint' ? [...step.children, ...step.parallel ?? []] : [];
      for (const id of uses) {
        const ex = unit.lesson.exercises.find((e) => e.id === id)!;
        if (ex.kind === 'text_input' && ex.scoredForm)
          expect(productive.has(ex.scored[0] + '|' + ex.scoredForm)).toBe(true);
        expect(ex.reviewCandidate).toBe(false);
      }
    }
  }
  if (key === 'work-history') {
    expect(reached.size).toBe(339);
    expect([...reached.values()].filter((role) => role === 'production')).toHaveLength(233);
    expect([...reached.values()].filter((role) => role === 'recognition')).toHaveLength(106);
  }
  if (key === 'restaurant-requests') {
    expect(reached.size).toBe(315);
    expect([...reached.values()].filter((role) => role === 'production')).toHaveLength(211);
    expect([...reached.values()].filter((role) => role === 'recognition')).toHaveLength(104);
  }
  const exact = occurrence.filter((r) => r.unitId === 'unit.' + key && 'PRMFGN'.includes(r.role));
  expect(exact.reduce<Record<string, number>>((acc, r) => ({ ...acc, [r.role]: (acc[r.role] ?? 0) + 1 }), {})).toEqual(counts);
  expect(actual.sort()).toEqual(exact.flatMap((r) => r.forms.split(' | ').map((form) =>
    [r.lessonId, r.wordId, 'PMFN'.includes(r.role) ? 'production' : 'recognition', form, r.sense].join('|'),
  )).sort());
});

function grade(unit: UnitKey, key: string, raw: string | null) {
  const id = 'ex.' + unit + '.' + key;
  const { lesson } = courseLessons('sv').find((u) => u.lesson.exercises.some((e) => e.id === id))!;
  return evaluate(lesson, lesson.exercises.find((e) => e.id === id)!, 1, id, raw, false);
}

it('keeps form evidence separate from practical shopping, judgement and belief', () => {
  const unit = 'food-preferences';
  expect(grade(unit, 'rice-inquiry', 'Har vi bröd?').dimensions)
    .toMatchObject({ Inquiry: 'demonstrated', Ingredient: 'difficulty' });
  expect(grade(unit, 'taste-message', 'Jag gillar maten').dimensions)
    .toMatchObject({ 'Taste judgement': 'demonstrated', 'Opinion clause': 'unverified' });
  expect(grade(unit, 'few-probe', 'få').observations).toEqual([]);
  expect(grade(unit, 'few-probe', 'fa').classification).not.toBe('accepted');
  expect(grade(unit, 'stock-labels', 'Få ägg\nMycket ris').dimensions)
    .toMatchObject({ 'Egg quantity': 'difficulty', 'Rice quantity': 'demonstrated' });
  expect(grade(unit, 'belief-fresh', 'Kim tror att Lo äter inte ris.').dimensions).toMatchObject({
    'Belief holder': 'demonstrated', 'Diet subject': 'demonstrated', Food: 'demonstrated',
    Polarity: 'demonstrated', Uncertainty: 'demonstrated', 'Negation order': 'difficulty',
  });
  expect(grade(unit, 'belief-fresh', 'Lo tror att Kim inte äter ris.').dimensions).toMatchObject({
    'Belief holder': 'difficulty', 'Diet subject': 'difficulty', 'Negation order': 'demonstrated',
  });
  expect(grade(unit, 'meal-primary-write', 'Fyra ägg.\nIngen mjölk.').dimensions)
    .toMatchObject({ Amount: 'demonstrated', Exclusion: 'difficulty' });
  expect(grade(unit, 'meal-parallel-write', 'Lite ris.').dimensions).toMatchObject({ Amount: 'demonstrated' });
  expect(grade(unit, 'meal-parallel-write', 'Lite ris.\nIngen mjölk.').classification).toBe('accepted');
  expect(grade(unit, 'meal-primary-probe', null).assisted).toBe(true);
});

it('continues from the original A1 exit and scopes help from the shopping decision', () => {
  const db = testDatabase();
  try {
    migrateLearning(db);
    const store = new LearningStore(db, () => true);
    bilingualInventory(store);
    const { course } = store;
    expect(course.recommended('sv').lesson.id).toBe(courseLessons('sv')[0].lesson.id);
    expect(() => course.begin('sv', first)).toThrow('preceding lesson');
    expect(store.wordMatch.pool('sv', { source: 'unit', unitId: 'unit.food-preferences' })).toEqual([]);
    for (const group of courseUnits('sv').filter((u) => u.stageId !== 'stage.a2-confidence')) {
      for (const { lesson } of group.lessons) {
        const attempt = course.begin('sv', lesson.id);
        walkLesson(course, attempt);
      }
    }
    expect(course.recommended('sv').lesson.id).toBe(first);
    expect(course.extensionComplete('sv')).toBe(true);
    expect(course.foundationsComplete('sv')).toBe(true);
    store.wordMatch.start('sv', { source: 'learned', size: 10 });
    const cardState = inventory(db, [...cardsTables, 'word_match']);
    const foundationReport = course.foundationsEvidence('sv');
    const extensionReport = course.extensionEvidence('sv');
    const originalA1 = course.current('sv', extensionExit.lessonId);

    const meals = courseUnits('sv').find((u) => u.unitId === 'unit.food-preferences')!;
    for (const { lesson } of meals.lessons.slice(0, -1)) walkLesson(course, course.begin('sv', lesson.id));
    const { lesson } = meals.lessons.at(-1)!;
    let a = walkLesson(course, course.begin('sv', lesson.id), (s) => s.checkpoint.variant === 'meal-plan-primary');
    expect(exerciseAt(lesson, a.checkpoint.stepId, a.checkpoint.child, a.checkpoint.variant)?.id)
      .toBe('ex.food-preferences.meal-primary-select');
    course.act(a, { type: 'submit', raw: 'b' });
    a = course.current('sv', lesson.id)!;
    expect(a.checkpoint.pending).toBeTruthy();
    expect(a.checkpoint.child).toBe(0);
    course.act(a, { type: 'continue' });
    a = course.current('sv', lesson.id)!;
    course.draft(a, 'Fyra ägg.\nInget kött.');
    const restored = new LearningStore(db, () => true).course;
    a = restored.current('sv', lesson.id)!;
    expect(a.checkpoint).toMatchObject({ child: 1, draft: 'Fyra ägg.\nInget kött.', variant: 'meal-plan-primary' });
    const answer = restored.act(a, { type: 'submit', raw: a.checkpoint.draft })!;
    expect(answer.assistedDimensions).toEqual(['Amount', 'Exclusion']);
    const done = walkLesson(restored, restored.current('sv', lesson.id)!);
    const probe = lesson.exercises.find((e) => e.id.endsWith('meal-primary-probe'))!;
    expect(restored.latest(done, probe.id)?.outcome).toMatchObject({ assisted: false, dimensions: { 'Negation order': 'demonstrated' } });
    const attempt = restored.begin('sv', lesson.id, { practice: true });
    expect(attempt.checkpoint.variant).toBe('meal-plan-parallel');
    walkLesson(restored, attempt);
    expect(restored.completed('sv').has(lesson.id)).toBe(true);
    expect(restored.current('sv', extensionExit.lessonId)).toEqual(originalA1);
    expect(restored.foundationsEvidence('sv')).toEqual(foundationReport);
    expect(restored.extensionEvidence('sv')).toEqual(extensionReport);
    expect(inventory(db, [...cardsTables, 'word_match'])).toEqual(cardState);
    const learned = store.wordMatch.pool('sv', { source: 'unit', unitId: meals.unitId }).map((p) => p.wordId);
    expect(learned).toContain('sv-ris-e7450e85');
    expect(store.course.encountered('sv').has('sv-ris-e7450e85')).toBe(true);
    expect(restored.recommended('sv').lesson.id).toBe(restaurantFirst);
    expect(resolveLesson('sv', first).stageId).toBe('stage.a2-confidence');
  } finally {
    db.closeSync();
  }
});

it('separates ingredient, object, replacement and the causal clause in Unit 18', () => {
  const unit = 'restaurant-requests';
  expect(grade(unit, 'menu-missing-milk', 'b').classification).toBe('conflict');
  expect(grade(unit, 'table-location-write', 'Glaset är bredvid menyn.').dimensions)
    .toMatchObject({ Location: 'demonstrated', 'Position verb': 'unverified' });
  expect(grade(unit, 'table-location-write', 'Glaset står vid dörren.').dimensions)
    .toMatchObject({ Location: 'difficulty', 'Position verb': 'demonstrated' });
  expect(grade(unit, 'polite-request-frame', 'Jag skulle vilja ha soppa.').observations).toEqual([]);
  expect(grade(unit, 'restaurant-primary-ask', 'Finns det fisk i soppan?').classification).toBe('accepted');
  expect(grade(unit, 'restaurant-parallel-ask', 'Innehåller soppan fisk?').dimensions)
    .toMatchObject({ Inquiry: 'demonstrated', Ingredient: 'difficulty' });
  expect(grade(unit, 'restaurant-primary-confirm', 'Jag tar soppan. Jag äter inte fisk.').dimensions)
    .toMatchObject({ Replacement: 'difficulty', Restriction: 'demonstrated' });
  expect(grade(unit, 'restaurant-parallel-confirm', 'Jag tar brödet. Jag vill inte ha mjölk.').classification)
    .toBe('accepted');
  expect(grade(unit, 'restaurant-parallel-confirm', 'Jag brukar undvika mjölk.').classification)
    .toBe('unresolved');
  expect(grade(unit, 'restaurant-primary-form', 'Lo väljer ris eftersom hon äter inte kött.').dimensions)
    .toMatchObject({ Reason: 'demonstrated', 'Reason link': 'demonstrated', 'Negation order': 'difficulty' });
  expect(grade(unit, 'restaurant-parallel-form', 'Mira väljer soppa. Mira äter inte bröd.').dimensions)
    .toMatchObject({ Reason: 'demonstrated', 'Reason link': 'unverified', 'Negation order': 'unverified' });
});

it('restores a pending ingredient question, scopes later correction, and preserves the first sitting', () => {
  const directory = mkdtempSync(join(tmpdir(), 'vokri-restaurant-test-'));
  const path = join(directory, 'restored.db');
  const db = testDatabase();
  let restore: ReturnType<typeof testDatabase> | undefined;
  try {
    migrateLearning(db);
    const schema = schemaObjects(db);
    const { course } = new LearningStore(db, () => true);
    const all = courseLessons('sv');
    const last = unitLessons('sv', 'unit.restaurant-requests').at(-1)!;
    for (const { lesson } of all.slice(0, all.indexOf(last))) walkLesson(course, course.begin('sv', lesson.id));
    const { lesson } = last;
    const exAt = (a: ReturnType<typeof course.begin>) =>
      exerciseAt(lesson, a.checkpoint.stepId, a.checkpoint.child, a.checkpoint.variant)!;
    let a = walkLesson(course, course.begin('sv', lesson.id), (s) => s.checkpoint.variant === 'restaurant-primary');
    expect(exAt(a).stimulus).not.toContain('Soppan innehåller fisk');
    course.draft(a, 'Innehåller soppan mjölk?');
    a = course.current('sv', lesson.id)!;
    course.act(a, { type: 'submit', raw: a.checkpoint.draft });
    a = course.current('sv', lesson.id)!;
    expect(a.checkpoint.pending).toBe(true);
    db.runSync('VACUUM INTO ?', path);
    restore = testDatabase(path);
    inspectDatabase(restore, schema);
    restore.closeSync();
    restore = testDatabase(path);
    const replay = new LearningStore(restore, () => true).course;
    expect(replay.current('sv', lesson.id)).toEqual(a);

    replay.act(a, { type: 'continue' });
    a = replay.current('sv', lesson.id)!;
    expect(exAt(a).stimulus).toBe('Soppan innehåller fisk. Riset är utan fisk.');
    expect(replay.act(a, { type: 'submit', raw: 'b' })).toMatchObject({
      modality: 'written_recognition', assisted: false, classification: 'accepted',
    });
    a = replay.current('sv', lesson.id)!;
    replay.act(a, { type: 'continue' });
    a = replay.current('sv', lesson.id)!;
    expect(exAt(a).stimulus).not.toContain('Riset är utan fisk');
    const partial = replay.act(a, { type: 'submit', raw: 'Jag tar ris.' })!;
    expect(partial.dimensions).toMatchObject({ Replacement: 'demonstrated', Restriction: 'unverified' });
    const main = walkLesson(replay, replay.current('sv', lesson.id)!);
    expect(main.status).toBe('completed');
    expect(replay.freshCheckpoint(main)).toBe(false);
    expect(replay.completed('sv').size).toBe(90);
    expect(replay.completed('fi').size).toBe(0);
    expect(replay.extensionComplete('sv')).toBe(true);
    expect(replay.recommended('sv').lesson.id).toBe('lesson.working-day.describe-a-job-task');

    const completed = inventory(restore, ['course_completions']);
    a = replay.begin('sv', lesson.id, { practice: true });
    expect(a.checkpoint.variant).toBe('restaurant-parallel');
    const ask = exAt(a);
    replay.act(a, { type: 'submit', raw: null });
    a = replay.current('sv', lesson.id)!;
    expect(exAt(a)).toBe(ask);
    replay.act(a, { type: 'continue' });
    a = replay.current('sv', lesson.id)!;
    expect(exAt(a).stimulus).toBe('Soppan innehåller mjölk. Brödet är utan mjölk.');
    replay.act(a, { type: 'submit', raw: 'a' });
    a = replay.current('sv', lesson.id)!;
    replay.act(a, { type: 'continue' });
    a = replay.current('sv', lesson.id)!;
    const supported = replay.act(a, { type: 'submit', raw: 'Jag tar brödet. Jag vill inte ha mjölk.' });
    expect(supported).toMatchObject({
      classification: 'accepted', assisted: false, assistedDimensions: ['Replacement'],
      dimensions: { Replacement: 'demonstrated', Restriction: 'demonstrated' },
    });
    expect(walkLesson(replay, replay.current('sv', lesson.id)!).status).toBe('completed');
    expect(inventory(restore, ['course_completions'])).toEqual(completed);
    inspectDatabase(restore, schema);
  } finally {
    restore?.closeSync();
    db.closeSync();
    rmSync(directory, { recursive: true, force: true });
  }
});

it('separates origin, purpose and infinitive-marker evidence in work messages', () => {
  const unit = 'working-day';
  expect(grade(unit, 'trip-origin-here', 'härifrån').classification).toBe('accepted');
  expect(grade(unit, 'trip-origin-there', 'därifrån').classification).toBe('accepted');
  expect(grade(unit, 'trip-origin-home', 'hem').classification).toBe('conflict');
  expect(grade(unit, 'shift-primary-origin', 'Jag åker hem klockan ett.').dimensions)
    .toMatchObject({ Source: 'difficulty', 'Origin form': 'difficulty', 'Departure time': 'demonstrated' });
  expect(grade(unit, 'shift-parallel-origin', 'Jag åker från kontoret klockan två.').dimensions)
    .toMatchObject({ Source: 'demonstrated', 'Origin form': 'unverified', 'Departure time': 'demonstrated' });
  for (const raw of ['Jag försöker byta pass.', 'Jag försöker att byta pass.'])
    expect(grade(unit, 'shift-marker-optional', raw).classification).toBe('accepted');
  expect(grade(unit, 'shift-marker-bare', 'Jag kan att hjälpa dig.').classification).toBe('conflict');
  expect(grade(unit, 'shift-marker-required', 'Jag har tid hjälpa dig.').classification).toBe('conflict');
  expect(grade(unit, 'purpose-fresh-form', 'Jag åker hem eftersom jag måste meddela chefen.').dimensions)
    .toMatchObject({ Destination: 'demonstrated', Purpose: 'demonstrated', Infinitive: 'unverified' });
  expect(grade(unit, 'shift-parallel-request', 'Kan vi byta pass till 15.00? Jag åker till butiken för att hämta nyckeln.').dimensions)
    .toMatchObject({ Request: 'demonstrated', Time: 'demonstrated', Purpose: 'difficulty', 'Purpose form': 'demonstrated' });
  expect(grade(unit, 'shift-primary-reply', 'a').classification).toBe('accepted');
  expect(grade(unit, 'shift-parallel-reply', 'a').classification).toBe('conflict');
  expect(grade(unit, 'shift-parallel-reply', 'b').classification).toBe('accepted');
});

it('keeps self-assessed work writing ungraded, restores its draft and gates the shift reply', () => {
  const db = testDatabase();
  try {
    migrateLearning(db);
    const store = new LearningStore(db, () => true);
    const { course } = store;
    const all = courseLessons('sv');
    const unit = unitLessons('sv', 'unit.working-day');
    for (const { lesson } of all.slice(0, all.indexOf(unit[4])))
      walkLesson(course, course.begin('sv', lesson.id));
    const lesson = unit[4].lesson;
    const at = (a: ReturnType<typeof course.begin>) => {
      const c = a.checkpoint;
      return exerciseAt(lesson, c.stepId, c.child, c.variant);
    };
    let a = walkLesson(course, course.begin('sv', lesson.id), (s) => at(s)?.id.endsWith('own-message') === true);
    const ex = at(a)!;
    expect(ex.stimulus).not.toContain(ex.accepted[0]);
    const raw = 'Jag kan inte komma klockan tio.\nKan vi ses vid kontoret halv två?';
    course.draft(a, raw);
    const restored = new LearningStore(db, () => true).course;
    a = restored.current('sv', lesson.id)!;
    expect(a.checkpoint).toMatchObject({ draft: raw, pending: false });
    expect(restored.latest(a, ex.id)).toBeUndefined();
    for (const answer of [raw, ex.accepted[0]]) {
      const result = grade('working-day', 'shift-own-message', answer);
      expect(result).toMatchObject({ classification: 'unresolved', observations: [], canRetry: false });
      expect(result.capability).toBeUndefined();
      expect(result.dimensions).toBeUndefined();
    }
    expect(restored.act(a, { type: 'submit', raw })).toMatchObject({ classification: 'unresolved', canRetry: false });
    a = new LearningStore(db, () => true).course.current('sv', lesson.id)!;
    expect(a.checkpoint.pending).toBe(true);
    expect(restored.latest(a, ex.id)).toMatchObject({ raw, outcome: { model: ex.accepted[0] } });
    const practice = practicalProgress('sv', restored.responses('sv').filter((row) => row.exerciseId === ex.id));
    expect(practice.recent).toMatchObject([{ description: expect.stringContaining('A model was shown for comparison.') }]);
    expect(practice.revisit).toEqual([]);
    walkLesson(restored, a);

    const shift = unit.at(-1)!.lesson;
    const current = () => restored.current('sv', shift.id)!;
    a = walkLesson(restored, restored.begin('sv', shift.id),
      (s) => s.checkpoint.variant === 'shift-primary' && s.checkpoint.child === 1);
    restored.act(a, { type: 'submit', raw: null });
    a = new LearningStore(db, () => true).course.current('sv', shift.id)!;
    expect(a.checkpoint).toMatchObject({ child: 1, pending: true });
    restored.act(a, { type: 'continue' });
    a = current();
    expect(exerciseAt(shift, a.checkpoint.stepId, a.checkpoint.child, a.checkpoint.variant)?.stimulus).toBe('Ja, 14.00 passar.');
    expect(restored.act(a, { type: 'submit', raw: 'a' })).toMatchObject({ classification: 'accepted', assisted: false });
    walkLesson(restored, current());
    const original = inventory(db, ['course_completions']);
    a = restored.begin('sv', shift.id, { practice: true });
    expect(a.checkpoint.variant).toBe('shift-parallel');
    const alternate = walkLesson(restored, a);
    expect(alternate.status).toBe('completed');
    expect(restored.latest(alternate, 'ex.working-day.shift-parallel-reply')?.outcome.classification).toBe('accepted');
    expect(inventory(db, ['course_completions'])).toEqual(original);
    expect(store.wordMatch.pool('sv', { source: 'unit', unitId: 'unit.working-day' }).length).toBeGreaterThan(3);
    inspectDatabase(db, schemaObjects(db));
  } finally {
    db.closeSync();
  }
});

it('separates past event, relative date, current status and requested tense', () => {
  const unit = 'work-history';
  expect(grade(unit, 'worklog-plan', 'c').classification).toBe('accepted');
  expect(grade(unit, 'status-unknown', 'c').classification).toBe('accepted');
  expect(grade(unit, 'status-unknown', 'a').classification).toBe('conflict');
  expect(grade(unit, 'dated-fresh-detail', 'Noor jobbade hemma i går.').dimensions)
    .toMatchObject({ Event: 'demonstrated', 'Actual date': 'difficulty', Reporter: 'demonstrated' });
  expect(grade(unit, 'dated-fresh-detail', 'Den 10 juni jobbade Noor hemma.').classification).toBe('accepted');
  expect(grade(unit, 'status-yet-form', 'Rapporten är inte klar ännu.').dimensions)
    .toMatchObject({ 'Report open': 'demonstrated', Perfect: 'unverified' });
  expect(grade(unit, 'experience-followup', 'Har du jobbat på kontor?').classification).toBe('accepted');
  expect(grade(unit, 'experience-followup', 'Jobbar du på ett kontor?').dimensions)
    .toMatchObject({ 'Work site': 'demonstrated', 'Experience question': 'difficulty' });
  expect(grade(unit, 'handover-primary-write',
    'I tisdags kontrollerade Mira rapporten på kontoret.\nEn annan uppgift är inte klar ännu.').dimensions)
    .toMatchObject({ Date: 'difficulty', Action: 'demonstrated', 'Current status': 'demonstrated' });
  expect(grade(unit, 'handover-parallel-write',
    'I tisdags lämnade Noor nyckeln i butiken.\nRapporten är klar.').dimensions)
    .toMatchObject({ Date: 'demonstrated', Actor: 'demonstrated', 'Current status': 'difficulty' });
  expect(grade(unit, 'handover-primary-tense', 'I tisdags jobbade Lo hemma.').classification).toBe('accepted');
  expect(grade(unit, 'handover-parallel-tense', 'Den här veckan jobbade Kim på kontoret.').dimensions)
    .toMatchObject({ 'Work fact': 'demonstrated', 'Tense form': 'difficulty' });
  expect(grade(unit, 'handover-parallel-tense', 'Den här veckan har Kim jobbat hemma.').dimensions)
    .toMatchObject({ 'Work fact': 'difficulty', 'Tense form': 'demonstrated' });
});

it('keeps both handover routes separate and opens Unit 20 directly from the shift checkpoint', () => {
  const db = testDatabase();
  try {
    migrateLearning(db);
    const store = new LearningStore(db, () => true);
    const { course } = store;
    const all = courseLessons('sv');
    const unit = unitLessons('sv', 'unit.work-history');
    const last = unit.at(-1)!;
    for (const { lesson } of all.slice(0, all.indexOf(last))) {
      expect(course.recommended('sv').lesson.id).toBe(lesson.id);
      if (lesson.id === unit[0].lesson.id) expect(course.completed('sv').size).toBe(96);
      walkLesson(course, course.begin('sv', lesson.id));
    }
    const originalA1 = course.extensionEvidence('sv');
    const { lesson } = last;
    let a = walkLesson(course, course.begin('sv', lesson.id), (s) => s.checkpoint.variant === 'handover-primary');
    expect(a.checkpoint.child).toBe(0);
    course.act(a, { type: 'submit', raw: 'b' });
    course.act(course.current('sv', lesson.id)!, { type: 'continue' });
    a = course.current('sv', lesson.id)!;
    const raw = 'I måndags kontrollerade Mira rapporten.\nEn annan uppgift är inte klar ännu.';
    course.draft(a, raw);
    a = new LearningStore(db, () => true).course.current('sv', lesson.id)!;
    expect(a.checkpoint).toMatchObject({ draft: raw, child: 1, variant: 'handover-primary' });
    expect(course.act(a, { type: 'submit', raw })).toMatchObject({
      classification: 'accepted', assistedDimensions: ['Action', 'Actor', 'Date'],
      dimensions: { 'Current status': 'demonstrated' },
    });
    const main = walkLesson(course, course.current('sv', lesson.id)!);
    expect(main.status).toBe('completed');
    expect(course.completed('sv').size).toBe(101);
    expect(course.recommended('sv').lesson.id).toBe('lesson.shared-occasions.read-an-invitation');
    const original = inventory(db, ['course_completions']);
    a = course.begin('sv', lesson.id, { practice: true });
    expect(a.checkpoint.variant).toBe('handover-parallel');
    const alt = walkLesson(course, a);
    expect(course.freshCheckpoint(alt)).toBe(true);
    expect(inventory(db, ['course_completions'])).toEqual(original);
    expect(course.extensionEvidence('sv')).toEqual(originalA1);
    expect(store.wordMatch.pool('sv', { source: 'unit', unitId: 'unit.work-history' }).length).toBeGreaterThan(3);
  } finally {
    db.closeSync();
  }
});
