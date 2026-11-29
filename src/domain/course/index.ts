import finnish from '../../content/course/fi-hello.json';
import swedish from '../../content/course/sv-hello.json';
import fiHello from '../../content/course/fi-hello-unit.json';
import svHello from '../../content/course/sv-hello-unit.json';
import type { LearningLanguage } from '../languages';
import { unitSchema, exerciseSchema, type CourseUnit } from './schema';

const openings = { fi: finnish, sv: swedish };
const additions = { fi: fiHello, sv: svHello };
const cache = new Map<LearningLanguage, CourseUnit[]>();
export function unitLessons(language: LearningLanguage): CourseUnit[] {
  const prior = cache.get(language);
  if (prior) return prior;
  const first = unitSchema.parse(openings[language]),
    more = additions[language];
  const lessons = [
    first,
    ...more.lessons.map((lesson) =>
      unitSchema.parse({
        ...first,
        vocabulary: more.vocabulary,
        phrases: more.phrases,
        concepts: more.concepts,
        source: { ...first.source, contentRevision: lesson.revision },
        lesson: {
          ...lesson,
          normalization: first.lesson.normalization,
          participation: first.lesson.participation,
        },
      }),
    ),
  ];
  cache.set(language, lessons);
  return lessons;
}
export const openingUnit = (language: LearningLanguage) => unitLessons(language)[0];
export function resolveLesson(language: LearningLanguage, id: string) {
  const unit = unitLessons(language).find((u) => u.lesson.id === id);
  if (!unit) throw Error('Unknown lesson for this language.');
  return unit;
}
export const packageRevision = (language: LearningLanguage) => additions[language].packageRevision;
export function unitCompletionCopy(language: LearningLanguage): {
  heading: string;
  body: string;
  fresh?: string;
  practice?: string;
} {
  return additions[language].completion;
}
export const reviewBank = (language: LearningLanguage) =>
  additions[language].reviewBank.map((record) => exerciseSchema.parse(record));
export function introductionForms(unit: CourseUnit, step: CourseUnit['lesson']['steps'][number]) {
  if (!('encounters' in step)) return [];
  return step.encounters.flatMap((target) => {
    const word = unit.vocabulary.find((w) => w.wordId === target);
    if (word) {
      const role = step.promotions?.includes(target) ? 'production' : word.role;
      return (word.teachingForms ?? [{ form: word.form, sense: word.sense }]).map((f) => ({
        ...f,
        target,
        role,
      }));
    }
    const ref = [...unit.phrases, ...(unit.concepts ?? [])].find((p) => p.id === target);
    if (!ref || ref.role === 'support') throw Error('Unknown course introduction.');
    return [{ target, form: ref.expression, sense: ref.english, role: ref.role }];
  });
}
