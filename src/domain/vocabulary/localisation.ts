import type { LearningLanguage } from '../languages';
import type { AppLocale } from '../../i18n/locale';
import type { VocabularyItem } from './schema';

type Counterpart = readonly [meaning: string, example?: string];
type Notes = Readonly<Partial<Record<'sv' | 'fi', string>>>;

// Literal requires let Metro bundle the resources and defer loading until needed.
const load = {
  sv: () => require('../../content/vocabulary/localised/sv-fi.json') as Readonly<Record<string, Counterpart>>,
  fi: () => require('../../content/vocabulary/localised/fi-sv.json') as Readonly<Record<string, Counterpart>>,
};
const loadNotes = () => require('../../content/vocabulary/localised/notes.json') as Readonly<Record<string, Notes>>;

export const counterpartLanguage = { sv: 'fi', fi: 'sv' } as const;

export function getCounterpart(language: LearningLanguage, wordId: string, locale: AppLocale) {
  return locale === counterpartLanguage[language] ? load[language]()[wordId] : undefined;
}

export function translatedNote(item: VocabularyItem, locale: AppLocale) {
  return locale === 'en' ? item.notes : loadNotes()[item.wordId]?.[locale] ?? item.notes;
}

export function vocabularyPresentation(item: VocabularyItem, counterpart: AppLocale, appLocale: AppLocale) {
  const local = getCounterpart(item.languageId, item.wordId, counterpart);
  return {
    meaning: local?.[0] ?? item.english,
    meaningLocale: local ? counterpart : 'en' as const,
    example: local?.[1] ?? item.example?.english,
    exampleLocale: local?.[1] ? counterpart : 'en' as const,
    notes: translatedNote(item, appLocale),
  };
}
