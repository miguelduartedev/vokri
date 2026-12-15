import { appLocales, translationLanguages } from '../i18n/locale';
import { z } from 'zod';
import { languageIds } from '../domain/languages';
import { directions } from '../domain/learning/model';
import { appearances, cardsPreferenceSchema, reminderSchema } from '../preferences/store';

export const maxBackupBytes = 128 * 1024 * 1024;
export const signature = 'VOKRI-CARDS-BACKUP\n';
export const maxHeader = 8192;
export const hash = z.string().regex(/^[a-f0-9]{64}$/);
const legacyPreferences = z.strictObject({
  schemaVersion: z.literal(1),
  activeLearningLanguage: z.enum(languageIds).nullable(),
  appearance: z.enum(appearances),
  hapticFeedback: z.boolean().optional(),
  dailyReminder: reminderSchema.optional(),
  soundEffects: z.boolean().optional(),
  directions: z
    .strictObject({ fi: z.enum(directions).optional(), sv: z.enum(directions).optional() })
    .optional(),
});
const coursePreferences = legacyPreferences.extend({
  cardsDestinations: cardsPreferenceSchema.optional(),
});
export const strictPreferences = coursePreferences.extend({
  appLocale: z.enum(appLocales).optional(),
  translationLanguage: z.enum(translationLanguages).optional(),
});
const legacyHeader = z.strictObject({
  format: z.literal('vokri-cards-backup'),
  version: z.literal(1),
  createdAt: z.iso.datetime(),
  databaseVersion: z.literal(4),
  preferenceVersion: z.literal(1),
  preferences: legacyPreferences.nullable(),
  catalogue: z.strictObject({ fi: hash, sv: hash }),
  databaseBytes: z.number().int().positive().max(maxBackupBytes),
  databaseSha256: hash,
});
const courseHeader = legacyHeader.extend({
  version: z.literal(2),
  databaseVersion: z.literal(5),
  preferences: coursePreferences.nullable(),
  courseRevisions: z.strictObject({ fi: z.int().positive(), sv: z.int().positive() }),
});
export const headerSchema = z.discriminatedUnion('version', [
  legacyHeader,
  courseHeader,
  courseHeader.extend({ version: z.literal(3), databaseVersion: z.literal(6) }),
  courseHeader.extend({ version: z.literal(4), databaseVersion: z.literal(7) }),
  courseHeader.extend({ version: z.literal(5), databaseVersion: z.union([z.literal(8), z.literal(9), z.literal(10)]), preferences: strictPreferences.nullable() }),
]);
export type BackupHeader = z.infer<typeof headerSchema>;
export class BackupError extends Error {}
export function requireSpace(available: number, required: number) {
  if (available < required + 4 * 1024 * 1024)
    throw new BackupError('Free up device storage and try again.');
}
