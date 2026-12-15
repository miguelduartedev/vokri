import { extensionLinks } from '@/content/grammar/fi-exercises';
import { courseLessons } from '@/domain/course';
import { evaluate, type Outcome } from '@/domain/course/interaction';
import { resolveGrammarFeedback, validateGrammarFeedback } from '@/domain/course/grammar-feedback';

const examples = {
  fi: ['fi', 'ex.food-and-quantities.a-little-a-lot-two.two-apples-choice', 'c'],
  sv: ['sv', 'ex.daily-timetable.file-her-start', 'Klockan sju hon börjar'],
  correct: ['sv', 'ex.leisure-plans.describe-the-ett-word', 'roligt'],
  worked: ['fi', 'ex.where-are-you.location-review.final-in-shop', null],
} as const;

function fixture([language, exerciseId, raw]: typeof examples[keyof typeof examples]) {
  const unit = courseLessons(language).find((u) => u.lesson.exercises.some((e) => e.id === exerciseId))!;
  const exercise = unit.lesson.exercises.find((e) => e.id === exerciseId)!;
  const receipt: { raw: string | null; outcome: Outcome } = { raw, outcome: evaluate(unit.lesson, exercise, unit.source.contentRevision, exercise.id, raw, false) };
  return { language, unit, exercise, receipt, resolve: (r = receipt) => resolveGrammarFeedback(language, unit.lesson, exercise, r) };
}
it('resolves only the authored Finnish plural mistake, not another option or an accepted answer', () => {
  const { unit, exercise, receipt, resolve } = fixture(examples.fi);
  const before = JSON.stringify(receipt);
  const content = resolve();
  expect(content).toMatchObject({ kind: 'correction', mistakeKey: 'c', model: 'kaksi omenaa' });
  expect(receipt.outcome.classification).toBe('conflict');
  for (const raw of ['a', 'b']) expect(resolve({
    raw, outcome: evaluate(unit.lesson, exercise, unit.source.contentRevision, exercise.id, raw, false),
  })).toBeUndefined();
  expect(JSON.stringify(receipt)).toBe(before);
  expect(() => validateGrammarFeedback([content, content])).toThrow();
  expect(() => validateGrammarFeedback([{ ...content, mistakeKey: 'missing' }])).toThrow();
  expect(() => validateGrammarFeedback([{ ...content, conceptId: 'grammar.time-first-main-clause' }])).toThrow();
  expect(() => validateGrammarFeedback([{ ...content, model: 'wrong' }])).toThrow();
});
it('matches only the exact normalized Swedish mistake and the recorded deterministic explanation', () => {
  const { unit, exercise, receipt, resolve } = fixture(examples.sv);
  expect(resolve()).toMatchObject({ kind: 'correction', model: 'Klockan sju börjar hon' });
  const raw = '  klockan sju hon börjar  ';
  expect(resolve({ raw, outcome: evaluate(unit.lesson, exercise, unit.source.contentRevision, exercise.id, raw, false) })).toBeDefined();
  for (const alternative of ['Hon börjar klockan sju', 'Klockan sju slutar hon', 'Klockan sju börjar hon']) {
    expect(resolve({ raw: alternative, outcome: evaluate(unit.lesson, exercise, unit.source.contentRevision, exercise.id, alternative, false) })).toBeUndefined();
  }
  expect(resolve({ ...receipt, outcome: { ...receipt.outcome, feedback: 'legacy explanation' } })).toBeUndefined();
  expect(resolve({ ...receipt, outcome: { ...receipt.outcome, classification: 'alternative' } })).toBeUndefined();
});
it('reinforces only accepted canonical responses and preserves independent evidence', () => {
  const { receipt, resolve } = fixture(examples.correct);
  const before = JSON.stringify(receipt);
  expect(receipt.outcome.classification).toBe('accepted');
  expect(receipt.outcome.assisted).toBe(false);
  expect(resolve()?.kind).toBe('reinforcement');
  expect(JSON.stringify(receipt)).toBe(before);
});
it('reveals a worked solution only for a recorded Not sure response and validates the final model', () => {
  const { receipt, resolve, unit, exercise } = fixture(examples.worked);
  expect(receipt.outcome).toMatchObject({ classification: 'not_sure', assisted: true });
  const content = resolve();
  if (content?.kind !== 'worked') throw Error('Expected worked explanation');
  expect(content.steps).toHaveLength(3);
  expect(content.steps[2].blocks[0]).toMatchObject({ kind: 'example', text: receipt.outcome.model });
  expect(() => validateGrammarFeedback([{ ...content, steps: content.steps.slice(0, 2) }])).toThrow();
  const raw = exercise.accepted[0];
  expect(resolve({ raw, outcome: evaluate(unit.lesson, exercise, unit.source.contentRevision, exercise.id, raw, false) })).toBeUndefined();
});

it('matches only the documented Extension contrasts, including normalized near responses', () => {
  for (const { exerciseId, near, conceptId } of extensionLinks) {
    const unit = courseLessons('fi').find(u => u.lesson.exercises.some(e => e.id === exerciseId))!;
    const ex = unit.lesson.exercises.find(e => e.id === exerciseId)!;
    expect(unit.lesson.steps.some(s => s.kind === 'exercise' && s.exerciseId === exerciseId)).toBe(true);
    const resolve = (raw: string | null) => {
      const outcome = evaluate(unit.lesson, ex, unit.source.contentRevision, ex.id, raw, false);
      return resolveGrammarFeedback('fi', unit.lesson, ex, { raw, outcome });
    };
    expect(resolve(null)).toMatchObject({ kind: 'worked', conceptId, model: ex.accepted[0] });
    expect(resolve(ex.accepted[0])?.kind).toBe('reinforcement');
    expect(resolve('xyz')).toBeUndefined();
    if (near) expect(resolve(' ' + near.toUpperCase() + ' ')).toMatchObject({ kind: 'correction', mistakeKey: near });
  }
});
