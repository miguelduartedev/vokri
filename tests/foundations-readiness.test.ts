import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inspectCourse } from '@/backup/course-validation';
import { courseLessons, foundationsUnits, finalFoundationsLesson, introductionForms, reviewBank } from '@/domain/course';
import { foundationsSamples, summarizeWritingSamples } from '@/domain/course/foundations';
import { evaluate, exerciseAt, isCheckpointStation, type Outcome } from '@/domain/course/interaction';
import { validateUnit } from '@/domain/course/schema';
import { getVocabulary } from '@/domain/vocabulary/registry';
import { migrateLearning } from '@/learning/database';
import { LearningStore } from '@/learning/store';
import { bilingualInventory } from './backup-inventory';
import { cardsTables, inventory, walkLesson } from './course-fixture';
import { testDatabase } from './learning-db';

const languages = ['fi', 'sv'] as const;

it('reconciles all stable identifiers, prerequisite order, encounters and exercise routes', () => {
  const identities = new Set<string>();
  const totals = [0, 0, 0, 0, 0];
  const unique = (id: string) => {
    expect(identities.has(id)).toBe(false);
    identities.add(id);
  };
  for (const language of languages) {
    const all = foundationsUnits(language).flatMap(({ lessons }) => lessons);
    expect(all).toHaveLength(46);
    expect(getVocabulary(language)).toHaveLength(2000);
    totals[0] += foundationsUnits(language).length;
    const known = new Map<string, string>();
    const supportOnly = new Set<string>();
    for (const { lesson, ...unit } of all) {
      unique(lesson.id);
      validateUnit({ lesson, ...unit });
      for (const word of unit.vocabulary)
        if (word.role === 'support') supportOnly.add(word.wordId);
      const previous = all.findIndex((entry) => entry.lesson.id === lesson.id) - 1;
      expect(lesson.prerequisites).toEqual(previous < 0 ? [] : [all[previous].lesson.id]);
      const reachable: string[] = [];
      for (const step of lesson.steps) {
        unique(step.id);
        for (const target of 'promotions' in step ? step.promotions ?? [] : [])
          expect({ target, previouslyIntroducedOrSupplied: known.has(target) || supportOnly.has(target) })
            .toEqual({ target, previouslyIntroducedOrSupplied: true });
        for (const { target, role } of introductionForms({ lesson, ...unit }, step))
          if (known.get(target) !== 'production') known.set(target, role);
        const normal = step.kind === 'exercise' ? [step.exerciseId] : step.kind === 'checkpoint' ? step.children : [];
        const routes = [...normal, ...(step.kind === 'checkpoint' ? step.parallel ?? [] : [])];
        reachable.push(...routes);
        for (const id of routes) {
          const ex = lesson.exercises.find((e) => e.id === id)!;
          if (ex.kind !== 'text_input') continue;
          const outcome = evaluate(lesson, ex, unit.source.contentRevision, id, ex.accepted[0], false);
          if (outcome.modality !== 'independent_retrieval') continue;
          for (const { target, evidence } of outcome.observations) {
            if (evidence === 'demonstrated' && /^(vocab\.|sv-)/.test(target))
              expect({ id, target, role: known.get(target) }).toEqual({ id, target, role: 'production' });
          }
        }
        totals[3] += normal.length;
        totals[4] += normal.reduce((count, id) => {
          const ex = lesson.exercises.find((e) => e.id === id)!;
          return count + (ex.kind === 'matching' ? ex.pairs.length : 1);
        }, 0);
      }
      expect(reachable.sort()).toEqual(lesson.exercises.map((ex) => ex.id).sort());
      for (const ex of lesson.exercises) unique(ex.id);
      totals[1] += lesson.steps.length;
      totals[2] += lesson.exercises.length;
    }
  }
  expect(totals).toEqual([17, 1352, 1092, 1040, 1193]);
  const review = reviewBank('fi');
  expect(review).toHaveLength(67);
  expect(reviewBank('sv')).toHaveLength(0);
  review.forEach((ex) => unique(ex.id));
});

it.each(['authored', 'reveal'] as const)('completes both stages on the %s route, with optional skips and saved interruptions', (route) => {
  const dir = mkdtempSync(join(tmpdir(), 'vokri-foundations-'));
  const path = join(dir, 'study.sqlite');
  let db = testDatabase(path);
  const random = jest.spyOn(Math, 'random').mockReturnValue(0.5);
  try {
    migrateLearning(db);
    const now = () => Date.UTC(2026, 9, 12, 12);
    let store = new LearningStore(db, () => true, now);
    bilingualInventory(store);
    const cards = inventory(db, cardsTables);
    const future = now() + 31 * 86400000;
    const due = languages.map((language) => store.today(language, future).due);
    expect(due.every((directional) => directional.length > 0)).toBe(true);
    for (const language of languages) {
      const other = language === 'fi' ? 'sv' : 'fi';
      const otherBefore = store.course.completed(other);
      const all = foundationsUnits(language).flatMap(({ lessons }) => lessons);
      for (const [index, { lesson, unitId }] of all.entries()) {
        const course = store.course;
        expect(course.recommended(language).lesson.id).toBe(lesson.id);
        expect(course.foundationsComplete(language)).toBe(false);
        if (all[index + 1]?.unitId !== unitId && all[index + 1])
          expect(() => course.begin(language, all[index + 1].lesson.id)).toThrow();
        let a = course.begin(language, lesson.id);
        if (index === 0 || index === all.length - 1) {
          a = walkLesson(course, a, (attempt) => {
            const cp = attempt.checkpoint;
            const ex = exerciseAt(lesson, cp.stepId, cp.child, cp.variant);
            return ex?.kind === 'multiple_choice' && !cp.pending;
          }, route === 'reveal');
          const cp = a.checkpoint;
          const ex = exerciseAt(lesson, cp.stepId, cp.child, cp.variant)!;
          course.act(a, { type: 'submit', raw: route === 'authored' ? ex.accepted[0] : cp.order.find((id) => !ex.accepted.includes(id))! });
          a = course.current(language, lesson.id)!;
          expect(a.checkpoint.pending).toBe(true);
          if (route === 'reveal')
            expect(course.latest(a, ex.id)?.outcome.classification).toBe('conflict');
          db.closeSync();
          db = testDatabase(path);
          store = new LearningStore(db, () => true, now);
          expect(store.course.current(language, lesson.id)).toEqual(a);
          if (route === 'reveal') {
            store.course.act(a, { type: 'retry' });
            a = store.course.current(language, lesson.id)!;
          }
        }
        const done = walkLesson(store.course, a, () => false, route === 'reveal');
        expect(done.status).toBe('completed');
        expect(done.checkpoint.skipped).toEqual(lesson.steps.filter((step) => !step.required).map((step) => step.id));
        expect(store.course.completed(language).size).toBe(index + 1);
      }
      expect(store.course.completed(other)).toEqual(otherBefore);
      expect(store.course.foundationsComplete(language)).toBe(true);
      expect(store.course.recommended(language).lesson.id).toBe(
        language === 'sv' ? 'lesson.choosing-goods.read-a-listing' : 'lesson.fi-ext-verbs.routine-endings',
      );
      const labels = store.course.foundationsEvidence(language).map(({ label }) => label);
      expect(labels).toHaveLength(8);
      if (route === 'reveal') expect(labels.every((label) => label === 'With support')).toBe(true);
      expect(inventory(db, cardsTables)).toEqual(cards);
      expect(languages.map((lang) => store.today(lang, future).due)).toEqual(due);
    }
    const results = [...store.course.responses('fi'), ...store.course.responses('sv')];
    if (route === 'authored') {
      expect(results).toHaveLength(1193);
      expect(results.filter(({ outcome }) => outcome.classification !== 'accepted')).toEqual([]);
      const language = 'sv';
      const { lesson } = finalFoundationsLesson(language);
      const course = store.course;
      const firstSummary = course.foundationsEvidence(language);
      const stations = lesson.steps.filter(isCheckpointStation);
      const completions = inventory(db, ['course_completions']);
      for (const station of stations) {
        const application = course.begin(language, lesson.id, { stationId: station.id });
        expect(application.checkpoint.variant).toBe('foundations-parallel');
        expect(walkLesson(course, application).checkpoint.acknowledged).toEqual([station.id]);
      }
      const alternate = course.responses(language).slice(0, 11);
      expect(alternate.map(({ exerciseId }) => exerciseId).sort())
        .toEqual(stations.flatMap((station) => station.parallel!).sort());
      expect(alternate.every(({ outcome }) => outcome.classification === 'accepted')).toBe(true);
      const repeat = course.begin(language, lesson.id, { stationId: stations[0].id });
      expect(repeat.checkpoint.variant).toBe('foundations-primary');
      const badge = exerciseAt(lesson, repeat.checkpoint.stepId, repeat.checkpoint.child, repeat.checkpoint.variant)!;
      course.act(repeat, { type: 'submit', raw: badge.accepted[0] });
      expect(course.latest(repeat, badge.id)?.outcome).toMatchObject({
        classification: 'accepted', assisted: true,
      });
      expect(inventory(db, ['course_completions'])).toEqual(completions);
      expect(course.foundationsEvidence(language)).toEqual(firstSummary);
    } else {
      expect(results).toHaveLength(1197);
      expect(results.filter(({ outcome }) => outcome.classification === 'not_sure' && !outcome.pair?.forced &&
        outcome.observations.some(({ evidence }) => evidence === 'demonstrated'))).toEqual([]);
    }
    inspectCourse(db);
  } finally {
    random.mockRestore();
    db.closeSync();
    rmSync(dir, { recursive: true, force: true });
  }
}, 30_000);

it('labels actual written evidence and keeps models and guided constructions out of independent production', () => {
  const { lesson } = finalFoundationsLesson('fi');
  const ex = lesson.exercises.find((item) => item.capability === 'a1-integrated-three-lines')!;
  const earned = evaluate(lesson, ex, 1, ex.id, ex.accepted[0], false);
  const revealed = evaluate(lesson, ex, 1, ex.id, null, false);
  const sample = foundationsSamples.fi.filter(({ turn }) => turn === ex.capability);
  const label = (outcome: Outcome) => summarizeWritingSamples(sample, new Map([[ex.capability!, outcome]]))[0];
  expect(label(earned).label).toBe('Communicated independently in writing');
  expect(label({ ...earned, modality: 'written_recognition' }).label).toBe('Understood in writing');
  for (const modality of ['guided_construction', 'transformation', 'cued_retrieval', 'supported_production'] as const)
    expect(label({ ...earned, modality }).label).toBe('With support');
  expect(label(revealed)).toEqual({ label: 'With support', detail: 'Model opened · Write three lines about a fictional day' });
  const unrelated = { ...earned, dimensions: { Form: 'demonstrated' }, assistedDimensions: ['Hour'] } as const;
  expect(summarizeWritingSamples([{ ...sample[0], dimension: 'Form' }], new Map([[ex.capability!, { ...unrelated, assistedDimensions: ['Hour'] }]]))[0].label)
    .toBe('Communicated independently in writing');
});

it('resumes the original Finnish possession lesson and strictly validates the added production encounter', () => {
  for (const revision of [1, 2]) {
    const db = testDatabase();
    try {
      migrateLearning(db);
      const course = new LearningStore(db, () => true).course;
      const all = courseLessons('fi');
      const index = all.findIndex(({ lesson }) => lesson.id === 'lesson.people-and-descriptions.people-close-to-you');
      for (const { lesson } of all.slice(0, index)) walkLesson(course, course.begin('fi', lesson.id));
      const { lesson } = all[index];
      const started = course.begin('fi', lesson.id);
      if (revision === 1)
        db.runSync('UPDATE lesson_attempts SET revision=1 WHERE id=?', started.id);
      const resumed = course.begin('fi', lesson.id);
      expect(resumed).toMatchObject({ id: started.id, revision });
      const done = walkLesson(course, resumed);
      expect(done.status).toBe('completed');
      const rows = db.getAllSync('SELECT stepId,form,role FROM course_encounters WHERE target=? ORDER BY rowid', 'vocab.ystava');
      expect(rows).toEqual([
        expect.objectContaining({ form: 'ystävä', role: 'recognition' }),
        ...(revision === 2 ? [{ stepId: 'step.people-and-descriptions.people-close-to-you.relationships', form: 'ystävä', role: 'production' }] : []),
        expect.objectContaining({ form: 'ystävää', role: 'recognition' }),
      ]);
      inspectCourse(db);
      if (revision === 2) {
        db.runSync('DELETE FROM course_encounters WHERE target=? AND form=? AND attemptId=?', 'vocab.ystava', 'ystävä', started.id);
        expect(() => inspectCourse(db)).toThrow('inconsistent course record');
      }
    } finally { db.closeSync(); }
  }
}, 30_000);
