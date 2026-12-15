import { z } from 'zod';
import { v2 } from '../../content/review/grammar-v2';
import { hints } from '../../content/grammar/fi-exercises';
import { tr } from '../../content/grammar/authoring';
import type { GrammarFeedbackContent } from '../course/grammar-feedback';
import { grammarAssistance, grammarEnrichment } from '../course/grammar-enrichment';
import v1 from '../../content/review/grammar-v1.json';
import { courseLessons } from '../course';
import { grammarComparison } from '../course/grammar-library';
import { evaluate, grammarHelpSource, normalizeResponse, outcomeSchema, type Lesson } from '../course/interaction';
import { exerciseSchema } from '../course/schema';
import type { LearningLanguage } from '../languages';

const normalizationSchema = z.strictObject({
  profile: z.string().min(1), unicode: z.literal('NFC'), caseSensitive: z.literal(false),
  trimAndCollapseWhitespace: z.literal(true), punctuationAsBoundary: z.array(z.string()),
  ignoreTerminalPunctuation: z.boolean(), preserveLetters: z.literal(true),
});
const version = z.union([z.literal(1), z.literal(2)]);
const admissionSchema = z.strictObject({
  version, language: z.enum(['fi', 'sv']), revision: z.int().positive(),
  normalization: normalizationSchema, exercise: exerciseSchema, negative: z.literal(true).optional(),
});
export type GrammarAdmission = z.infer<typeof admissionSchema>;
export const grammarAdmissions = z.array(admissionSchema).parse([...v1, ...v2]);
export const grammarTargets = (admission: GrammarAdmission) =>
  (admission.version === 2 ? admission.exercise.linked : admission.exercise.scored).filter(id => id.startsWith('grammar.'));

export function practiceHelp(a: GrammarAdmission): ReturnType<typeof grammarAssistance> {
  if (a.exercise.kind === 'multiple_choice') return [];
  if (a.version === 1) return grammarAssistance(a.language, a.exercise.id);
  const [conceptId] = grammarTargets(a);
  const topicHints: Partial<Record<string, ReturnType<typeof tr>>> = hints;
  const explanation = topicHints[conceptId.slice('grammar.'.length)] ??
    tr('Identify the role of the missing word. Choose the stem before adding the ending.',
      'Tunnista puuttuvan sanan tehtävä. Valitse vartalo ennen päätteen lisäämistä.',
      'Bestäm vilken uppgift ordet har. Välj stammen innan du lägger till ändelsen.');
  return [{ conceptId, explanation, blocks: undefined }];
}
// A reveal should show the completed frame even when the learner never
// supplied an answer. Only a documented contrast warrants a correction.
export function formFeedback(a: GrammarAdmission, receipt: GrammarTurn['receipts'][number]): GrammarFeedbackContent | undefined {
  const { exercise, language } = a;
  const { raw, outcome } = receipt;
  if (a.version !== 2 || !exercise.stimulus) return;
  const [conceptId] = grammarTargets(a);
  const pattern = grammarEnrichment(language, conceptId);
  if (!pattern) return;
  const base = { language, conceptId, exerciseId: exercise.id, model: outcome.model,
    title: pattern.title, explanation: pattern.terminology };
  const full = exercise.stimulus.replace('___', outcome.model).replace(/ \(.*\)$/u, '');
  const sentence = full.charAt(0).toLocaleUpperCase('fi') + full.slice(1);
  if (raw === null && outcome.classification === 'not_sure') return {
    ...base, kind: 'worked', explanation: pattern.title,
    steps: [
      { title: tr('Complete the frame', 'Täydennä ilmaus', 'Fyll i uttrycket'), blocks: [{ kind: 'model', text: sentence }] },
      { title: pattern.terminology, blocks: pattern.referenceBlocks },
    ],
  };
  if (outcome.classification === 'conflict' && raw !== null) {
    const key = (s: string) => exercise.kind === 'multiple_choice' ? s : normalizeResponse(s, a.normalization);
    const mistakeKey = Object.keys(exercise.feedback.specific).find(k =>
      key(k) === key(raw) && exercise.feedback.specific[k] === outcome.feedback);
    if (mistakeKey) return { ...base, kind: 'correction', mistakeKey, blocks: pattern.referenceBlocks };
  }
  if (outcome.classification === 'accepted')
    return { ...base, kind: 'reinforcement', blocks: pattern.referenceBlocks };
}

export const grammarScopeSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('general') }),
  z.strictObject({ kind: z.literal('concept'), id: z.string().min(1).max(200) }),
  z.strictObject({ kind: z.literal('comparison'), id: z.string().min(1).max(200) }),
]);
export type GrammarScope = z.infer<typeof grammarScopeSchema>;
export function scopeTargets(language: LearningLanguage, scope: GrammarScope): string[] | undefined {
  if (scope.kind === 'general') return undefined;
  if (scope.kind === 'concept') return [scope.id];
  return grammarComparison(language, scope.id)?.conceptIds ?? [];
}
export function matchesScope(admission: GrammarAdmission, scope: GrammarScope) {
  const targets = scopeTargets(admission.language, scope);
  return targets === undefined || grammarTargets(admission).some((id) => targets.includes(id));
}
export function currentSource(a: GrammarAdmission) {
  const unit = courseLessons(a.language).find(u => u.lesson.id === a.exercise.lessonId);
  if (!unit || unit.source.contentRevision !== a.revision ||
      JSON.stringify(unit.lesson.normalization) !== JSON.stringify(a.normalization)) return;
  // v2 owns its own immutable form prompt. v1 mirrors a canonical lesson turn.
  if (a.version === 2 || JSON.stringify(unit.lesson.exercises.find(e => e.id === a.exercise.id)) === JSON.stringify(a.exercise))
    return unit;
}
export function currentGrammarAdmissions(language: LearningLanguage, scope: GrammarScope) {
  return grammarAdmissions.filter(a => a.language === language && matchesScope(a, scope) &&
    grammarTargets(a).length && currentSource(a));
}
export function frozenGrammarAdmission(language: LearningLanguage, id: string, version: number) {
  const value = grammarAdmissions.find((a) => a.language === language && a.exercise.id === id && a.version === version);
  if (!value) throw Error('Unknown grammar practice admission');
  return value;
}
export function validGrammarResponse(admission: GrammarAdmission, raw: string | null) {
  return raw === null || (raw.trim().length > 0 && raw.length <= 2000 &&
    (admission.exercise.kind !== 'multiple_choice' || admission.exercise.choices.some((c) => c.id === raw)));
}
export function gradeGrammar(admission: GrammarAdmission, raw: string | null, supported: boolean) {
  if (!validGrammarResponse(admission, raw)) throw Error('Invalid grammar practice response');
  return outcomeSchema.parse(evaluate({ id: admission.exercise.lessonId, normalization: admission.normalization } as Pick<Lesson, 'id' | 'normalization'>,
    admission.exercise, admission.revision, admission.exercise.id, raw, supported));
}
const receiptSchema = z.strictObject({
  raw: z.string().max(2000).nullable(), time: z.int().nonnegative(),
  help: grammarHelpSource.nullable(), outcome: outcomeSchema,
});
export const grammarTurnSchema = z.strictObject({
  exerciseId: z.string().min(1).max(200), version,
  sourceAttempt: z.string().min(1).max(200), draft: z.string().max(2000),
  help: grammarHelpSource.nullable(), receipts: z.array(receiptSchema).max(2), pending: z.boolean(),
});
export type GrammarTurn = z.infer<typeof grammarTurnSchema>;
export const grammarTurnsSchema = z.array(grammarTurnSchema).min(1).max(8);
