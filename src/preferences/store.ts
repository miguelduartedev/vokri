import { appLocales, translationLanguages, type AppLocale, type TranslationLanguage } from '../i18n/locale';
import { directions, type DirectionChoice } from '../domain/learning/model';
import { z } from 'zod';
import { languageIds, type LearningLanguage } from '../domain/languages';

export const cardsDestinations = ['today', 'discover', 'my-words'] as const;
export type CardsDestination = (typeof cardsDestinations)[number];
export const cardsPreferenceSchema = z.strictObject({
  fi: z.enum(cardsDestinations).optional(),
  sv: z.enum(cardsDestinations).optional(),
});
export const appearances = ['system', 'light', 'dark'] as const;
export type AppearancePreference = (typeof appearances)[number];
export type FeedbackPreference = 'hapticFeedback' | 'soundEffects';
export const reminderSchema = z.strictObject({
  enabled: z.boolean(),
  hour: z.number().int().min(0).max(23),
  minute: z.number().int().min(0).max(59),
});
export type DailyReminder = z.infer<typeof reminderSchema>;
export const defaultReminder: Readonly<DailyReminder> = { enabled: false, hour: 19, minute: 0 };

export interface Preferences {
  schemaVersion: 1;
  activeLearningLanguage: LearningLanguage | null;
  appearance: AppearancePreference;
  appLocale?: AppLocale;
  translationLanguage?: TranslationLanguage;
  dailyReminder?: DailyReminder;
  hapticFeedback?: boolean;
  soundEffects?: boolean;
  cardsDestinations?: Partial<Record<LearningLanguage, CardsDestination>>;
  directions?: Partial<Record<LearningLanguage, DirectionChoice>>;
}

export const preferencesKey = 'language-learning:preferences:v1';
export interface PreferenceStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

const defaults: Preferences = {
  schemaVersion: 1,
  activeLearningLanguage: null,
  appearance: 'system',
};
const schema = z
  .object({
    schemaVersion: z.literal(1),
    activeLearningLanguage: z.enum(languageIds).nullable().catch(null),
    appearance: z.enum(appearances).catch('system'),
    appLocale: z.enum(appLocales).optional().catch(undefined),
    translationLanguage: z.enum(translationLanguages).optional().catch(undefined),
    dailyReminder: reminderSchema.optional().catch(undefined),
    hapticFeedback: z.boolean().optional().catch(undefined),
    soundEffects: z.boolean().optional().catch(undefined),
    cardsDestinations: cardsPreferenceSchema.optional().catch(undefined),
    directions: z
      .object({ fi: z.enum(directions).optional(), sv: z.enum(directions).optional() })
      .optional()
      .catch(undefined),
  })
  .passthrough();

type Snapshot =
  | { status: 'loading' | 'readError' | 'unsupportedVersion' }
  | { status: 'ready'; preferences: Preferences; needsRepair: boolean };

function decode(raw: string | null): Snapshot {
  if (raw === null) return { status: 'ready', preferences: defaults, needsRepair: false };
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { status: 'ready', preferences: defaults, needsRepair: true };
  }
  if (data && typeof data === 'object' && 'schemaVersion' in data && data.schemaVersion !== 1) {
    return { status: 'unsupportedVersion' };
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success) return { status: 'ready', preferences: defaults, needsRepair: true };
  return {
    status: 'ready',
    preferences: parsed.data,
    needsRepair:
      parsed.data.activeLearningLanguage === null &&
      !(
        data &&
        typeof data === 'object' &&
        'activeLearningLanguage' in data &&
        data.activeLearningLanguage === null
      ),
  };
}

// Publish only acknowledged writes. Each queued change starts from the latest committed record.
export class PreferenceStore {
  constructor(private readonly storage: PreferenceStorage) {}
  private snapshot: Snapshot = { status: 'loading' };
  private listeners = new Set<() => void>();
  private writes: Promise<void> = Promise.resolve();
  private read?: Promise<void>;

  getSnapshot = () => this.snapshot;
  subscribe = (callback: () => void) => {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  };
  private publish(next: Snapshot) {
    this.snapshot = next;
    this.listeners.forEach((listener) => listener());
  }

  hydrate = (): Promise<void> => {
    if (this.read) return this.read;
    if (this.snapshot.status === 'ready') return Promise.resolve();
    this.publish({ status: 'loading' });
    this.read = this.load().finally(() => {
      this.read = undefined;
    });
    return this.read;
  };

  private async load() {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Read timed out')), 8000);
      });
      const raw = await Promise.race([this.storage.getItem(preferencesKey), timeout]);
      this.publish(decode(raw));
    } catch {
      this.publish({ status: 'readError' });
    } finally {
      clearTimeout(timer);
    }
  }

  private suspended = false;
  async suspendWrites() {
    this.suspended = true;
    await this.writes;
    return () => {
      this.suspended = false;
    };
  }

  private update(patch: Partial<Preferences> | ((current: Preferences) => Partial<Preferences>)) {
    if (this.suspended) return Promise.reject(new Error('Local data is busy. Try again.'));
    const operation = this.writes.then(async () => {
      if (this.snapshot.status !== 'ready') throw new Error('Preferences are unavailable');
      const preferences = {
        ...this.snapshot.preferences,
        ...(typeof patch === 'function' ? patch(this.snapshot.preferences) : patch),
      };
      await this.storage.setItem(preferencesKey, JSON.stringify(preferences));
      this.publish({ status: 'ready', preferences, needsRepair: false });
    });
    this.writes = operation.catch(() => {});
    return operation;
  }
  setReminder = (patch: Partial<DailyReminder>) =>
    this.update((current) => ({
      dailyReminder: reminderSchema.parse({
        ...(current.dailyReminder ?? defaultReminder),
        ...patch,
      }),
    }));
  setFeedback = (key: FeedbackPreference, enabled: boolean) => this.update({ [key]: enabled });
  setDirection = (language: LearningLanguage, choice: DirectionChoice) =>
    this.update((current) => ({ directions: { ...current.directions, [language]: choice } }));
  setCardsDestination = (language: LearningLanguage, destination: CardsDestination) =>
    this.update((current) => ({
      cardsDestinations: { ...current.cardsDestinations, [language]: destination },
    }));
  setLanguage = (activeLearningLanguage: LearningLanguage) =>
    this.update({ activeLearningLanguage });
  setAppLocale = (appLocale: AppLocale) => this.update({ appLocale: z.enum(appLocales).parse(appLocale) });
  setTranslationLanguage = (translationLanguage: TranslationLanguage) =>
    this.update({ translationLanguage: z.enum(translationLanguages).parse(translationLanguage) });
  setAppearance = (appearance: AppearancePreference) => this.update({ appearance });
}
