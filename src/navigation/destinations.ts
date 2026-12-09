import type { Category } from '../domain/course/references';
import type { LearningLanguage } from '../domain/languages';

export const cardsRoutes = {
  today: '/cards/today',
  discover: '/cards/discover',
  myWords: '/cards/my-words',
  collections: '/cards/my-words/collections',
} as const;
export type StudyCaller = 'home' | 'review' | 'today' | 'origin';
export const callerRoutes = { home: '/home', review: '/review', today: cardsRoutes.today } as const;
export function studyCaller(value: unknown): StudyCaller | undefined {
  if (value === 'home' || value === 'review' || value === 'today' || value === 'origin')
    return value;
}

export function lessonPreview(
  language: LearningLanguage,
  lessonId: string,
  caller: 'home' | 'course',
) {
  return {
    pathname: '/lesson/[language]/[lessonId]',
    params: { language, lessonId, caller },
  } as const;
}
export function courseWordsRoute(
  language: LearningLanguage,
  unit: string,
  from: 'course' | 'discover',
) {
  return { pathname: '/cards/discover/course', params: { language, unit, from } } as const;
}
export function categoryRoute(language: LearningLanguage, category: Category) {
  return { pathname: '/library/category', params: { language, category } } as const;
}
export function referenceRoute(
  language: LearningLanguage,
  category: Category,
  id: string,
  from: 'category' | 'search' = 'category',
) {
  return { pathname: '/reference', params: { language, category, id, from } } as const;
}
export function grammarReferenceRoute(language: LearningLanguage, id: string, lessonId: string, attemptId: string, caller: 'home' | 'course') {
  return { pathname: '/reference', params: { language, category: 'grammar', id, from: 'lesson', lessonId, attemptId, caller } } as const;
}
export function grammarPracticeRoute(language: LearningLanguage, id: number) {
  return { pathname: '/grammar-practice', params: { language, id: String(id) } } as const;
}
export type GrammarReviewOrigin = { sessionId: number; position: number };
export function grammarReviewReferenceRoute(language: LearningLanguage, id: string, origin: GrammarReviewOrigin) {
  return { pathname: '/reference', params: { language, category: 'grammar', id, from: 'grammar-review',
    reviewSessionId: String(origin.sessionId), reviewPosition: String(origin.position) } } as const;
}
export type GrammarOrigin = { lessonId: string; attemptId: string; caller: 'home' | 'course' };
export function grammarBrowseRoute(language: LearningLanguage, id: string, kind: 'concept' | 'comparison',
  origin: GrammarOrigin | undefined, fromSearch: boolean, trail: readonly string[], reviewOrigin?: GrammarReviewOrigin) {
  const parent = reviewOrigin ? grammarReviewReferenceRoute(language, id, reviewOrigin) : origin ? grammarReferenceRoute(language, id, origin.lessonId, origin.attemptId, origin.caller)
    : referenceRoute(language, 'grammar', id, fromSearch ? 'search' : 'category');
  return { ...parent, params: { ...parent.params, kind, trail: trail.join(',') } } as const;
}
export type HistoryScope = LearningLanguage | 'both';
export function historyDetailRoute(
  scope: HistoryScope,
  start: string,
  end: string,
  level: 'day' | 'days' | 'months' | 'weeks',
) {
  return { pathname: '/learning-time-detail', params: { scope, start, end, level } } as const;
}
