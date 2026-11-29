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
