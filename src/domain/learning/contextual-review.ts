import { z } from 'zod';
import reviewed from '../../content/review/contextual-v1.json';
import { introductionForms, resolveLesson } from '../course';
import { evaluate, normalizeResponse, outcomeSchema, type Lesson } from '../course/interaction';
import { exerciseSchema } from '../course/schema';
import { getVocabularyItem } from '../vocabulary/registry';
import type { LearningLanguage } from '../languages';
import type { Direction, Rating } from './model';
import { scheduleRating, type ReviewState } from './review';

const normalizations = reviewed as (typeof reviewed[number] & { normalization: Lesson['normalization'] })[];
export const contextualAdmissions = normalizations.map((record) => ({
  ...record,
  languageId: record.languageId as LearningLanguage,
  direction: 'production' as const,
  scorer: 1 as const,
  exercise: exerciseSchema.parse(record.exercise),
}));
export type ContextualPrompt = typeof contextualAdmissions[number];
const text = z.string().max(2000);
const schedulerRating = z.enum(['Knew It', 'Again']);
export const scheduleStateSchema = z.strictObject({
  dueAt: z.int().min(-8640000000000000).max(8640000000000000),
  level: z.int().min(0).max(5),
  spacedSuccesses: z.int().nonnegative(),
  familiarity: z.enum(['learning', 'becoming_familiar', 'familiar']),
  lastRating: z.enum(['Knew It', 'Almost', 'Again']).nullable(),
});
export const contextualReceiptSchema = z.strictObject({
  raw: text.nullable(),
  time: z.int().min(-8640000000000000).max(8640000000000000),
  outcome: outcomeSchema,
  action: schedulerRating.nullable(),
  next: scheduleStateSchema.nullable(),
  ratingsThrough: z.int().nonnegative(),
});
export const contextualPracticeSchema = z.strictObject({ raw: text, outcome: outcomeSchema });
export type ContextualReceipt = z.infer<typeof contextualReceiptSchema>;

export function currentContextualPrompt(languageId: LearningLanguage, wordId: string, direction: Direction) {
  const record = contextualAdmissions.find((entry) =>
    entry.languageId === languageId && entry.wordId === wordId && entry.direction === direction,
  );
  if (!record) return;
  const { exercise, form, sense } = record;
  const item = getVocabularyItem({ languageId, wordId });
  if (item?.displayForm !== form || item.lemma !== form || item.english !== record.english) return;
  const unit = resolveLesson(languageId, exercise.lessonId);
  const step = unit.lesson.steps.find(({ id }) => id === record.stepId);
  const authored = unit.lesson.exercises.find(({ id }) => id === exercise.id);
  if (!step || !('encounters' in step) || record.promotion !== !!step.promotions?.includes(wordId) ||
      unit.source.contentRevision !== record.contentRevision || unit.source.editorialStatus !== record.editorialStatus ||
      JSON.stringify(authored) !== JSON.stringify(exercise) ||
      JSON.stringify(unit.lesson.normalization) !== JSON.stringify(record.normalization)) return;
  if (exercise.kind !== 'text_input' || !exercise.reviewCandidate || exercise.hint ||
      exercise.suppliedCue || exercise.guidedInput || exercise.answerParts || exercise.lineCount ||
      exercise.labelSlots || exercise.planSuggestion || exercise.profileReply || exercise.meetingReply ||
      exercise.scored.length !== 1 || exercise.scored[0] !== wordId ||
      !['originating_encounter', 'source_lesson_attempted', 'approved_editorial_state', 'selected_due_target']
        .every((gate) => exercise.eligibility?.some((value) => gate === value)) ||
      exercise.accepted.some((key) => normalizeResponse(key, record.normalization) !== form) ||
      !introductionForms(unit, step).some((entry) =>
        entry.target === wordId && entry.form === form && entry.sense === sense && entry.role === 'production')) return;
  return record;
}

export function frozenContextualPrompt(snapshot: string, languageId: LearningLanguage, wordId: string, direction: Direction) {
  // Retain every shipped admission version. A later authoring revision must append its own snapshot.
  const record = contextualAdmissions.find((entry) =>
    entry.languageId === languageId && entry.wordId === wordId && entry.direction === direction &&
    JSON.stringify(entry) === snapshot,
  );
  if (!record) throw new Error('Invalid contextual Review presentation.');
  return record;
}

export function gradeContextual(prompt: ContextualPrompt, raw: string | null, practice = false) {
  const { exercise, contentRevision, normalization, scorer } = prompt;
  return evaluate({ id: exercise.lessonId, normalization }, exercise,
    contentRevision, exercise.id, raw, practice, false, [], scorer);
}

export function contextualReceipt(
  prompt: ContextualPrompt, prior: ReviewState, raw: string | null, time: number, ratingsThrough: number,
): ContextualReceipt {
  const outcome = gradeContextual(prompt, raw);
  let action: Extract<Rating, 'Knew It' | 'Again'> | null = null;
  if (outcome.classification === 'accepted' && !outcome.assisted &&
      (outcome.modality === 'independent_retrieval' || outcome.modality === 'cued_retrieval') &&
      outcome.observations.some(({ target, evidence }) => target === prompt.wordId && evidence === 'demonstrated')) {
    action = 'Knew It';
  } else if (['not_sure', 'near', 'conflict'].includes(outcome.classification)) {
    // Admission is limited to direct typed recall. Near and conflict are explicit diagnostic keys.
    action = 'Again';
  }
  return { raw, time, outcome, action, next: action && scheduleRating(prior, action, time), ratingsThrough };
}

// These authored admissions ask for one dictionary word and carry no scenario
// facts. Use the independent Cards snapshot for their display cue only.
const standaloneDictionaryCues = new Set([
  'ex.food-and-quantities.coffee-tea-water.recall-vesi',
  'ex.food-and-quantities.coffee-tea-water.recall-maito',
  'ex.food-and-quantities.food-you-use.recall-leipa',
  'ex.food-and-quantities.food-you-use.recall-omena',
]);

// Published cues are immutable because they are part of the backup validation contract.
const scopedCounterpartCues = {
  'ex.belongings.offer-at-the-door': { language: 'sv', locale: 'fi', text: 'tässä' },
  'ex.daily-life.monday-thursday.write-monday': { language: 'fi', locale: 'sv', text: 'måndag' },
  'ex.people-and-descriptions.people-close-to-you.write-ystava': {
    language: 'fi', locale: 'sv', text: 'vän – ordet du tidigare kände igen i enhet 2, inte vardagsordet för kompis.',
  },
} as const;

export function scopedContextualCue(exerciseId: string, language: string, locale: string) {
  const cue = scopedCounterpartCues[exerciseId as keyof typeof scopedCounterpartCues];
  if (cue?.language === language && cue.locale === locale) {
    return { exerciseId, text: cue.text, locale: cue.locale };
  }
}

export function contextualDisplayCue(
  prompt: ContextualPrompt,
  snapshot?: import('./flashcard-content').FlashcardSnapshot,
) {
  if (snapshot?.contextual?.exerciseId === prompt.exercise.id)
    return { text: snapshot.contextual.text, locale: snapshot.contextual.locale };
  return standaloneDictionaryCues.has(prompt.exercise.id) &&
    prompt.english === prompt.sense && snapshot?.target === prompt.form &&
    snapshot.locale !== 'en' && snapshot.locale !== prompt.languageId
    ? { text: snapshot.meaning, locale: snapshot.locale }
    : undefined;
}
