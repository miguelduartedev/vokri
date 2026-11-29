import { z } from 'zod';
import type { CourseUnit } from './schema';

export type Lesson = CourseUnit['lesson'];
export type Exercise = Lesson['exercises'][number];
export const checkpointSchema = z.strictObject({
  version: z.literal(1),
  stepId: z.string().min(1).max(200),
  child: z.int().min(0).max(100),
  order: z.array(z.string().max(200)).max(64),
  draft: z.string().max(2000),
  responses: z.int().nonnegative(),
  pending: z.boolean(),
  acknowledged: z.array(z.string().max(200)).max(256),
  skipped: z.array(z.string().max(200)).max(256),
});
export type Checkpoint = z.infer<typeof checkpointSchema>;

export function exerciseAt(lesson: Lesson, stepId: string, child: number) {
  const step = lesson.steps.find((s) => s.id === stepId);
  const id =
    step?.kind === 'exercise'
      ? step.exerciseId
      : step?.kind === 'checkpoint'
        ? step.children[child]
        : undefined;
  return id ? lesson.exercises.find((e) => e.id === id) : undefined;
}

// Substitute only the authored boundary characters. Internal apostrophes, letters and length survive.
export function normalizeResponse(raw: string, profile: Lesson['normalization']) {
  const canonical = raw.normalize(profile.unicode).toLowerCase();
  return Array.from(canonical, (c) => (profile.punctuationAsBoundary.includes(c) ? ' ' : c))
    .join('')
    .trim()
    .replace(/\s+/gu, ' ');
}

const classification = z.enum([
  'accepted',
  'near',
  'conflict',
  'alternative',
  'unresolved',
  'not_sure',
]);
const modality = z.enum([
  'written_recognition',
  'cued_retrieval',
  'independent_retrieval',
  'supported_recognition',
  'supported_production',
]);
export const outcomeSchema = z.strictObject({
  classification,
  feedback: z.string().max(4096),
  model: z.string().max(2000),
  modality,
  assisted: z.boolean(),
  revision: z.int().positive(),
  scorer: z.literal(1),
  observations: z
    .array(
      z.strictObject({
        target: z.string().max(200),
        evidence: z.enum(['demonstrated', 'difficulty', 'unverified']),
        modality,
        assisted: z.boolean(),
      }),
    )
    .max(32),
  canRetry: z.boolean(),
  canContinue: z.literal(true),
});
export type Outcome = z.infer<typeof outcomeSchema>;

export function evaluate(
  lesson: Lesson,
  exercise: Exercise,
  revision: number,
  expectedId: string,
  raw: string | null,
  previousFeedback: boolean,
): Outcome {
  if (expectedId !== exercise.id || exercise.lessonId !== lesson.id)
    throw new Error('This exercise has changed.');
  const choice = exercise.kind === 'multiple_choice';
  const normalize = (v: string) => (choice ? v : normalizeResponse(v, lesson.normalization));
  if (
    raw !== null &&
    (raw.length > 2000 ||
      !normalize(raw) ||
      (choice && !exercise.choices.some((c) => c.id === raw)))
  )
    throw new Error('Enter or choose an answer.');
  const answer = raw === null ? '' : normalize(raw);
  const keyed = (map?: Record<string, string>) =>
    Object.entries(map ?? {}).find(([k]) => normalize(k) === answer)?.[1];
  const fb = exercise.feedback;
  const model = choice
    ? exercise.choices.find((c) => c.id === exercise.accepted[0])!.text
    : exercise.accepted[0];
  let kind: Outcome['classification'], feedback: string;
  if (raw === null) {
    kind = 'not_sure';
    feedback = fb.notSure;
  } else if (exercise.accepted.some((a) => normalize(a) === answer)) {
    kind = 'accepted';
    feedback = fb.correct;
  } else if (keyed(fb.near)) {
    kind = 'near';
    feedback = keyed(fb.near)!;
  } else if (keyed(fb.otherValidForm)) {
    kind = 'alternative';
    feedback = keyed(fb.otherValidForm)!;
  } else if (keyed(fb.specific) || choice) {
    kind = 'conflict';
    feedback = keyed(fb.specific) ?? model;
  } else {
    kind = 'unresolved';
    feedback = fb.other ?? model;
  }
  const assisted = raw === null || previousFeedback;
  const mode = choice
    ? assisted
      ? 'supported_recognition'
      : 'written_recognition'
    : assisted
      ? 'supported_production'
      : exercise.demand === 'cued recall'
        ? 'cued_retrieval'
        : 'independent_retrieval';
  const evidence =
    kind === 'accepted'
      ? 'demonstrated'
      : kind === 'near' || kind === 'conflict'
        ? 'difficulty'
        : 'unverified';
  return {
    classification: kind,
    feedback,
    model,
    modality: mode,
    assisted,
    revision,
    scorer: 1,
    observations: exercise.scored.map((target) => ({ target, evidence, modality: mode, assisted })),
    canRetry: kind !== 'accepted',
    canContinue: true,
  };
}

export function enterStep(
  lesson: Lesson,
  stepId: string,
  child = 0,
  acknowledged: string[] = [],
  skipped: string[] = [],
): Checkpoint {
  const exercise = exerciseAt(lesson, stepId, child);
  const order = exercise?.kind === 'multiple_choice' ? exercise.choices.map((c) => c.id) : [];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return {
    version: 1,
    stepId,
    child,
    order,
    draft: '',
    responses: 0,
    pending: false,
    acknowledged,
    skipped,
  };
}
