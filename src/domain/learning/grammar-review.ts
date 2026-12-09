import { z } from 'zod';
import v1 from '../../content/review/grammar-v1.json';
import { courseLessons } from '../course';
import { grammarComparison } from '../course/grammar-library';
import { evaluate, grammarHelpSource, outcomeSchema, type Lesson } from '../course/interaction';
import { exerciseSchema } from '../course/schema';
import type { LearningLanguage } from '../languages';

const normalizationSchema = z.strictObject({
  profile: z.string().min(1), unicode: z.literal('NFC'), caseSensitive: z.literal(false),
  trimAndCollapseWhitespace: z.literal(true), punctuationAsBoundary: z.array(z.string()),
  ignoreTerminalPunctuation: z.boolean(), preserveLetters: z.literal(true),
});
const admissionSchema = z.strictObject({
  version: z.literal(1), language: z.enum(['fi', 'sv']), revision: z.int().positive(),
  normalization: normalizationSchema, exercise: exerciseSchema,
});
export type GrammarAdmission = z.infer<typeof admissionSchema>;
export const grammarAdmissions = z.array(admissionSchema).parse(v1);
export const grammarTargets = (admission: GrammarAdmission) =>
  admission.exercise.scored.filter((id) => id.startsWith('grammar.'));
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
export function currentGrammarAdmissions(language: LearningLanguage, scope: GrammarScope) {
  const units = courseLessons(language);
  return grammarAdmissions.filter((a) => {
    if (a.language !== language || !matchesScope(a, scope) || !grammarTargets(a).length) return false;
    const unit = units.find((u) => u.lesson.id === a.exercise.lessonId);
    const ex = unit?.lesson.exercises.find((e) => e.id === a.exercise.id);
    // Explicit admissions are immutable. Never silently reinterpret a shipped review contract.
    return !!unit && !!ex && unit.source.contentRevision === a.revision &&
      JSON.stringify(unit.lesson.normalization) === JSON.stringify(a.normalization) &&
      JSON.stringify(ex) === JSON.stringify(a.exercise);
  });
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
  exerciseId: z.string().min(1).max(200), version: z.literal(1),
  sourceAttempt: z.string().min(1).max(200), draft: z.string().max(2000),
  help: grammarHelpSource.nullable(), receipts: z.array(receiptSchema).max(2), pending: z.boolean(),
});
export type GrammarTurn = z.infer<typeof grammarTurnSchema>;
export const grammarTurnsSchema = z.array(grammarTurnSchema).min(1).max(8);
