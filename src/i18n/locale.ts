import type { LearningLanguage } from '../domain/languages';

export const appLocales = ['en', 'sv', 'fi'] as const;
export type AppLocale = (typeof appLocales)[number];
export const translationLanguages = ['automatic', ...appLocales] as const;
export type TranslationLanguage = (typeof translationLanguages)[number];
export const localeNames = { en: 'English', sv: 'Svenska', fi: 'Suomi' } as const;

export function counterpart(
  appLocale: AppLocale,
  preference: TranslationLanguage,
  learningLanguage: LearningLanguage | null,
): AppLocale {
  const preferred = preference === 'automatic' ? appLocale : preference;
  return preferred === learningLanguage ? 'en' : preferred;
}
