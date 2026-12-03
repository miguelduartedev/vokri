import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inspectDatabase, schemaObjects } from '@/backup/validation';
import { inspectContextualReview } from '@/backup/contextual-review-validation';
import { courseLessons, reviewBank } from '@/domain/course';
import type { LearningLanguage } from '@/domain/languages';
import { contextualAdmissions, contextualDisplayCue, currentContextualPrompt } from '@/domain/learning/contextual-review';
import { hour, selectReview } from '@/domain/learning/review';
import type { Direction } from '@/domain/learning/model';
import { migrateLearning } from '@/learning/database';
import { recordExposure } from '@/learning/review-state';
import { LearningStore } from '@/learning/store';
import { walkLesson } from './course-fixture';
import { testDatabase } from './learning-db';

const fi = { languageId: 'fi', wordId: 'vocab.leipa', direction: 'production' } as const;
const sv = { languageId: 'sv', wordId: 'sv-har-29eb189e', direction: 'production' } as const;
const friend = { languageId: 'fi', wordId: 'vocab.ystava', direction: 'production' } as const;
const epoch = Date.UTC(2026, 11, 1, 8);
let now: number;
let directory: string;
let path: string;
let db: ReturnType<typeof testDatabase>;
let store: LearningStore;

function open() {
  db = testDatabase(path);
  migrateLearning(db);
  store = new LearningStore(db, () => true, () => now);
}
beforeEach(() => {
  now = epoch;
  directory = mkdtempSync(join(tmpdir(), 'vokri-context-'));
  path = join(directory, 'learning.db');
  open();
});
afterEach(() => {
  db.closeSync();
  rmSync(directory, { recursive: true, force: true });
});

function reach(language: LearningLanguage, lessonId: string, stepId: string, revision?: number) {
  const course = store.course;
  for (const { lesson } of courseLessons(language)) {
    const attempt = course.begin(language, lesson.id);
    if (lesson.id === lessonId) {
      if (revision !== undefined)
        db.runSync('UPDATE lesson_attempts SET revision=? WHERE id=?', revision, attempt.id);
      return walkLesson(course, course.current(language)!, ({ checkpoint }) => checkpoint.stepId === stepId);
    }
    walkLesson(course, attempt);
  }
  throw Error('Missing fixture lesson.');
}

function teach(ref: typeof fi | typeof sv | typeof friend, revision?: number) {
  const prompt = currentContextualPrompt(ref.languageId, ref.wordId, ref.direction)!;
  return reach(ref.languageId, prompt.exercise.lessonId, prompt.stepId, revision);
}

function due(languageId: LearningLanguage, wordId: string, direction: Direction) {
  store.enrol(languageId, [wordId]);
  recordExposure(db, { languageId, wordId, direction }, now - 8 * hour);
}
function ratedDirections(language: LearningLanguage, ids: string[]) {
  for (const wordId of ids) {
    store.enrol(language, [wordId]);
    store.start(language, { kind: 'word', id: wordId }, 'recognition');
    const session = store.current(language)!;
    const [card] = store.cards(session.id);
    store.present(language, session.id, card);
    store.reveal(language, session.id, card);
    store.rate(language, session.id, card, 'Knew It');
    store.next(language, session.id, card);
    store.dismiss(language, session.id);
  }
  now += 24 * hour;
}
function started(language: LearningLanguage) {
  store.startReview(language);
  return store.current(language)!;
}

it('admits only individually validated uncued production prompts from the actual packages', () => {
  expect(contextualAdmissions.map(({ languageId, wordId }) => languageId + '/' + wordId)).toEqual([
    'fi/vocab.vesi', 'fi/vocab.maito', 'fi/vocab.leipa', 'fi/vocab.omena',
    'fi/vocab.maanantai', 'fi/vocab.ystava', 'sv/sv-har-29eb189e',
  ]);
  for (const record of contextualAdmissions) {
    expect(currentContextualPrompt(record.languageId, record.wordId, record.direction)).toEqual(record);
    expect(currentContextualPrompt(record.languageId, record.wordId, 'recognition')).toBeUndefined();
  }
  expect(reviewBank('fi')).toHaveLength(67);
  expect(reviewBank('sv')).toHaveLength(0);
  for (const [language, word] of [
    ['fi', 'vocab.kala'],       // The standalone bank supplies the answer among choices.
    ['fi', 'vocab.juoda'],      // The sampled authored answer tests an inflected verb in a sentence.
    ['sv', 'sv-namn-3fcf931a'], // The bare heading does not test the article.
    ['sv', 'sv-ratt-9cf56b46'], // The authored sense is narrower than the catalogue.
    ['sv', 'sv-sakna-a01009bb'],// The sentence asks for saknar.
  ] as const)
    expect(currentContextualPrompt(language, word, 'production')).toBeUndefined();
  expect(currentContextualPrompt('sv', fi.wordId, fi.direction)).toBeUndefined();
});

it('requires explicit independent schedule and the reached production lesson', () => {
  const prompt = currentContextualPrompt(fi.languageId, fi.wordId, fi.direction)!;
  const course = store.course;
  expect(store.inventory('fi').enrolled.size).toBe(0);
  store.startReview('fi');
  expect(store.current('fi')).toBeUndefined();
  due('fi', fi.wordId, fi.direction);
  const early = started('fi');
  expect(store.contextualReview(early.id)).toEqual([]);
  const attempt = teach(fi);
  expect(course.current('fi')!.id).toBe(attempt.id);
  expect(store.contextualReview(early.id)).toEqual([]); // Frozen before the encounter.
  expect(store.today('fi').dueWords).toBe(1);

  store.startReview('fi', early.id);
  const active = store.current('fi')!;
  expect(active.id).not.toBe(early.id);
  expect(store.contextualReview(active.id)[0]).toMatchObject({ prompt, encounterAttempt: attempt.id });
  expect(course.current('fi')!.id).toBe(attempt.id);
});

it.each([1, 2])('uses the exact Finnish nominative promotion at lesson revision %i', (revision) => {
  teach(friend, revision);
  ratedDirections('fi', [friend.wordId]);
  const batch = started('fi');
  expect(store.cards(batch.id).map((c) => c.direction)).toEqual(['recognition', 'production']);
  const occurrences = store.contextualReview(batch.id);
  expect(occurrences).toHaveLength(revision === 2 ? 1 : 0);
  if (revision === 2) expect(occurrences[0]).toMatchObject({ position: 1, prompt: { form: 'ystävä', promotion: true } });
});

it('freezes one mixed batch in existing due order, at most ten directional occurrences', () => {
  teach(fi);
  ratedDirections('fi', ['vocab.leipa', 'vocab.maito', 'vocab.omena', 'vocab.vesi', 'vocab.kiitos', 'vocab.hei']);
  const before = store.today('fi');
  const batch = started('fi');
  const cards = store.cards(batch.id);
  expect(cards.map(({ wordId, direction }) => ({ wordId, direction })))
    .toEqual(selectReview(before.due).map(({ wordId, direction }) => ({ wordId, direction })));
  expect(cards).toHaveLength(10);
  expect(new Set(cards.map(({ wordId, direction }) => wordId + '/' + direction)).size).toBe(10);
  expect(store.contextualReview(batch.id).map(({ wordId }) => wordId)).toEqual(['vocab.leipa', 'vocab.maito']);
  expect(store.today('fi').dueWords).toBe(6);
  store.start('fi', { kind: 'today' }, 'mixed');
  expect(store.current('fi')!.id).toBe(batch.id);
  store.start('sv', { kind: 'today' }, 'mixed');
  expect(store.current('fi')!.id).toBe(batch.id);
});

it.each([
  ['Leipä', 'Knew It', 24, false],
  ['leipa', 'Again', 4, false],
  [null, 'Again', 4, true],
  ['ruislimppu', null, 0, false],
] as const)('grades %p once with the existing scheduler', (raw, action, delay, assisted) => {
  teach(fi);
  due('fi', fi.wordId, fi.direction);
  const batch = started('fi');
  const [card] = store.cards(batch.id);
  store.present('fi', batch.id, card);
  store.draftContextual('fi', batch.id, card, 'lei');
  const saved = store.contextualReview(batch.id)[0];
  db.closeSync();
  open();
  expect(store.contextualReview(batch.id)[0]).toEqual(saved);
  expect(store.reveal('fi', batch.id, card)).toBe(false);
  expect(store.rate('fi', batch.id, card, 'Knew It')).toBe(false);

  const injected = jest.spyOn(db, 'runSync').mockImplementationOnce(() => { throw Error('disk full'); });
  expect(() => store.submitContextual('fi', batch.id, card, raw)).toThrow('disk full');
  injected.mockRestore();
  if (action) {
    const run = db.runSync.bind(db);
    const schedulerFailure = jest.spyOn(db, 'runSync').mockImplementation((sql, ...args) => {
      if (sql.includes('INSERT INTO review_state')) throw Error('schedule write failed');
      return run(sql, ...args);
    });
    expect(() => store.submitContextual('fi', batch.id, card, raw)).toThrow('schedule write failed');
    schedulerFailure.mockRestore();
  }
  expect(store.contextualReview(batch.id)[0].receipt).toBeNull();
  expect(store.reviewState('fi', card)?.dueAt).toBe(now);

  expect(store.submitContextual('fi', batch.id, card, raw)).toBe(true);
  expect(store.submitContextual('fi', batch.id, card, raw)).toBe(false);
  const original = store.contextualReview(batch.id)[0];
  expect(original.receipt).toMatchObject({ action, raw, outcome: { assisted } });
  expect(db.getAllSync('SELECT * FROM ratings')).toEqual([]);
  expect(store.reviewState('fi', card)).toMatchObject({ dueAt: now + delay * hour, lastRating: action });
  expect(store.reviewState('fi', { ...card, direction: 'recognition' })?.dueAt).toBe(action ? now + delay * hour : undefined);
  inspectContextualReview(db);
  db.closeSync();
  open();
  expect(store.contextualReview(batch.id)[0]).toEqual(original);

  if (action !== 'Knew It') {
    store.practiseContextual('fi', batch.id, card);
    store.draftContextual('fi', batch.id, card, 'lei');
    expect(store.submitContextual('fi', batch.id, card, 'leipä')).toBe(true);
    expect(store.submitContextual('fi', batch.id, card, 'leipä')).toBe(false);
    expect(store.contextualReview(batch.id)[0]).toMatchObject({
      receipt: original.receipt, practice: { raw: 'leipä', outcome: { assisted: true, classification: 'accepted' } },
    });
  }
  expect(store.next('fi', batch.id, card)).toBe(true);
  expect(store.next('fi', batch.id, card)).toBe(false);
  expect(store.today('fi').dueWords).toBe(action ? 0 : 1);
  inspectContextualReview(db);

  if (action === 'Knew It') {
    now += 24 * hour;
    store.continueReview('fi', batch.id);
    const later = store.current('fi')!;
    const [context, ordinary] = store.cards(later.id);
    expect(context.direction).toBe('production');
    expect(ordinary.direction).toBe('recognition');
    store.present('fi', later.id, context);
    expect(store.submitContextual('fi', later.id, context, 'leipä')).toBe(true);
    expect(store.reviewState('fi', context)).toMatchObject({
      dueAt: now + 72 * hour, level: 2, spacedSuccesses: 1,
    });
    inspectContextualReview(db);
  }

  if (!action) {
    store.startReview('fi');
    expect(store.current('fi')!.id).toBe(batch.id);
    store.continueReview('fi', batch.id);
    const ordinary = store.current('fi')!;
    const [fallback] = store.cards(ordinary.id);
    expect(fallback).toMatchObject({ wordId: fi.wordId, direction: fi.direction });
    expect(store.contextualReview(ordinary.id)).toEqual([]);
    store.present('fi', ordinary.id, fallback);
    store.reveal('fi', ordinary.id, fallback);
    store.rate('fi', ordinary.id, fallback, 'Knew It');
    store.next('fi', ordinary.id, fallback);
    inspectContextualReview(db);
    now += 24 * hour;
    store.continueReview('fi', ordinary.id);
    expect(store.contextualReview(store.current('fi')!.id)).toHaveLength(1);
  }
});

it('grades the Swedish promotion independently, while leaving its Cards recognition occurrence ordinary', () => {
  teach(sv);
  ratedDirections('sv', [sv.wordId]);
  const batch = started('sv');
  const [ordinary, contextual] = store.cards(batch.id);
  store.present('sv', batch.id, ordinary);
  store.reveal('sv', batch.id, ordinary);
  store.rate('sv', batch.id, ordinary, 'Knew It');
  store.next('sv', batch.id, ordinary);
  expect(store.today('sv').dueWords).toBe(1);
  store.present('sv', batch.id, contextual);
  expect(store.submitContextual('sv', batch.id, contextual, 'har')).toBe(true);
  expect(store.contextualReview(batch.id)[0].receipt).toMatchObject({ action: 'Again', outcome: { classification: 'conflict' } });
  expect(store.today('sv').dueWords).toBe(0);
  expect(db.getAllSync('SELECT rating FROM ratings')).toEqual([{ rating: 'Knew It' }, { rating: 'Knew It' }]);
  inspectContextualReview(db);
});

it('freezes the scoped Finnish handover cue for a new Swedish Review session', () => {
  teach(sv);
  ratedDirections('sv', [sv.wordId]);
  store.startReview('sv', undefined, 'fi');
  const batch = store.current('sv')!;
  const card = store.cards(batch.id).find(({ direction }) => direction === 'production')!;
  const saved = store.contextualReview(batch.id)[0].prompt;
  const snapshot = store.flashcardSnapshot(batch.id, card);
  expect(contextualDisplayCue(saved)).toBeUndefined();
  expect(contextualDisplayCue(saved, snapshot)).toEqual({ locale: 'fi', text: 'tässä' });
  db.closeSync();
  open();
  store.startReview('sv', undefined, 'en');
  expect(store.current('sv')?.id).toBe(batch.id);
  expect(contextualDisplayCue(saved, store.flashcardSnapshot(batch.id, card))).toEqual({ locale: 'fi', text: 'tässä' });
  expect(() => inspectDatabase(db, schemaObjects(db))).not.toThrow();
});
