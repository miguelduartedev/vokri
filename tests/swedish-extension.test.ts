import { learningStepWithoutPresentationIds } from './course-fixture';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { parse } from 'csv-parse/sync';
import { courseLessons, courseUnits, foundationsUnits, introductionForms } from '@/domain/course';
import { evaluate, exerciseAt } from '@/domain/course/interaction';
import { validateUnit } from '@/domain/course/schema';
import { inspectDatabase, schemaObjects } from '@/backup/validation';
import { migrateLearning } from '@/learning/database';
import { LearningStore } from '@/learning/store';
import pkg from '@/content/course/sv-shopping-and-comparisons.json';
import { bilingualInventory } from './backup-inventory';
import { cardsTables, inventory, walkLesson } from './course-fixture';
import { testDatabase } from './learning-db';

const extension = courseUnits('sv').find((group) => group.stageId === 'stage.a1-everyday')!;
const namespace = 'ex.choosing-goods.';
const docs = 'docs/curriculum/swedish/';
const first = 'lesson.choosing-goods.read-a-listing';

it('keeps the original bilingual Foundations inventory and validates every authored Unit 10 record', () => {
  expect(courseUnits('fi').filter(({ stageId }) => stageId === 'stage.a1-foundations')).toHaveLength(8);
  expect(courseLessons('fi').filter(({ stageId }) => stageId === 'stage.a1-foundations')).toHaveLength(46);
  expect(foundationsUnits('sv').flatMap(({ lessons }) => lessons)).toHaveLength(46);
  expect(courseUnits('sv').filter((u) => u.stageId !== 'stage.a2-confidence')).toHaveLength(16);
  expect(courseLessons('sv').filter((u) => u.stageId !== 'stage.a2-confidence')).toHaveLength(80);
  expect(extension.stageTitle).toBe('A1 Extension — Everyday Swedish');

  const source = readFileSync(pkg.source.manuscript, 'utf8');
  const authored = Array.from(source.matchAll(/^~~~json\n(.*)\n~~~$/gm), ([, row]) => JSON.parse(row));
  const { lessons, ...metadata } = pkg;
  expect(authored.shift()).toEqual(metadata);
  for (const { steps, exercises, ...header } of lessons) {
    expect(authored.shift()).toEqual(header);
    for (const step of steps) {
      expect(authored.shift()).toEqual(learningStepWithoutPresentationIds(step));
      const uses = 'exerciseId' in step ? [step.exerciseId] :
        'children' in step ? [...(step.children ?? []), ...(step.parallel ?? [])] : [];
      for (const id of uses) expect(authored.shift()).toEqual(exercises.find((e) => e.id === id));
    }
  }
  expect(authored).toEqual([]);

  const prior = new Set<string>();
  for (const unit of foundationsUnits('sv').flatMap(({ lessons }) => lessons))
    for (const step of unit.lesson.steps)
      for (const row of introductionForms(unit, step))
        if (row.role === 'production') prior.add([row.target, row.form].join('|'));
  const actual: string[] = [];
  for (const unit of extension.lessons) {
    validateUnit(unit);
    for (const step of unit.lesson.steps) {
      for (const row of introductionForms(unit, step)) {
        if (!row.target.startsWith('sv-')) continue;
        actual.push([unit.lesson.id, row.target, row.role, row.form, row.sense].join('|'));
        if (row.role === 'production') prior.add([row.target, row.form].join('|'));
      }
      const uses = step.kind === 'exercise' ? [step.exerciseId] :
        step.kind === 'checkpoint' ? [...step.children, ...step.parallel ?? []] : [];
      for (const id of uses) {
        const ex = unit.lesson.exercises.find((e) => e.id === id)!;
        if (ex.kind === 'text_input' && ex.scoredForm)
          expect(prior.has([ex.scored[0], ex.scoredForm].join('|'))).toBe(true);
        expect(ex.reviewCandidate).toBe(false);
      }
    }
  }
  const rows = parse(readFileSync(docs + 'vocabulary/a1_extension_vocabulary_occurrences.csv'), { columns: true }) as
    { unitId: string; lessonId: string; wordId: string; role: string; forms: string; sense: string }[];
  const relevant = rows.filter((r) => r.unitId === extension.unitId && 'PRMFG'.includes(r.role));
  expect(relevant.reduce<Record<string, number>>((acc, r) => ({ ...acc, [r.role]: (acc[r.role] ?? 0) + 1 }), {}))
    .toEqual({ P: 10, R: 4, M: 1, F: 2, G: 2 });
  expect(actual.sort()).toEqual(relevant.flatMap((r) => r.forms.split(' | ').map((form) =>
    [r.lessonId, r.wordId, 'PMF'.includes(r.role) ? 'production' : 'recognition', form, r.sense].join('|'),
  )).sort());
});

function grade(key: string, raw: string | null, prior = false) {
  const id = namespace + key;
  const unit = extension.lessons.find((u) => u.lesson.exercises.some((ex) => ex.id === id))!;
  return evaluate(unit.lesson, unit.lesson.exercises.find((ex) => ex.id === id)!, 1, id, raw, prior);
}

it('records meaning and grammatical form independently, with bounded keys and scoped reading', () => {
  expect(grade('listing-write', 'Har du en jacka?').dimensions)
    .toEqual({ Item: 'demonstrated', Size: 'unverified', 'Complete inquiry': 'unverified' });
  expect(grade('stock-zero-chairs', 'Nej').observations[0].evidence).toBe('unverified');
  expect(grade('stock-zero-chairs', 'Det finns inga kvar').observations[0].form).toBe('inga');
  expect(grade('stock-chair-question', 'Finns det nag on stol kvar').classification).toBe('unresolved');
  expect(grade('stock-chair-question', 'Finns det nagon stol kvar').classification).toBe('unresolved');
  expect(grade('stock-neuter-probe', 'Finns det någon bord kvar').classification).toBe('near');
  expect(grade('set-new-jacket', 'Finns det två jackor kvar?').observations[0].evidence).toBe('unverified');
  expect(grade('seller-primary-ask', 'Är stolar kvar?')).toMatchObject({
    classification: 'near', capability: { result: 'demonstrated' }, dimensions: { 'Known set': 'difficulty' },
  });
  expect(grade('seller-parallel-ask', 'Finns jackan kvar?').dimensions)
    .toEqual({ Inquiry: 'demonstrated', 'Item reference': 'demonstrated', 'Size reference': 'unverified' });
  expect(grade('seller-parallel-ask', 'Finns jackan i storlek L kvar?').capability?.result).toBe('difficulty');
  expect(grade('seller-parallel-reply', 'b').modality).toBe('supported_recognition');
  expect(grade('compare-two-chairs', 'Stol A kostar mindre än stol B.').dimensions)
    .toEqual({ 'Price direction': 'demonstrated', 'Adjective form': 'unverified' });
  expect(grade('compare-two-chairs', 'Stol A är dyrare än stol B.').dimensions)
    .toEqual({ 'Price direction': 'difficulty', 'Adjective form': 'unverified', 'Comparative construction': 'demonstrated' });
  expect(grade('compare-two-chairs', 'Stol A är billig än stol B.').dimensions)
    .toEqual({ 'Price direction': 'demonstrated', 'Adjective form': 'difficulty' });
  expect(grade('seller-primary-ask', null).assisted).toBe(true);
  expect(grade('seller-primary-ask', 'Är stolarna kvar?', true).modality).toBe('supported_production');
});

it('continues an existing Foundations history and restores both listing routes without replacing completion', () => {
  const dir = mkdtempSync(join(tmpdir(), 'vokri-listings-'));
  const path = join(dir, 'course.db');
  let db = testDatabase(path);
  const now = () => Date.UTC(2026, 11, 2, 12);
  let store = new LearningStore(db, () => true, now);
  const open = () => {
    db.closeSync();
    db = testDatabase(path);
    store = new LearningStore(db, () => true, now);
    return store.course;
  };
  const clean = testDatabase();
  try {
    migrateLearning(db);
    migrateLearning(clean);
    const schema = schemaObjects(clean);
    bilingualInventory(store);
    expect(() => store.course.begin('sv', first)).toThrow();
    expect(store.wordMatch.pool('sv', { source: 'unit', unitId: extension.unitId })).toEqual([]);
    const foundations = foundationsUnits('sv').flatMap((u) => u.lessons);
    for (const { lesson } of foundations.slice(0, -1))
      walkLesson(store.course, store.course.begin('sv', lesson.id));
    const capstone = foundations.at(-1)!;
    const cap = walkLesson(store.course, store.course.begin('sv', capstone.lesson.id),
      (a) => a.checkpoint.variant === 'foundations-primary' && a.checkpoint.pending === true);
    expect(open().current('sv')).toEqual(cap);
    expect(store.course.foundationsComplete('sv')).toBe(false);
    expect(() => store.course.begin('sv', first)).toThrow();
    walkLesson(store.course, cap);
    const evidence = store.course.foundationsEvidence('sv');
    expect(evidence).toHaveLength(8);
    expect(store.course.recommended('sv').lesson.id).toBe(first);
    store.wordMatch.start('sv', { source: 'learned', size: 10 });
    const cards = inventory(db, [...cardsTables, 'word_match']);
    for (const unit of extension.lessons.slice(0, -1)) {
      expect(store.course.recommended('sv').lesson.id).toBe(unit.lesson.id);
      const a = walkLesson(store.course, store.course.begin('sv', unit.lesson.id),
        (attempt) => attempt.checkpoint.pending === true);
      expect(open().current('sv')).toEqual(a);
      expect(walkLesson(store.course, a).status).toBe('completed');
    }
    const ids = store.wordMatch.pool('sv', { source: 'unit', unitId: extension.unitId }).map((p) => p.wordId);
    expect(ids).toContain('sv-jacka-efd722bb');
    expect(store.course.encountered('sv').has('sv-bord-139bb07e')).toBe(true);

    const last = extension.lessons.at(-1)!;
    const exAt = (a: ReturnType<typeof store.course.begin>) =>
      exerciseAt(last.lesson, a.checkpoint.stepId, a.checkpoint.child, a.checkpoint.variant)!;
    let a = walkLesson(store.course, store.course.begin('sv', last.lesson.id),
      (attempt) => attempt.checkpoint.variant === 'listing-primary');
    expect(exAt(a).id).toBe(namespace + 'seller-primary-choose');
    store.course.act(a, { type: 'submit', raw: 'b' });
    a = open().current('sv')!;
    expect(exAt(a).id).toBe(namespace + 'seller-primary-choose');
    expect(a.checkpoint.pending).toBe(true);
    store.course.act(a, { type: 'continue' });
    a = store.course.current('sv')!;
    expect(exAt(a).id).toBe(namespace + 'seller-primary-ask');
    expect(exAt(a).stimulus).not.toContain('stolarna');
    store.course.draft(a, 'Är stolarna');
    a = open().current('sv')!;
    expect(a.checkpoint.draft).toBe('Är stolarna');
    store.course.act(a, { type: 'submit', raw: 'Är stolarna kvar?' });
    a = open().current('sv')!;
    expect(exAt(a).id).toBe(namespace + 'seller-primary-ask');
    expect(a.checkpoint.pending).toBe(true);
    inspectDatabase(db, schema);
    expect(open().current('sv')).toEqual(a);
    store.course.act(a, { type: 'continue' });
    a = open().current('sv')!;
    expect(exAt(a).stimulus).toBe('Ja, stolarna finns kvar.');
    const saved = walkLesson(store.course, a);
    expect(saved.status).toBe('completed');
    expect(store.course.freshCheckpoint(saved)).toBe(false);
    const original = inventory(db, ['course_completions']);
    expect(store.course.foundationsEvidence('sv')).toEqual(evidence);
    expect(store.course.completed('sv').size).toBe(51);
    expect(store.course.recommended('sv').lesson.id).toBe('lesson.sharing-experiences.read-an-experience');

    a = store.course.begin('sv', last.lesson.id, { practice: true });
    expect(a.checkpoint.variant).toBe('listing-parallel');
    a = walkLesson(store.course, a, (attempt) => attempt.checkpoint.child === 1, true);
    expect(open().current('sv')).toEqual(a);
    expect(exAt(a).id).toBe(namespace + 'seller-parallel-ask');
    a = walkLesson(store.course, a, (attempt) => attempt.checkpoint.child === 2, true);
    expect(exAt(a).stimulus).toContain('Jackan är redan såld.');
    expect(open().current('sv')).toEqual(a);
    expect(walkLesson(store.course, a, () => false, true).status).toBe('completed');
    for (const route of ['listing-primary', 'listing-parallel'] as const) {
      const start = store.course.begin('sv', last.lesson.id, { practice: true });
      expect(start.checkpoint.variant).toBe(route);
      const complete = walkLesson(store.course, start);
      expect(complete.status).toBe('completed');
      const prefix = namespace + 'seller-' + (route === 'listing-primary' ? 'primary' : 'parallel');
      for (const turn of ['choose', 'ask', 'reply', 'compare'])
        expect(store.course.latest(complete, prefix + '-' + turn)?.outcome.classification).toBe('accepted');
      expect(store.course.freshCheckpoint(complete)).toBe(false);
    }
    const supported = store.course.begin('sv', last.lesson.id, { practice: true });
    expect(supported.checkpoint.variant).toBe('listing-primary');
    expect(store.course.freshCheckpoint(walkLesson(store.course, supported, () => false, true))).toBe(false);
    expect(inventory(db, ['course_completions'])).toEqual(original);
    expect(inventory(db, [...cardsTables, 'word_match'])).toEqual(cards);
    expect(store.course.completed('fi').size).toBe(0);
    inspectDatabase(db, schema);
  } finally {
    clean.closeSync();
    db.closeSync();
    rmSync(dir, { recursive: true, force: true });
  }
});
