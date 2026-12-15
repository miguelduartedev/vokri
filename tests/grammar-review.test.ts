import { courseLessons, introductionForms } from '@/domain/course';
import { formFeedback, currentGrammarAdmissions, frozenGrammarAdmission, grammarAdmissions, grammarTargets, gradeGrammar } from '@/domain/learning/grammar-review';
import { inspectGrammarReview } from '@/learning/grammar-review-store';
import { migrateLearning } from '@/learning/database';
import { LearningStore } from '@/learning/store';
import { testDatabase } from './learning-db';
import { walkLesson } from './course-fixture';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

function completeThrough(store: LearningStore, language: 'fi' | 'sv', lessonId: string) {
  const units = courseLessons(language);
  const position = units.findIndex((u) => u.lesson.id === lessonId);
  expect(position).toBeGreaterThanOrEqual(0);
  for (const { lesson } of units.slice(0, position + 1)) {
    if (!store.course.completed(language).has(lesson.id)) walkLesson(store.course, store.course.begin(language, lesson.id));
  }
  expect(store.course.completed(language).has(lessonId)).toBe(true);
}

it.each(['fi', 'sv'] as const)('uses only current, explicit %s standalone admissions and real grammar targets', (language) => {
  const admissions = currentGrammarAdmissions(language, { kind: 'general' });
  expect(admissions).toEqual(grammarAdmissions.filter(a => a.language === language));
  const forms = courseLessons(language).flatMap((u) => u.lesson.steps.flatMap((s) => introductionForms(u, s)));
  expect(new Set(admissions.map((a) => a.exercise.id)).size).toBe(admissions.length);
  for (const a of admissions) {
    expect(grammarTargets(a).length).toBeGreaterThan(0);
    for (const id of grammarTargets(a)) expect(forms.some(f => f.target === id)).toBe(true);
    if (a.exercise.kind !== 'multiple_choice') {
      for (const id of a.exercise.scored) {
        expect(forms.some(f => f.target === id && f.role === 'production' &&
          (a.version === 1 || f.form === a.exercise.scoredForm))).toBe(true);
      }
    }
    expect(frozenGrammarAdmission(language, a.exercise.id, a.version)).toEqual(a);
    expect(gradeGrammar(a, a.exercise.accepted[0], false).classification).toBe('accepted');
  }
  expect(() => frozenGrammarAdmission(language, 'unknown', 1)).toThrow();
});
it('migrates a v9 database without fabricating grammar or vocabulary evidence', () => {
  const db = testDatabase();
  try {
    migrateLearning(db, 9);
    const before = db.getAllSync('SELECT * FROM review_state');
    migrateLearning(db);
    expect(db.getAllSync('PRAGMA user_version')).toEqual([{ user_version: 10 }]);
    expect(db.getAllSync('SELECT * FROM grammar_sessions')).toEqual([]);
    expect(db.getAllSync('SELECT * FROM review_state')).toEqual(before);
    inspectGrammarReview(db);
  } finally { db.closeSync(); }
});
it('gates recognition-only Finnish location practice on completed lessons and does not change vocabulary or course history', () => {
  const db = testDatabase();
  try {
    migrateLearning(db);
    const store = new LearningStore(db, () => true);
    const scope = { kind: 'comparison', id: 'fi-interior-location' } as const;
    expect(store.grammarReview.candidates('fi', scope)).toEqual([]);
    expect(() => store.grammarReview.start('fi', scope)).toThrow();
    completeThrough(store, 'fi', 'lesson.where-are-you.common-places');
    const choices = store.grammarReview.candidates('fi', scope);
    expect(choices).toHaveLength(4);
    expect(choices.every(({ admission }) => admission.exercise.kind === 'multiple_choice')).toBe(true);
    expect(choices.every(({ admission }) => grammarTargets(admission).includes('grammar.inessive-ssa-ssa'))).toBe(true);
    const before = ['course_submissions', 'course_completions', 'course_encounters', 'review_state', 'ratings'].map((table) => db.getAllSync('SELECT * FROM ' + table));
    let session = store.grammarReview.start('fi', scope);
    expect(session.turns).toHaveLength(4);
    const original = JSON.stringify(session.turns);
    db.runSync("UPDATE grammar_sessions SET turns=json_set(turns, '$[0].help', 'hint')");
    expect(() => inspectGrammarReview(db)).toThrow();
    db.runSync('UPDATE grammar_sessions SET turns=?, cursor=0.5', original);
    expect(() => inspectGrammarReview(db)).toThrow();
    db.runSync('UPDATE grammar_sessions SET cursor=0');
    expect(() => store.grammarReview.start('fi', { kind: 'general' })).toThrow();
    for (let i = 0; i < session.turns.length; i++) {
      const turn = session.turns[i];
      const a = frozenGrammarAdmission('fi', turn.exerciseId, 1);
      if (a.exercise.kind !== 'multiple_choice') throw Error('Expected recognition');
      session = store.grammarReview.act(session, { type: 'draft', value: a.exercise.accepted[0] });
      session = store.grammarReview.act(session, { type: 'submit', raw: a.exercise.accepted[0] });
      expect(session.turns[i].receipts[0].outcome.modality).toBe('written_recognition');
      expect(session.cursor).toBe(i);
      inspectGrammarReview(db);
      session = store.grammarReview.act(session, { type: 'continue' });
    }
    expect(session.closedAt).not.toBeNull();
    expect(store.grammarReview.current('fi')).toBeUndefined();
    expect(['course_submissions', 'course_completions', 'course_encounters', 'review_state', 'ratings'].map((table) => db.getAllSync('SELECT * FROM ' + table))).toEqual(before);
    inspectGrammarReview(db);
  } finally { db.closeSync(); }
});
it('preserves written Finnish practice, assistance, supported retry and exact receipts across process restoration', () => {
  const dir = mkdtempSync(join(tmpdir(), 'vokri-grammar-review-'));
  const file = join(dir, 'study.db');
  let db = testDatabase(file);
  try {
    migrateLearning(db);
    let store = new LearningStore(db, () => true);
    completeThrough(store, 'fi', 'lesson.people-and-descriptions.people-close-to-you');
    let session = store.grammarReview.start('fi', { kind: 'concept', id: 'grammar.people.possession-negative' });
    expect(session.turns).toHaveLength(2);
    session = store.grammarReview.act(session, { type: 'draft', value: 'Minulla ei ole' });
    session = store.grammarReview.act(session, { type: 'help', source: 'hint' });
    session = store.grammarReview.act(session, { type: 'help', source: 'reference' });
    inspectGrammarReview(db);
    const saved = session;
    db.closeSync();
    db = testDatabase(file);
    store = new LearningStore(db, () => true);
    session = store.grammarReview.current('fi')!;
    expect(session).toEqual(saved);
    const a = frozenGrammarAdmission('fi', session.turns[0].exerciseId, 1);
    session = store.grammarReview.act(session, { type: 'submit', raw: null });
    expect(session.turns[0].receipts[0].outcome).toMatchObject({ classification: 'not_sure', assisted: true });
    const first = session.turns[0].receipts[0];
    session = store.grammarReview.act(session, { type: 'retry' });
    if (a.exercise.kind !== 'transform') throw Error('Expected written transformation');
    session = store.grammarReview.act(session, { type: 'draft', value: a.exercise.accepted[0] });
    session = store.grammarReview.act(session, { type: 'submit', raw: a.exercise.accepted[0] });
    expect(session.turns[0].receipts[0]).toEqual(first);
    expect(session.turns[0].receipts[1].outcome).toMatchObject({ classification: 'accepted', assisted: true, modality: 'supported_production' });
    inspectGrammarReview(db);
    const original = JSON.stringify(session.turns);
    const tampered = JSON.parse(original);
    tampered[0].receipts[1].outcome.assisted = false;
    db.runSync('UPDATE grammar_sessions SET turns=? WHERE id=?', JSON.stringify(tampered), session.id);
    expect(() => inspectGrammarReview(db)).toThrow();
    db.runSync('UPDATE grammar_sessions SET turns=? WHERE id=?', original, session.id);
    session = store.grammarReview.act(session, { type: 'continue' });
    expect(session.turns[1].help).toBeNull();
    expect(session.turns[1].draft).toBe('');
    inspectGrammarReview(db);
  } finally { db.closeSync(); rmSync(dir, { recursive: true, force: true }); }
});
it('uses the existing Swedish evaluator for grammar practice and preserves recognition versus production modalities', () => {
  const a = grammarAdmissions.find((a) => a.exercise.id === 'ex.daily-timetable.file-her-start')!;
  expect(gradeGrammar(a, 'Klockan sju börjar hon', false)).toMatchObject({ classification: 'accepted', assisted: false, modality: 'transformation' });
  expect(gradeGrammar(a, 'Klockan sju hon börjar', false).classification).toBe('conflict');
  expect(gradeGrammar(a, 'Klockan sju börjar hon', true)).toMatchObject({ classification: 'accepted', assisted: true, modality: 'supported_production' });
  const db = testDatabase();
  try {
    migrateLearning(db);
    const store = new LearningStore(db, () => true);
    completeThrough(store, 'sv', 'lesson.daily-timetable.lead-with-the-time');
    const scope = { kind: 'comparison', id: 'sv-main-clause-order' } as const;
    const session = store.grammarReview.start('sv', scope);
    expect(session.turns).toHaveLength(4);
    expect(session.turns.every((t) => frozenGrammarAdmission('sv', t.exerciseId, 1).language === 'sv')).toBe(true);
    inspectGrammarReview(db);
  } finally { db.closeSync(); }
});

it('reaches every Finnish practice item across general sessions without promoting recognition or repeating the first eight forever', () => {
  const db = testDatabase();
  try {
    migrateLearning(db);
    const store = new LearningStore(db, () => true);
    completeThrough(store, 'fi', 'lesson.fi-ext-arrangements.choose-the-object-form');
    const all = currentGrammarAdmissions('fi', { kind: 'general' });
    const practice = store.grammarReview;
    expect(practice.candidates('fi', { kind: 'general' }).map(c => c.admission.exercise.id)).toEqual(all.map(a => a.exercise.id));
    const seen = new Set<string>();
    for (let n = 0; n < 12 && seen.size < all.length; n++) {
      let session = practice.start('fi', { kind: 'general' });
      while (session.closedAt === null) {
        const turn = session.turns[session.cursor];
        const a = frozenGrammarAdmission('fi', turn.exerciseId, turn.version);
        seen.add(turn.exerciseId);
        const raw = a.exercise.accepted[0];
        session = practice.act(session, { type: 'draft', value: raw });
        session = practice.act(session, { type: 'submit', raw });
        if (a.version === 2 && a.exercise.kind === 'text_input') {
          const outcome = session.turns[session.cursor].receipts[0].outcome;
          expect(outcome).toMatchObject({ modality: 'independent_retrieval', assisted: false,
            observations: [{ target: expect.stringMatching(/^vocab\./), form: raw, evidence: 'demonstrated' }] });
        }
        session = practice.act(session, { type: 'continue' });
      }
    }
    expect(seen).toEqual(new Set(all.map(a => a.exercise.id)));
    inspectGrammarReview(db);
    db.runSync("UPDATE course_encounters SET role='recognition' WHERE target='vocab.kauppa' AND form='kaupassa'");
    expect(practice.candidates('fi', { kind: 'general' }).some(c => c.admission.exercise.scoredForm === 'kaupassa')).toBe(false);
    expect(() => inspectGrammarReview(db)).toThrow();
  } finally { db.closeSync(); }
}, 30000);

it('reveals complete v2 frames and distinguishes documented contrasts from unknown responses', () => {
  for (const a of grammarAdmissions.filter(a => a.version === 2)) {
    const receipt = (raw: string | null) => ({ raw, time: 0, help: null, outcome: gradeGrammar(a, raw, false) });
    const worked = formFeedback(a, receipt(null));
    if (worked?.kind !== 'worked') throw Error('Missing reveal for ' + a.exercise.id);
    expect(worked.steps[0].blocks[0]).toMatchObject({ kind: 'model', text: expect.not.stringContaining('___') });
    const mistake = Object.keys(a.exercise.feedback.specific)[0];
    const wrong = receipt(mistake);
    expect(formFeedback(a, wrong)).toMatchObject({ kind: 'correction', mistakeKey: mistake });
    expect(formFeedback(a, { ...wrong, raw: 'unrelated' })).toBeUndefined();
    expect(formFeedback(a, receipt(a.exercise.accepted[0]))?.kind).toBe('reinforcement');
    if (a.exercise.kind === 'text_input') expect(formFeedback(a, receipt('xyz'))).toBeUndefined();
  }
});
