import * as registry from '@/domain/course';
import { unitLessons } from '@/domain/course';
import {
  applyPair,
  boardPage,
  enterStep,
  evaluate,
  evaluatePair,
  exerciseAt,
  type Exercise,
} from '@/domain/course/interaction';
import { inspectCourse } from '@/backup/course-validation';
import { migrateLearning } from '@/learning/database';
import { LearningStore } from '@/learning/store';
import { testDatabase } from './learning-db';
import { bilingualInventory } from './backup-inventory';
import { cardsTables, inventory, walkLesson } from './course-fixture';

it.each([false, true])(
  'finishes both Hello units and the alternate checkpoint, preserving Cards (reveals %s)',
  (reveal) => {
    const db = testDatabase();
    migrateLearning(db);
    const store = new LearningStore(db, () => true),
      { course } = store;
    bilingualInventory(store);
    const before = inventory(db, cardsTables);
    for (const language of ['fi', 'sv'] as const) {
      const units = unitLessons(language);
      expect(() => course.begin(language, units[1].lesson.id)).toThrow();
      expect(() =>
        course.begin(language, unitLessons(language === 'fi' ? 'sv' : 'fi')[0].lesson.id),
      ).toThrow();
      for (const [i, unit] of units.entries()) {
        expect(course.recommended(language).lesson.id).toBe(unit.lesson.id);
        const a = course.begin(language, unit.lesson.id);
        expect(a.revision).toBe(i === 0 ? 2 : 1);
        const end = walkLesson(course, a, () => false, reveal);
        expect(end.status).toBe('completed');
        expect(course.completed(language).size).toBe(i + 1);
        inspectCourse(db);
        if (language === 'sv' && i === 4) {
          expect(course.freshCheckpoint(end)).toBe(!reveal);
          const later = course.begin(language, unit.lesson.id, { practice: true });
          expect(later.checkpoint).toMatchObject({
            child: 0,
            variant: 'library',
            disclosed: [],
            acknowledged: [],
          });
          expect(() => course.begin(language, unit.lesson.id, { practice: true })).toThrow();
          const finished = walkLesson(course, later);
          expect(finished.checkpoint.acknowledged).toHaveLength(1);
          const laterTurns = course.responses('sv');
          expect(
            laterTurns.find((r) => r.exerciseId === 'ex.first-meetings.library-ask-the-visitor')
              ?.outcome.assisted,
          ).toBe(reveal);
          expect(
            laterTurns.find((r) => r.exerciseId === 'ex.first-meetings.library-your-badge')?.outcome
              .assisted,
          ).toBe(false);
          expect(course.freshCheckpoint(finished)).toBe(!reveal);
          expect(course.completed(language).size).toBe(5);
          inspectCourse(db);
        }
      }
    }
    expect(inventory(db, cardsTables)).toEqual(before);
    expect(db.getAllSync('SELECT * FROM course_completions')).toHaveLength(10);
    db.closeSync();
  },
);

it('evaluates occurrence IDs, distractors, repeated surfaces and intact multiword constituents', () => {
  const { lesson } = unitLessons('fi')[1],
    ex = lesson.exercises.find((e) => e.kind === 'token_build')!;
  function score(tokens: string[], exercise: Exercise = ex, help = false) {
    return evaluate(lesson, exercise, 1, exercise.id, JSON.stringify(tokens), help);
  }
  expect(score(ex.sequences[0])).toMatchObject({
    modality: 'guided_construction',
    assisted: false,
    observations: [{ target: 'grammar.olla-present-1sg-2sg' }],
  });
  expect(score(['you', 'first', 'name']).feedback).toMatch(/Olen/);
  expect(score(['name', 'you', 'second']).classification).toBe('conflict');
  expect(() => score(['you'])).toThrow();
  expect(() => score(['you', 'you', 'name'])).toThrow();
  const fixture = {
    ...ex,
    tokens: [
      { id: '1', text: 'ja' },
      { id: '2', text: 'ja' },
      { id: '3', text: 'minä olen' },
    ],
    sequences: [['2', '3', '1']],
  };
  expect(score(['2', '3', '1'], fixture, true).modality).toBe('supported_production');
  expect(score(['1', '3', '2'], fixture).classification).toBe('conflict');
});
it('keeps the source name, second-person verb, requested pronoun and spelling distinct', () => {
  const { lesson } = unitLessons('fi')[4],
    ex = lesson.exercises.find((e) => e.kind === 'transform')!;
  const score = (raw: string) => evaluate(lesson, ex, 1, ex.id, raw, false);
  expect(score('Sinä olet Leo!')).toMatchObject({
    modality: 'transformation',
    classification: 'accepted',
  });
  expect(score('Olet Leo')).toMatchObject({
    classification: 'alternative',
    dimensions: { 'second-person verb': 'demonstrated', 'second-person pronoun': 'unverified' },
  });
  expect(score('Sina olet Leo').classification).toBe('near');
  expect(score('Sinä olen Leo').classification).toBe('conflict');
  expect(score('Sinä olet Aino').classification).toBe('unresolved');
});
it('attaches feedback to the starting endpoint, preserving independent pairs and supporting the final choice', () => {
  const { lesson } = unitLessons('fi')[4],
    ex = lesson.exercises.find((e) => e.kind === 'matching')!;
  const step = lesson.steps.find((s) => s.kind === 'exercise' && s.exerciseId === ex.id)!;
  const cp = enterStep(lesson, step.id);
  const [first, second, third, fourth] = ex.pairs;
  function decision(side: 'left' | 'right', id: string, second: string | null) {
    const o = evaluatePair(ex, cp, JSON.stringify({ first: { side, id }, second }), 1);
    cp.board = applyPair(ex, cp, o);
    return o;
  }
  expect(boardPage(ex, cp).left).toHaveLength(4);
  const miss = decision('right', first.right, second.left);
  expect(miss).toMatchObject({
    classification: 'conflict',
    feedback: first.feedback,
    pair: { id: first.id },
    observations: [{ target: first.target }],
  });
  expect(decision('right', first.right, null)).toMatchObject({
    assisted: true,
    classification: 'not_sure',
  });
  expect(decision('left', second.left, second.right).assisted).toBe(false);
  expect(decision('left', third.left, third.right).assisted).toBe(false);
  expect(decision('left', fourth.left, fourth.right)).toMatchObject({
    assisted: true,
    pair: { forced: true },
  });
  expect(boardPage(ex, cp).left).not.toContain(first.left);
});
it('bounds badge and repair alternatives, recording only the written practical outcome', () => {
  const { lesson } = unitLessons('sv')[4];
  const score = (turn: string, raw: string) => {
    const ex = lesson.exercises.find((e) => e.id.endsWith('workshop-' + turn))!;
    return evaluate(lesson, ex, 1, ex.id, raw, false);
  };
  expect(score('your-badge', 'Hej! Mitt namn är Ida')).toMatchObject({
    classification: 'accepted',
    observations: [],
    capability: { turn: 'your-badge', result: 'demonstrated' },
  });
  expect(score('your-badge', 'HejIda').classification).toBe('unresolved');
  expect(score('recover-the-detail', 'Ursäkta, hur stavas det? Tack!').classification).toBe(
    'accepted',
  );
  expect(score('recover-the-detail', 'Kan du inte skriva det?').classification).toBe('unresolved');
});
it('gates a later purchase quote on acknowledgement and keeps the price independent of corrected quantity', () => {
  const { lesson } = unitLessons('sv')[4],
    sample = lesson.exercises.find((e) => e.kind === 'text_input')!;
  const order: Exercise = {
    ...sample,
    id: 'fixture.order',
    accepted: ['Två bullar'],
    feedback: {
      ...sample.feedback,
      specific: { 'Tre bullar': 'The order is two buns. Två bullar.' },
    },
    scored: [],
    capability: 'place-order',
    dimensionsByAnswer: {
      'tre bullar': { product: 'demonstrated', plural: 'demonstrated', quantity: 'difficulty' },
    },
  };
  const price: Exercise = {
    ...sample,
    id: 'fixture.price',
    prompt: 'The two buns cost 20 kr. What price did the seller quote?',
    accepted: ['20 kr'],
    scored: [],
    capability: 'read-price',
  };
  const checkpoint = {
    id: 'fixture.purchase',
    kind: 'checkpoint' as const,
    heading: 'At the counter',
    instruction: 'Place the order.',
    required: true,
    linked: [],
    children: [order.id, price.id],
    facts: { [order.id]: 'Confirmed order · Två bullar' },
  };
  const fixture = { ...lesson, prerequisites: [], steps: [checkpoint], exercises: [order, price] };
  const scoped = { ...unitLessons('sv')[4], lesson: fixture };
  const lookup = jest.spyOn(registry, 'resolveLesson').mockReturnValue(scoped);
  const db = testDatabase();
  try {
    migrateLearning(db);
    const { course } = new LearningStore(db, () => true);
    let a = course.begin('sv', fixture.id);
    const current = () => course.current('sv')!;
    const visible = () => {
      const cp = current().checkpoint;
      return exerciseAt(fixture, cp.stepId, cp.child, cp.variant)!;
    };
    course.act(a, { type: 'continue' });
    expect(visible().id).toBe(order.id);
    course.act(a, { type: 'submit', raw: 'Tre bullar' });
    const out = course.latest(a, order.id)!.outcome;
    expect(out).toMatchObject({
      classification: 'conflict',
      model: 'Två bullar',
      dimensions: { product: 'demonstrated', plural: 'demonstrated', quantity: 'difficulty' },
    });
    expect(visible().prompt).not.toContain('20 kr');
    course.act(current(), { type: 'retry' });
    course.act(current(), { type: 'submit', raw: 'Två bullar' });
    expect(course.latest(a, order.id)?.outcome.assisted).toBe(true);
    course.act(current(), { type: 'continue' });
    a = current();
    expect(a.checkpoint.disclosed).toEqual([order.id]);
    expect(visible().prompt).toContain('20 kr');
    course.act(a, { type: 'submit', raw: '20 kr' });
    expect(course.latest(a, price.id)?.outcome).toMatchObject({
      assisted: false,
      capability: { result: 'demonstrated' },
    });
  } finally {
    lookup.mockRestore();
    db.closeSync();
  }
});

it('keeps the selected endpoint across a failed transaction and marks the other exposed pair as supported', () => {
  const db = testDatabase();
  migrateLearning(db);
  const { course } = new LearningStore(db, () => true);
  const [opening, second] = unitLessons('fi');
  walkLesson(course, course.begin('fi', opening.lesson.id));
  let a = walkLesson(course, course.begin('fi', second.lesson.id), (a) =>
    a.checkpoint.stepId.endsWith('match-person'),
  );
  const ex = second.lesson.exercises.find((ex) => ex.kind === 'matching')!;
  const [one, two] = ex.pairs;
  const select = (side: 'left' | 'right', id: string) => {
    course.act(a, { type: 'endpoint', endpoint: { side, id } });
    a = course.current('fi')!;
  };
  select('right', one.right);
  select('right', two.right);
  select('right', two.right);
  expect(a.checkpoint.board?.selected).toBeNull();
  select('right', one.right);
  db.execSync(
    "CREATE TRIGGER fail_board BEFORE UPDATE ON lesson_attempts BEGIN SELECT RAISE(ABORT,'test failure'); END;",
  );
  expect(() => select('left', two.left)).toThrow();
  expect(course.current('fi')).toEqual(a);
  expect(course.latest(a, ex.id)).toBeUndefined();
  db.execSync('DROP TRIGGER fail_board');
  const stale = a;
  select('left', two.left);
  course.act(stale, { type: 'endpoint', endpoint: { side: 'left', id: two.left } });
  expect(a.checkpoint.responses).toBe(1);
  expect(new Set(a.checkpoint.board!.helped)).toEqual(new Set([one.id, two.id]));
  course.act(a, { type: 'retry' });
  a = course.current('fi')!;
  select('left', two.left);
  select('right', two.right);
  expect(course.latest(a, ex.id)?.outcome).toMatchObject({
    assisted: true,
    pair: { id: two.id, forced: false },
  });
  inspectCourse(db);
  db.closeSync();
});

it('preserves an archived v2 pair receipt without grading it against the current manuscript', () => {
  const db = testDatabase();
  migrateLearning(db);
  const { course } = new LearningStore(db, () => true);
  const [opening, second] = unitLessons('fi');
  walkLesson(course, course.begin('fi', opening.lesson.id));
  const old = walkLesson(
    course,
    course.begin('fi', second.lesson.id),
    (a) => a.checkpoint.stepId.endsWith('match-person') && a.checkpoint.pending,
  );
  db.execSync('PRAGMA foreign_keys=OFF');
  db.runSync('UPDATE lesson_attempts SET revision=7 WHERE id=?', old.id);
  db.runSync(
    "UPDATE course_submissions SET revision=7,outcome=json_set(outcome,'$.revision',7,'$.feedback','Archived confirmation') WHERE attemptId=?",
    old.id,
  );
  db.runSync('UPDATE course_encounters SET revision=7 WHERE attemptId=?', old.id);
  db.execSync('PRAGMA foreign_keys=ON');
  inspectCourse(db);
  expect(() => course.begin('fi', second.lesson.id)).toThrow(/Restart explicitly/);
  const next = course.begin('fi', second.lesson.id, { restartId: old.id });
  expect(next.id).not.toBe(old.id);
  inspectCourse(db);
  db.runSync(
    "UPDATE course_submissions SET raw=json_set(raw,'$.first.id','foreign') WHERE attemptId=?",
    old.id,
  );
  expect(() => inspectCourse(db)).toThrow();
  db.closeSync();
});
