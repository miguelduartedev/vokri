import { courseLessons, resolveLesson } from '@/domain/course';
import { exerciseAt } from '@/domain/course/interaction';
import { getVocabulary, getVocabularyItem } from '@/domain/vocabulary/registry';
import { counterpart, appLocales, translationLanguages } from '@/i18n/locale';
import { courseOverlays, coursePresentation, vocabularyOverlays, vocabularyPresentation } from '@/i18n/education';
import { messages, translator, type Message } from '@/i18n/messages';
import { headerSchema } from '@/backup/format';
import { topicLabel } from '@/i18n/taxonomy';

const languages = ['sv', 'fi'] as const;

it.each([
  ['en', 'sv', 'en'], ['en', 'fi', 'en'],
  ['sv', 'sv', 'en'], ['sv', 'fi', 'sv'],
  ['fi', 'sv', 'fi'], ['fi', 'fi', 'en'],
] as const)('resolves %s interface and %s learning independently', (locale, learning, expected) => {
  expect(counterpart(locale, 'automatic', learning)).toBe(expected);
  for (const explicit of appLocales) {
    expect(counterpart(locale, explicit, learning)).toBe(explicit === learning ? 'en' : explicit);
  }
  expect(translationLanguages).toEqual(['automatic', ...appLocales]);
});

it('bundles three non-empty messages and keeps grammatical number and interpolation in parity', () => {
  const params = (message: string) => [...new Set(
    Array.from(message.matchAll(/\{(\w+)\}/g), ([, name]) => name),
  )].sort();
  for (const [key, tuple] of Object.entries(messages)) {
    const [english] = tuple;
    expect(tuple).toHaveLength(3);
    for (const message of tuple as readonly Message[]) {
      if (typeof english === 'string') {
        expect([key, typeof message]).toEqual([key, 'string']);
        if (typeof message !== 'string') continue;
        expect([key, message.trim().length > 0, params(message)]).toEqual([key, true, params(english)]);
      } else {
        expect([key, typeof message]).toEqual([key, 'object']);
        if (typeof message === 'string') continue;
        for (const form of ['one', 'other'] as const) {
          expect([key, form, message[form].trim().length > 0, params(message[form])])
            .toEqual([key, form, true, params(english[form])]);
          expect(params(message[form])).toContain('count');
        }
      }
    }
  }
});

it('uses native number and date formatting with an offline cardinal rule', () => {
  expect(translator('en').t('count.words', { count: 0 })).toBe('0 words');
  expect(translator('en').t('count.words', { count: 1 })).toBe('1 word');
  expect(translator('sv').t('count.words', { count: 2 })).toBe('2 ord');
  expect(translator('fi').t('count.words', { count: 2 })).toBe('2 sanaa');
  expect(translator('fi').number(1.5)).toBe('1,5');
  expect(translator('sv').number(0.5, { style: 'percent' })).toMatch(/^50\s%$/);
  expect(translator('fi').date(Date.UTC(2026, 11, 3), {
    timeZone: 'UTC', month: 'long', day: 'numeric',
  })).toContain('joulukuuta');
});

it('binds only canonical lesson, step, exercise and vocabulary IDs', () => {
  expect(courseLessons('sv')).toHaveLength(112);
  expect(courseLessons('fi')).toHaveLength(46);
  expect(Object.keys(courseOverlays)).toHaveLength(2);
  for (const language of languages) {
    const catalogue = getVocabulary(language);
    expect(catalogue).toHaveLength(2000);
    for (const topic of new Set(catalogue.map((word) => word.topic))) {
      expect(topicLabel(topic, translator('en').t)).toBe(topic);
      expect(topicLabel(topic, translator('fi').t)).not.toBe(topic);
    }
    const units = courseLessons(language).filter(({ lesson }) => courseOverlays[lesson.id]);
    expect(units).toHaveLength(1);
    const [unit] = units;
    const overlay = courseOverlays[unit.lesson.id];
    const exerciseIds = new Set(unit.lesson.steps.flatMap((step) => {
      if (step.kind === 'checkpoint') {
        return step.children.map((_, child) => exerciseAt(unit.lesson, step.id, child)?.id);
      }
      return [exerciseAt(unit.lesson, step.id, 0)?.id];
    }).filter(Boolean));
    expect(new Set(Object.keys(overlay.exercises))).toEqual(exerciseIds);
    for (const [id, blocks] of Object.entries(overlay.blocks)) {
      expect(unit.lesson.steps.some((step) => step.id === id && 'blocks' in step)).toBe(true);
      expect(new Set(blocks.map((block) => block.id)).size).toBe(blocks.length);
    }
    const before = JSON.stringify(unit);
    for (const locale of appLocales) {
      const copy = coursePresentation(unit, locale);
      expect(copy.title).toBe(locale === 'en' ? unit.lesson.title : overlay.title[locale]);
      for (const [id, exercise] of Object.entries(overlay.exercises)) {
        const presentation = copy.exercise(id);
        if (locale === 'en') expect(presentation).toBeUndefined();
        else {
          expect(presentation?.instruction).toBe(exercise.instruction[locale]);
          expect(presentation?.cue).toBe(exercise.cue);
          expect(presentation?.cueLanguage).toBe(exercise.cue ? 'en' : undefined);
        }
      }
    }
    expect(JSON.stringify(unit)).toBe(before);
  }
  for (const [wordId, translations] of Object.entries(vocabularyOverlays)) {
    const [word] = languages.map((languageId) => getVocabularyItem({ languageId, wordId })).filter(Boolean);
    expect(word).toBeDefined();
    for (const [locale, translation] of Object.entries(translations)) {
      expect(locale).not.toBe(word!.languageId);
      expect(translation.meaning.trim()).not.toBe('');
    }
  }
});

it('labels exact-language pilot meanings and honest English fallback for the remaining catalogue', () => {
  const book = getVocabularyItem({ languageId: 'sv', wordId: 'sv-bok-9992bfa7' })!;
  const pronoun = getVocabularyItem({ languageId: 'fi', wordId: 'vocab.mina' })!;
  expect(vocabularyPresentation(book, counterpart('fi', 'automatic', 'sv'), 'fi'))
    .toMatchObject({ meaning: 'kirja', meaningLocale: 'fi', exampleLocale: 'en' });
  expect(vocabularyPresentation(book, counterpart('sv', 'automatic', 'sv'), 'sv').meaning)
    .toBe(book.english);
  expect(vocabularyPresentation(pronoun, counterpart('en', 'sv', 'fi'), 'en'))
    .toMatchObject({ meaning: 'jag', meaningLocale: 'sv' });
  const unrelated = getVocabulary('fi').find(({ wordId }) => !vocabularyOverlays[wordId])!;
  expect(vocabularyPresentation(unrelated, 'sv', 'sv')).toMatchObject({
    meaning: unrelated.english, meaningLocale: 'en',
  });
  const english = resolveLesson('fi', 'lesson.hello.i-am-you-are');
  expect(coursePresentation(english, 'sv').exercise('ex.hello.i-am-you-are.introduce-aino')?.cue)
    .toBe('I am Aino');
});

it('accepts both historical v5 preferences and opt-in locales in the same backup envelope', () => {
  const preferences = { schemaVersion: 1, activeLearningLanguage: 'sv', appearance: 'dark' };
  const header = {
    format: 'vokri-cards-backup', version: 5, databaseVersion: 8, preferenceVersion: 1,
    createdAt: '2026-12-03T08:00:00Z', databaseBytes: 123, databaseSha256: 'a'.repeat(64),
    catalogue: { sv: 'b'.repeat(64), fi: 'c'.repeat(64) }, courseRevisions: { sv: 1, fi: 1 },
  };
  expect(headerSchema.parse({ ...header, preferences }).preferences).toEqual(preferences);
  const localised = { ...preferences, appLocale: 'fi', translationLanguage: 'sv' };
  expect(headerSchema.parse({ ...header, preferences: localised }).preferences).toEqual(localised);
  expect(headerSchema.safeParse({ ...header, preferences: { ...localised, appLocale: 'de' } }).success)
    .toBe(false);
});

it('does not change grading keys when a pilot uses a different presentation language', () => {
  const unit = resolveLesson('fi', 'lesson.hello.i-am-you-are');
  const step = unit.lesson.steps.find(({ id }) => id === 'step.hello.i-am-you-are.introduce-aino')!;
  const exercise = exerciseAt(unit.lesson, step.id, 0)!;
  const accepted = 'accepted' in exercise ? exercise.accepted : [];
  expect(accepted).toContain('olen aino');
  expect(coursePresentation(unit, 'fi').exercise(exercise.id)).toMatchObject({
    cue: 'I am Aino', cueLanguage: 'en',
  });
  expect(exerciseAt(unit.lesson, step.id, 0)).toBe(exercise);
});
