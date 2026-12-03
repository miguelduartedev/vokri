import { z } from 'zod';
import { appLocales, type AppLocale } from '../../i18n/locale';
import type { VocabularyItem } from '../vocabulary/schema';
import { vocabularyPresentation } from '../vocabulary/localisation';

const text = z.string().min(1).max(2000).refine((value) => !!value.trim());
const locale = z.enum(appLocales);
export const flashcardSnapshotSchema = z.strictObject({
  version: z.literal(1),
  target: text,
  meaning: text,
  locale,
  contextual: z.strictObject({ exerciseId: text, locale: z.enum(['fi', 'sv']), text }).optional(),
  example: z.strictObject({ target: text, meaning: text, locale }).optional(),
});
export type FlashcardSnapshot = z.infer<typeof flashcardSnapshotSchema>;

export function freezeFlashcard(item: VocabularyItem, counterpart: AppLocale): FlashcardSnapshot {
  const content = vocabularyPresentation(item, counterpart, 'en');
  return {
    version: 1,
    target: item.displayForm,
    meaning: content.meaning,
    locale: content.meaningLocale,
    ...(item.example && content.example && {
      example: { target: item.example.learning, meaning: content.example, locale: content.exampleLocale },
    }),
  };
}
