import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { courseLessons, openingUnit } from '@/domain/course';
import { boardPage, evaluate, exerciseAt, normalizeResponse } from '@/domain/course/interaction';
import type { LearningLanguage } from '@/domain/languages';
import { migrateLearning } from '@/learning/database';
import { LearningStore } from '@/learning/store';
import { inspectCourse } from '@/backup/course-validation';
import { testDatabase } from './learning-db';
import { bilingualInventory } from './backup-inventory';
import { cardsTables, courseTables, inventory, participate, walkLesson } from './course-fixture';

const cases: [LearningLanguage, number, string | null, string, string][] = [
  ['fi', 7, 'kiitos', 'accepted', 'independent_retrieval'],
  ['fi', 7, ' Kiitos! ', 'accepted', 'independent_retrieval'],
  ['fi', 7, 'kitos', 'near', 'independent_retrieval'],
  ['fi', 8, 'anteksi', 'near', 'independent_retrieval'],
  ['fi', 3, 'moi', 'alternative', 'cued_retrieval'],
  ['fi', 4, 'hei', 'alternative', 'cued_retrieval'],
  ['fi', 3, 'hei', 'accepted', 'cued_retrieval'],
  ['fi', 3, 'jotain', 'unresolved', 'cued_retrieval'],
  ['sv', 4, 'Hej', 'accepted', 'independent_retrieval'],
  ['sv', 4, 'Hej då', 'conflict', 'independent_retrieval'],
  ['sv', 5, 'Tack', 'accepted', 'independent_retrieval'],
  ['sv', 5, 'Hej', 'conflict', 'independent_retrieval'],
  ['sv', 3, 'b', 'accepted', 'written_recognition'],
  ['sv', 3, null, 'not_sure', 'supported_recognition'],
];
it.each(cases)(
  '%s exercise %s evaluates %p as %s with %s',
  (lang, i, raw, classification, modality) => {
    const { lesson, source } = openingUnit(lang),
      ex = lesson.exercises[i];
    const out = evaluate(lesson, ex, source.contentRevision, ex.id, raw, false);
    expect(out).toMatchObject({
      classification,
      modality,
      canContinue: true,
      assisted: raw === null,
    });
    expect(out.observations.map((o) => o.target)).toEqual(ex.scored);
    expect(out.feedback.length).toBeGreaterThan(0);
  },
);
it.each(['fi', 'sv'] as const)(
  '%s preserves meaningful characters, stable choice IDs and excludes empty submissions',
  (language) => {
    const { lesson } = openingUnit(language);
    const norm = (s: string) => normalizeResponse(s, lesson.normalization);
    for (const [a, b] of [
      ['vaara', 'väärä'],
      ['har', 'här'],
      ['såg', 'sag'],
      ['hej då', 'hejdå'],
      ['a-b', 'ab'],
      ['O’Neil', 'oneil'],
    ])
      expect(norm(a)).not.toBe(norm(b));
    expect(norm('  BRA,  tack! ')).toBe('bra tack');
    expect(norm('na\u0308kemiin')).toBe(norm('näkemiin'));
    const ex = lesson.exercises.find((e) => e.kind === 'text_input')!;
    for (const raw of ['', '  ', '!?'])
      expect(() => evaluate(lesson, ex, 2, ex.id, raw, false)).toThrow();
    const choice = lesson.exercises[0];
    expect(() => evaluate(lesson, choice, 2, choice.id, '99', false)).toThrow();
    expect(() => evaluate(lesson, choice, 2, ex.id, null, false)).toThrow();
    for (const e of lesson.exercises)
      expect(evaluate(lesson, e, 2, e.id, e.accepted[0], true)).toMatchObject({
        classification: 'accepted',
        assisted: true,
        modality: e.kind === 'text_input' ? 'supported_production' : 'supported_recognition',
      });
  },
);
it('migrates a populated bilingual v4, completes both reveal-only lessons and preserves every Cards value and rowid', () => {
  const db = testDatabase();
  migrateLearning(db, 4);
  const store = new LearningStore(db, () => true);
  bilingualInventory(store);
  const original = inventory(db, cardsTables);
  const objects = db.getAllSync('SELECT * FROM sqlite_schema ORDER BY name');
  migrateLearning(db);
  migrateLearning(db);
  expect(inventory(db, cardsTables)).toEqual(original);
  expect(db.getAllSync('SELECT * FROM sqlite_schema ORDER BY name')).toEqual(
    expect.arrayContaining(objects),
  );
  expect(Object.values(inventory(db, courseTables)).every((rows) => !rows.length)).toBe(true);
  expect(store.course.current('fi')).toBeUndefined();
  for (const lang of ['sv', 'fi'] as const) store.course.start(lang);
  expect(store.current('fi')?.cursor).toBe(1);
  expect(store.current('sv')?.phase).toBe('completed');
  for (const lang of ['sv', 'fi'] as const) {
    const a = participate(store.course, lang);
    expect(a.status).toBe('completed');
    expect(a.checkpoint.acknowledged).toHaveLength(lang === 'fi' ? 13 : 12);
    expect(a.checkpoint.skipped).toHaveLength(lang === 'sv' ? 1 : 0);
    expect(store.course.encountered(lang).size).toBe(6);
    expect(store.course.start(lang)).toEqual(a);
    store.course.act(a, { type: 'continue' });
  }
  const rows = db.getAllSync<{ outcome: string }>('SELECT outcome FROM course_submissions');
  expect(rows).toHaveLength(16);
  expect(
    rows.every((r) =>
      JSON.parse(r.outcome).observations.every(
        (o: { evidence: string }) => o.evidence === 'unverified',
      ),
    ),
  ).toBe(true);
  expect(db.getAllSync('SELECT * FROM course_completions')).toHaveLength(2);
  expect(inventory(db, cardsTables)).toEqual(original);
  inspectCourse(db);
  db.closeSync();
});
it('restores drafts and pending feedback from disk, preserves first response and rejects stale transitions atomically', () => {
  const dir = mkdtempSync(join(tmpdir(), 'vokri-course-')),
    path = join(dir, 'case.db');
  let db = testDatabase(path);
  migrateLearning(db);
  let store = new LearningStore(db, () => true);
  try {
    const a = participate(store.course, 'fi', (a) =>
      a.checkpoint.stepId.endsWith('courtesy-check'),
    );
    store.course.draft(a, ' ki');
    db.closeSync();
    db = testDatabase(path);
    store = new LearningStore(db, () => true);
    expect(store.course.current('fi')?.checkpoint.draft).toBe(' ki');
    const release = store.suspendWrites();
    expect(() => store.course.act(a, { type: 'submit', raw: 'kitos' })).toThrow(/busy/);
    release();
    db.execSync(
      "CREATE TRIGGER fail_checkpoint BEFORE UPDATE ON lesson_attempts BEGIN SELECT RAISE(ABORT,'fixture failure'); END;",
    );
    expect(() => store.course.act(a, { type: 'submit', raw: 'kitos' })).toThrow(/fixture failure/);
    expect(store.course.latest(a, 'ex.hello.greetings.check-thanks')).toBeUndefined();
    db.execSync('DROP TRIGGER fail_checkpoint');
    store.course.act(a, { type: 'submit', raw: 'kitos' });
    store.course.act(a, { type: 'submit', raw: null });
    db.closeSync();
    db = testDatabase(path);
    store = new LearningStore(db, () => true);
    let current = store.course.current('fi')!;
    expect(current.checkpoint).toMatchObject({
      pending: true,
      responses: 1,
      child: 0,
      draft: 'kitos',
    });
    store.course.act(current, { type: 'retry' });
    current = store.course.current('fi')!;
    store.course.act(current, { type: 'submit', raw: 'Kiitos!' });
    current = store.course.current('fi')!;
    expect(store.course.latest(current, 'ex.hello.greetings.check-thanks')).toMatchObject({
      raw: 'Kiitos!',
      responseNumber: 2,
      outcome: { assisted: true },
    });
    store.course.act(current, { type: 'continue' });
    store.course.act(current, { type: 'continue' });
    expect(store.course.current('fi')?.checkpoint).toMatchObject({
      child: 1,
      responses: 0,
      pending: false,
    });
    const done = participate(store.course, 'fi');
    expect(done.status).toBe('completed');
    inspectCourse(db);
    expect(
      db.getAllSync(
        'SELECT raw FROM course_submissions WHERE exerciseId=? ORDER BY responseNumber',
        'ex.hello.greetings.check-thanks',
      ),
    ).toEqual([{ raw: 'kitos' }, { raw: 'Kiitos!' }]);
  } finally {
    db.closeSync();
    rmSync(dir, { recursive: true, force: true });
  }
});
it('preserves unsupported history and carries earlier feedback into the explicitly restarted revision', () => {
  const db = testDatabase();
  migrateLearning(db);
  const { course } = new LearningStore(db, () => true);
  const old = participate(course, 'sv', (a) => a.checkpoint.pending);
  db.execSync(
    "PRAGMA foreign_keys=OFF; UPDATE lesson_attempts SET revision=1; UPDATE course_encounters SET revision=1; UPDATE course_submissions SET revision=1,outcome=json_set(outcome,\'$.revision\',1); PRAGMA foreign_keys=ON;",
  );
  expect(() => course.start('sv')).toThrow(/Restart explicitly/);
  course.act(old, { type: 'continue' });
  expect(course.current('sv')?.sequence).toBe(old.sequence);
  const next = course.start('sv', old.id);
  expect(next.id).not.toBe(old.id);
  course.act(next, { type: 'continue' });
  const choice = course.current('sv')!;
  course.act(choice, { type: 'submit', raw: 'b' });
  expect(course.latest(choice, openingUnit('sv').lesson.exercises[0].id)?.outcome.assisted).toBe(
    true,
  );
  inspectCourse(db);
  db.closeSync();
});

it.each(['current', 'saved pending'] as const)(
  'preserves pair evidence and page boundaries for a %s matching board',
  (mode) => {
    const db = testDatabase();
    try {
      migrateLearning(db);
      const { course } = new LearningStore(db, () => true);
      const lessons = courseLessons('fi');
      const target = lessons.findIndex(({ lesson }) => lesson.id === 'lesson.hello.first-review');
      for (const { lesson } of lessons.slice(0, target)) walkLesson(course, course.begin('fi', lesson.id));
      const { lesson } = lessons[target];
      const current = () => course.current('fi', lesson.id)!;
      const start = walkLesson(course, course.begin('fi', lesson.id), ({ checkpoint }) =>
        exerciseAt(lesson, checkpoint.stepId, checkpoint.child)?.kind === 'matching');
      const ex = exerciseAt(lesson, start.checkpoint.stepId, start.checkpoint.child)!;
      if (ex.kind !== 'matching') throw Error('Expected the authored matching board.');
      const page = boardPage(ex, start.checkpoint);
      const resolve = (left: string) => {
        const pair = ex.pairs.find((item) => item.left === left)!;
        course.act(current(), { type: 'endpoint', endpoint: { side: 'left', id: pair.left } });
        const selected = current();
        const answer = { type: 'endpoint', endpoint: { side: 'right', id: pair.right } } as const;
        return { selected, answer, pair };
      };
      const { selected, answer, pair } = resolve(page.left[0]);

      db.execSync("CREATE TEMP TRIGGER fail_cursor BEFORE UPDATE ON lesson_attempts BEGIN SELECT RAISE(ABORT, 'write failed'); END;");
      expect(() => course.act(selected, answer)).toThrow('write failed');
      expect(current()).toEqual(selected);
      expect(course.latest(current(), ex.id)).toBeUndefined();
      db.execSync('DROP TRIGGER fail_cursor');

      expect(course.act(selected, answer)).toMatchObject({
        classification: 'accepted', assisted: false, pair: { id: pair.id },
        observations: [expect.objectContaining({ target: pair.target, evidence: 'demonstrated' })],
      });
      expect(course.act(selected, answer)).toBeUndefined();
      expect(current()).toMatchObject({
        sequence: selected.sequence + 2,
        checkpoint: { pending: false, responses: 1, board: { resolved: [pair.id] } },
      });
      if (mode === 'saved pending') {
        // Recreate the legacy cursor after submission and before the learner pressed Continue.
        db.runSync("UPDATE lesson_attempts SET sequence=sequence-1,checkpoint=json_set(checkpoint,'$.pending',json('true')) WHERE id=?", current().id);
        inspectCourse(db);
        expect(current().checkpoint.pending).toBe(true);
        course.act(current(), { type: 'continue' });
      }
      inspectCourse(db);

      for (const left of page.left.slice(1)) {
        const { selected, answer } = resolve(left);
        course.act(selected, answer);
      }
      expect(current().checkpoint.pending).toBe(false);
      expect(course.latest(current(), ex.id)?.outcome).toMatchObject({ assisted: true, pair: { forced: true } });
      const secondPage = boardPage(ex, current().checkpoint);
      expect(secondPage.left).toHaveLength(ex.pairs.length - page.left.length);
      expect(secondPage.left).not.toContain(page.left[0]);
      for (const left of secondPage.left) {
        const { selected, answer } = resolve(left);
        course.act(selected, answer);
      }
      expect(current().checkpoint).toMatchObject({ pending: true, responses: ex.pairs.length });
      inspectCourse(db);
    } finally {
      db.closeSync();
    }
  },
);
