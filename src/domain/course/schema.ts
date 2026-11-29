import { z } from 'zod';
import { getVocabularyItem } from '../vocabulary/registry';

const text = z.string().trim().min(1);
const ids = z.array(text);
const block = z.object({
  kind: z.enum(['heading', 'example', 'text']),
  text,
  translation: text.optional(),
  context: text.optional(),
});
const stepBase = z.object({ id: text, required: z.boolean() });
const step = z.discriminatedUnion('kind', [
  stepBase.extend({
    kind: z.enum(['explanation', 'example_set', 'vocabulary_intro', 'phrase_intro', 'spoken_note']),
    blocks: z.array(block).min(1),
    linked: ids,
    encounters: ids,
  }),
  stepBase.extend({ kind: z.literal('exercise'), exerciseId: text }),
  stepBase.extend({
    kind: z.literal('checkpoint'),
    heading: text,
    instruction: text,
    linked: ids,
    children: ids.min(1),
  }),
]);
const exercise = z.object({
  id: text,
  lessonId: text,
  intent: z.enum(['recognition', 'recall']),
  demand: text,
  prompt: text,
  stimulus: text.nullable(),
  hint: text.nullable(),
  accepted: ids.min(1),
  linked: ids,
  scored: ids,
  reviewCandidate: z.boolean(),
  feedback: z.object({
    correct: text,
    notSure: text,
    specific: z.record(text, text),
    near: z.record(text, text).optional(),
    otherValidForm: z.record(text, text).optional(),
    other: text.optional(),
  }),
});
export const unitSchema = z.object({
  language: z.enum(['fi', 'sv']),
  courseId: text,
  stageId: z.literal('stage.a1-foundations'),
  stageTitle: text,
  unitId: text,
  unitTitle: text,
  foundationsUnits: z.int().positive(),
  laterLessonTitles: ids,
  source: z.object({
    manuscript: text,
    manuscriptRevision: text,
    contentRevision: z.number().int().positive(),
    editorialStatus: z.literal('needs_review'),
    reviewedBy: text.nullable(),
    reviewedAt: text.nullable(),
    attribution: text,
  }),
  vocabulary: z.array(
    z.object({
      languageId: z.enum(['fi', 'sv']),
      wordId: text,
      sense: text,
      form: text,
      role: z.enum(['recognition', 'production', 'support']),
    }),
  ),
  phrases: z.array(
    z.object({ id: text, expression: text, english: text, role: z.literal('recognition') }),
  ),
  lesson: z.object({
    id: text,
    title: text,
    objective: text,
    minutes: z.tuple([z.number().int().positive(), z.number().int().positive()]),
    availability: z.enum(['preview', 'playable']),
    prerequisites: ids,
    steps: z.array(step).min(1),
    exercises: z.array(
      z.discriminatedUnion('kind', [
        exercise.extend({
          kind: z.literal('multiple_choice'),
          choices: z.array(z.object({ id: text, text })).min(2),
        }),
        exercise.extend({ kind: z.literal('text_input') }),
      ]),
    ),
    normalization: z.object({
      profile: text,
      unicode: z.literal('NFC'),
      caseSensitive: z.literal(false),
      trimAndCollapseWhitespace: z.literal(true),
      punctuationAsBoundary: ids,
      ignoreTerminalPunctuation: z.boolean(),
      preserveLetters: z.literal(true),
    }),
    participation: z.object({
      notSureLabel: text,
      allowModel: z.literal(true),
      modelHeading: text.optional(),
      modelAcknowledgement: text.optional(),
      supportedFeedback: text.optional(),
      unverifiedFeedback: text.optional(),
      nearHeading: text.optional(),
      incorrectHeading: text.optional(),
      otherValidFormHeading: text.optional(),
      retryAfterFeedback: z.literal('supported'),
      firstResponseOnly: z.literal(true),
    }),
    completion: z.object({
      require: z.literal('acknowledge_required_steps_and_responses'),
      notSureCounts: z.literal(true),
      body: text,
      heading: text.optional(),
      nextLabel: text.optional(),
      returnLabel: text.optional(),
      nextRetrieval: text.optional(),
    }),
  }),
});
export type CourseUnit = z.infer<typeof unitSchema>;

function unique(values: string[], label: string) {
  const set = new Set(values);
  if (values.length !== set.size) throw new Error('Duplicate ' + label);
  return set;
}

// This first package format identifies introductions by a bare target ID within a lesson.
// Uniqueness here disambiguates those local references; a later package can name occurrences
// of different forms or senses of one lexical identity. The curriculum may span many lessons.
// Validate packaged references before release. Navigation never opens the learner database to validate content.
export function validateUnit(unit: CourseUnit) {
  const { language, lesson } = unit;
  const unitKey = unit.unitId.replace(/^unit\./, '');
  if (
    unit.courseId !== 'course.' + language ||
    !unit.unitId.startsWith('unit.') ||
    !lesson.id.startsWith('lesson.' + unitKey + '.') ||
    lesson.minutes[0] > lesson.minutes[1]
  )
    throw new Error('Invalid course scope or lesson ownership');
  for (const word of unit.vocabulary) {
    const item = getVocabularyItem(word);
    if (word.languageId !== language || !item)
      throw new Error('Invalid vocabulary reference ' + word.wordId);
    const forms = [item.lemma, item.displayForm];
    if (item.languageId === 'sv' && item.verb?.present) forms.push(item.verb.present);
    if (!forms.includes(word.form)) throw new Error('Unknown taught form ' + word.form);
  }
  const targets = unique(
    [...unit.vocabulary.map((w) => w.wordId), ...unit.phrases.map((p) => p.id)],
    'target',
  );
  const support = new Set(unit.vocabulary.filter((w) => w.role === 'support').map((w) => w.wordId));
  const exercises = unique(
    lesson.exercises.map((e) => e.id),
    'exercise',
  );
  unique(
    lesson.steps.map((s) => s.id),
    'step',
  );
  const used: string[] = [];

  for (const s of lesson.steps) {
    if (!s.id.startsWith('step.' + unitKey + '.'))
      throw new Error('Invalid step ownership ' + s.id);
    if (!s.required && s.kind !== 'spoken_note')
      throw new Error('Unexpected optional step ' + s.id);
    if ('linked' in s && s.linked.some((id) => !targets.has(id)))
      throw new Error('Unknown teaching target ' + s.id);
    if ('encounters' in s && s.encounters.some((id) => !s.linked.includes(id) || support.has(id)))
      throw new Error('Invalid encounter ' + s.id);

    if (s.kind === 'exercise') used.push(s.exerciseId);
    if (s.kind === 'checkpoint') used.push(...s.children);
  }

  if (unique(used, 'exercise use').size !== exercises.size || used.some((id) => !exercises.has(id)))
    throw new Error('Unresolved lesson or checkpoint exercise');
  for (const e of lesson.exercises) {
    if (e.lessonId !== lesson.id || !e.id.startsWith('ex.' + unitKey + '.'))
      throw new Error('Invalid exercise ownership ' + e.id);
    if (
      e.linked.some((id) => !targets.has(id)) ||
      e.scored.some((id) => !e.linked.includes(id) || support.has(id))
    )
      throw new Error('Invalid exercise target ' + e.id);
    if (e.kind === 'multiple_choice') {
      const choices = unique(
        e.choices.map((c) => c.id),
        'choice',
      );
      if (
        e.accepted.some((id) => !choices.has(id)) ||
        Object.keys(e.feedback.specific).some((id) => !choices.has(id))
      )
        throw new Error('Invalid choice key ' + e.id);
    }
  }
}
