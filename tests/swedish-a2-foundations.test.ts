import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse } from 'csv-parse/sync';
import { courseLessons, courseUnits, introductionForms, resolveLesson, unitLessons } from '@/domain/course';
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
} as const;
type UnitKey = keyof typeof packageNames;
const docs = 'docs/curriculum/swedish/';
const occurrence = parse(readFileSync(docs + 'vocabulary/a2_foundations_vocabulary_occurrences.csv'), { columns: true }) as {
  unitId: string; lessonId: string; role: string; wordId: string; forms: string; sense: string;
}[];

it.each([
  ['food-preferences', 75, { P: 11, R: 3, N: 1 }],
  ['restaurant-requests', 76, { P: 9, R: 4, M: 2 }],
] as const)('reconciles all %s records and taught form/sense roles', (key, minutes, counts) => {
  const pkg = JSON.parse(readFileSync('src/content/course/sv-' + packageNames[key] + '.json', 'utf8'));
  const authored = Array.from(readFileSync(pkg.source.manuscript, 'utf8').matchAll(/^~~~json\n(.*)\n~~~$/gm), ([, row]) => JSON.parse(row));
  const { lessons, ...metadata } = pkg;
  expect(authored.shift()).toEqual(metadata);
  for (const { steps, exercises, ...header } of lessons) {
    expect(authored.shift()).toEqual(header);
    const used: string[] = [];
    for (const step of steps) {
      expect(authored.shift()).toEqual(step);
      const uses: string[] = step.exerciseId ? [step.exerciseId] : [...step.children ?? [], ...step.parallel ?? []];
      for (const id of uses) expect(authored.shift()).toEqual(exercises.find((e: { id: string }) => e.id === id));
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
  expect(candidate).toHaveLength(5);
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
    expect(replay.recommended('sv').lesson.id).toBe(lesson.id);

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
