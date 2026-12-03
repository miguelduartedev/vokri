import { courseLessons, unitLessons, unitCompletionCopy } from '@/domain/course';
import { enterStep, evaluate, evaluatePair, type Exercise } from '@/domain/course/interaction';
import { reachedWords, referenceIndex } from '@/domain/course/references';
import { practicalProgress } from '@/domain/course/progress';
import { inspectCourse } from '@/backup/course-validation';
import { migrateLearning } from '@/learning/database';
import { LearningStore } from '@/learning/store';
import { testDatabase } from './learning-db';
import { bilingualInventory } from './backup-inventory';
import { walkLesson, inventory, cardsTables } from './course-fixture';

const unitId = 'unit.personal-profiles',
  units = unitLessons('sv', unitId);
function setup() {
  const db = testDatabase();
  migrateLearning(db);
  const store = new LearningStore(db, () => true);
  bilingualInventory(store);
  return { db, store, course: store.course };
}
it('unlocks 2.1, promotes the existing name heading, and keeps read-ahead and scheduling separate', () => {
  const { db, store, course } = setup(),
    name = 'sv-namn-3fcf931a';
  expect(() => course.begin('sv', units[0].lesson.id)).toThrow(/preceding/);
  expect(() => course.begin('fi', units[0].lesson.id)).toThrow();
  const refs = () => referenceIndex('sv', course.encounters('sv'), course.readSteps('sv'));
  expect(refs().find((r) => r.id === 'phrase.give-an-occupation')?.blocks[0].text).toContain(
    'job itself',
  );
  const grammar = refs().filter((r) => r.category === 'grammar');
  expect(grammar.filter((r) => /^grammar\.(shared-occasions|invitation-replies)\./.test(r.id))).toHaveLength(7);
  const finalA2Grammar = grammar.filter((r) => /^grammar\.(small-talk|study-and-work-plans)\./.test(r.id));
  expect(finalA2Grammar).toHaveLength(9);
  expect(finalA2Grammar.every((r) => !r.met)).toBe(true);
  expect(grammar.filter((r) => !/^grammar\.(choosing-goods|sharing-experiences|weather-and-dates|transport-choices|route-changes|shared-occasions|invitation-replies|small-talk|study-and-work-plans)\./.test(r.id))).toHaveLength(23);
  const extensionGrammar = refs().filter((r) => r.id.startsWith('grammar.choosing-goods.'));
  expect(extensionGrammar).toHaveLength(3);
  expect(extensionGrammar.every((r) => !r.met)).toBe(true);
  expect(refs().some((r) => r.id.endsWith('stress-the-missing-detail'))).toBe(true);
  expect(course.encounters('sv')).toHaveLength(0);
  for (const u of unitLessons('sv')) walkLesson(course, course.begin('sv', u.lesson.id));
  expect(course.recommended('sv')).toBe(units[0]);
  expect(refs().find((r) => r.wordId === name)?.role).toBe('recognition');
  expect(store.enrol('sv', [name])).toBe(1);
  const before = inventory(db, cardsTables);
  const a = walkLesson(course, course.begin('sv', units[0].lesson.id), (a) =>
    a.checkpoint.stepId.endsWith('label-a-profile'),
  );
  expect(refs().filter((r) => r.wordId === name)).toHaveLength(1);
  expect(refs().find((r) => r.wordId === name)?.role).toBe('production');
  expect(
    db.getAllSync(
      'SELECT role,lessonId FROM course_encounters WHERE target=? ORDER BY rowid',
      name,
    ),
  ).toEqual([
    { role: 'recognition', lessonId: 'lesson.first-meetings.give-your-name' },
    { role: 'production', lessonId: units[0].lesson.id },
  ]);
  expect(store.enrol('sv', [name])).toBe(0);
  walkLesson(course, a);
  for (const u of units.slice(1)) {
    expect(course.recommended('sv')).toBe(u);
    walkLesson(course, course.begin('sv', u.lesson.id));
  }
  expect(reachedWords('sv', unitId, course.encounters('sv'))).toHaveLength(28);
  const vocabulary = refs().filter((r) => r.wordId);
  expect(vocabulary).toHaveLength(44);
  expect(vocabulary.filter((r) => r.role === 'production')).toHaveLength(26);
  expect(vocabulary.find((r) => r.title === 'pratar')?.role).toBe('recognition');
  expect(vocabulary.find((r) => r.title === 'var')?.meaning).toContain('where');
  expect(inventory(db, cardsTables)).toEqual(before);
  inspectCourse(db);
  db.closeSync();
});

it.each([false, true])(
  'keeps primary practical outcomes on one form and appends later evidence (all revealed %s)',
  (reveals) => {
    const { db, course } = setup();
    const before = inventory(db, cardsTables);
    for (const u of courseLessons('sv').slice(0, 9))
      walkLesson(course, course.begin('sv', u.lesson.id));
    const final = units[4].lesson,
      get = () => course.current('sv', final.id)!;
    let a = walkLesson(course, course.begin('sv', final.id), (a) => !!a.checkpoint.variant);
    const primaryId = a.id;
    expect(a.checkpoint).toMatchObject({ variant: 'ceramics-studio', child: 0, disclosed: [] });
    const answer = (raw: string | null) => {
      const cp = get().checkpoint;
      course.act(get(), { type: 'submit', raw });
      const pending = get();
      expect(pending.checkpoint.disclosed).toEqual(cp.disclosed);
      inspectCourse(db);
      course.act(pending, { type: 'continue' });
    };
    for (const raw of [
      'Pratar du svenska?',
      'a',
      'Liv är lärare. Liv pratar svenska.',
      'Sala',
      'Hon bor i Sala',
    ])
      answer(reveals ? null : raw);
    a = get();
    expect(a.status).toBe('completed');
    expect(course.freshCheckpoint(a)).toBe(!reveals);
    const receipts = course.responses('sv').filter((r) => r.exerciseId.includes('.studio-'));
    expect(receipts).toHaveLength(5);
    expect(receipts.every((r) => !r.outcome.observations.length)).toBe(true);
    if (!reveals) {
      expect(
        receipts.find((r) => r.exerciseId.endsWith('-introduce'))!.outcome.dimensions,
      ).toMatchObject({
        'Used stated pronoun': 'unverified',
        'Composed job statement': 'demonstrated',
      });
      expect(receipts[0].outcome).toMatchObject({
        classification: 'conflict',
        dimensions: { 'Negation placement': 'unverified' },
      });
    }
    const alternate = course.begin('sv', final.id, { practice: true });
    expect(alternate.id).not.toBe(primaryId);
    expect(alternate.checkpoint).toMatchObject({
      variant: 'library-volunteers',
      disclosed: [],
      child: 0,
    });
    answer(null);
    answer('b');
    answer('Amir är lärare. Han bor i Skara.');
    course.act(get(), { type: 'submit', raw: 'Nej' });
    const repair = 'ex.personal-profiles.library-replace';
    expect(course.latest(get(), repair)?.outcome).toMatchObject({
      assisted: false,
      dimensions: {
        'Explicitly rejected entry': 'demonstrated',
        'Supplied replacement': 'difficulty',
      },
    });
    course.act(get(), { type: 'retry' });
    answer('Från Falun');
    answer('Han kommer inte från Skara.');
    expect(course.freshCheckpoint(get())).toBe(false);
    expect(course.freshCheckpoint(a)).toBe(!reveals);
    expect(course.completed('sv').size).toBe(10);
    expect(
      db.getAllSync('SELECT attemptId FROM course_completions WHERE lessonId=?', final.id),
    ).toEqual([{ attemptId: primaryId }]);
    const rows = course.responses('sv');
    expect(rows.find((r) => r.exerciseId === repair)?.outcome.assisted).toBe(true);
    expect(rows.find((r) => r.exerciseId.endsWith('.library-read'))!.outcome).toMatchObject({
      modality: 'written_recognition',
      assisted: false,
      capability: { result: 'demonstrated' },
    });
    const progress = practicalProgress('sv', rows).recent;
    expect(progress.some((r) => r.title === 'Correct a profile field')).toBe(true);
    expect(
      progress.some(
        (r) =>
          r.title === 'Read a volunteer’s reply' && r.description.includes('in a written exercise'),
      ),
    ).toBe(true);
    expect(progress.some((r) => r.description.includes('using supplied words'))).toBe(true);
    expect(progress.some((r) => r.description.includes('adapted the supplied sentence'))).toBe(
      true,
    );
    expect(unitCompletionCopy('sv', unitId).fresh).toBe(
      'In this written exchange, you asked for a personal detail and corrected the organiser’s record.',
    );
    const nextPractice = course.begin('sv', final.id, { practice: true });
    expect(nextPractice.checkpoint).toMatchObject({
      practice: true,
      variant: 'ceramics-studio',
      child: 0,
      disclosed: [],
    });
    walkLesson(course, nextPractice);
    expect(course.freshCheckpoint(get())).toBe(false);
    expect(course.completed('sv').size).toBe(10);
    expect(inventory(db, cardsTables)).toEqual(before);
    inspectCourse(db);
    db.closeSync();
  },
);

it.each([0, 1, 2])(
  'attributes a right-first mismatch to its highlighted left item on board %i',
  (i) => {
    const { lesson } = units[i];
    const ex = lesson.exercises.find(
      (e): e is Extract<Exercise, { kind: 'matching' }> => e.kind === 'matching',
    )!;
    const step = lesson.steps.find((s) => s.kind === 'exercise' && s.exerciseId === ex.id)!;
    const cp = enterStep(lesson, step.id),
      [first, other] = ex.pairs;
    const o = evaluatePair(
      ex,
      cp,
      JSON.stringify({ first: { side: 'right', id: first.right }, second: other.left }),
      1,
    );
    expect(o).toMatchObject({
      classification: 'conflict',
      feedback: other.feedback,
      pair: { id: other.id },
      observations: [{ target: other.target, evidence: 'difficulty' }],
    });
  },
);
it('keeps correct negation placement distinct from denying the right fact', () => {
  const { lesson } = units[4];
  for (const [suffix, raw] of [
    ['studio-deny', 'Liv bor inte i Sala'],
    ['library-deny', 'Han bor inte i Skara'],
  ]) {
    const ex = lesson.exercises.find((e) => e.id.endsWith(suffix))!;
    expect(evaluate(lesson, ex, 1, ex.id, raw, false)).toMatchObject({
      classification: 'conflict',
      dimensions: { 'Negation placement': 'demonstrated', 'Denied old claim': 'difficulty' },
      observations: [],
    });
  }
});
