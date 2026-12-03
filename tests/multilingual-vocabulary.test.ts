import { blankDraft } from '@/domain/learning/personal';
import { getVocabulary, getVocabularyItem, searchVocabulary } from '@/domain/vocabulary/registry';
import { freezeFlashcard } from '@/domain/learning/flashcard-content';
import { contextualDisplayCue, currentContextualPrompt } from '@/domain/learning/contextual-review';
import { compatiblePair } from '@/domain/learning/word-match';
import { vocabularyPresentation } from '@/domain/vocabulary/localisation';
import { migrateLearning } from '@/learning/database';
import { LearningStore } from '@/learning/store';
import { inspectDatabase, schemaObjects } from '@/backup/validation';
import { testDatabase } from './learning-db';
import { cardsTables, inventory } from './course-fixture';

const fi = 'vocab.ikkuna';
const window = (languageId: 'sv' | 'fi') => getVocabulary(languageId)
  .find((item) => item.lemma === (languageId === 'sv' ? 'fönster' : 'ikkuna'))!;

it.each(['sv', 'fi'] as const)('has exactly 2,000 %s identities with resolved meanings, examples and notes', (language) => {
  const other = language === 'sv' ? 'fi' : 'sv';
  const words = getVocabulary(language);
  expect(new Set(words.map(({ wordId }) => wordId)).size).toBe(2000);
  for (const word of words) {
    const translated = vocabularyPresentation(word, other, language);
    expect(translated.meaningLocale).toBe(other);
    expect(translated.meaning.trim()).toBeTruthy();
    if (word.example) {
      expect(translated.exampleLocale).toBe(other);
      expect(translated.example?.trim()).toBeTruthy();
    }
    if (word.notes) {
      expect(vocabularyPresentation(word, other, 'fi').notes).toBeTruthy();
      expect(vocabularyPresentation(word, other, 'sv').notes).toBeTruthy();
    }
    expect(vocabularyPresentation(word, language, 'en').meaning).toBe(word.english);
  }
});

it('searches original forms, English and both counterpart directions without erasing diacritics', () => {
  expect(window('fi').wordId).toBe(fi);
  expect(searchVocabulary('sv', 'IKKUNA').map(({ wordId }) => wordId)).toContain(window('sv').wordId);
  expect(searchVocabulary('fi', 'FÖNSTER').map(({ wordId }) => wordId)).toContain(fi);
  expect(searchVocabulary('fi', 'fo\u0308nster').map(({ wordId }) => wordId)).toContain(fi);
  expect(searchVocabulary('fi', 'fonster').map(({ wordId }) => wordId)).not.toContain(fi);
  expect(searchVocabulary('fi', 'window').map(({ wordId }) => wordId)).toContain(fi);
});

it.each([
  ['sv', 'fi', 'ikkuna'], ['fi', 'sv', 'ett fönster'],
] as const)('freezes new %s Cards cues in %s, including mixed-direction revisits', (language, locale, meaning) => {
  const db = testDatabase();
  migrateLearning(db);
  const store = new LearningStore(db, () => true);
  try {
    const item = window(language);
    const companion = getVocabulary(language).find(({ wordId }) => wordId !== item.wordId)!;
    store.enrol(language, [item.wordId, companion.wordId]);
    store.start(language, { kind: 'deck', id: 'test' }, 'mixed', [item.wordId, companion.wordId], undefined, locale);
    const { id } = store.current(language)!;
    const [first, second] = store.cards(id);
    expect([first.direction, second.direction]).toEqual(['recognition', 'production']);
    expect(store.flashcardSnapshot(id, first)).toMatchObject({ target: item.displayForm, meaning, locale });
    expect(store.flashcardSnapshot(id, second)).toMatchObject({ locale });
    const dates = inventory(db, ['review_state', 'ratings']);
    const reopened = new LearningStore(db, () => true);
    reopened.start(language, { kind: 'today' }, 'production', undefined, undefined, 'en');
    expect(reopened.current(language)?.id).toBe(id);
    expect(reopened.flashcardSnapshot(id, first)?.locale).toBe(locale);
    expect(inventory(db, ['review_state', 'ratings'])).toEqual(dates);
    store.present(language, id, first);
    store.reveal(language, id, first);
    store.rate(language, id, first, 'Again');
    const revisit = store.cards(id).find(({ pass }) => pass === 'revisit')!;
    expect(store.flashcardSnapshot(id, revisit)).toEqual(store.flashcardSnapshot(id, first));
    expect(() => inspectDatabase(db, schemaObjects(db))).not.toThrow();
  } finally { db.closeSync(); }
});

it('upgrades a real version-8 English session in place without rewriting ratings or personal text', () => {
  const db = testDatabase();
  migrateLearning(db, 8);
  const old = new LearningStore(db, () => true);
  try {
    old.enrol('fi', [fi]);
    old.start('fi', { kind: 'word', id: fi }, 'production', [fi]);
    const id = old.current('fi')!.id;
    const [card] = old.cards(id);
    old.present('fi', id, card);
    const saved = inventory(db, cardsTables);
    migrateLearning(db);
    const reopened = new LearningStore(db, () => true);
    expect(reopened.current('fi')?.id).toBe(id);
    expect(reopened.flashcardSnapshot(id, card)).toBeUndefined();
    expect(inventory(db, cardsTables)).toEqual(saved);
    expect(db.getAllSync('SELECT * FROM flashcard_snapshots')).toEqual([]);
  } finally { db.closeSync(); }
});

it('adds control for near-identical displayed glosses while preserving historical v1 matching rules', () => {
  const one = { wordId: 'one', english: 'thing', target: 'esine', translation: { locale: 'sv' as const, text: 'en sak' } };
  const two = { wordId: 'two', english: 'matter', target: 'asia', translation: { locale: 'sv' as const, text: 'sak eller ärende' } };
  expect(compatiblePair(one, two, 1)).toBe(true);
  expect(compatiblePair(one, two, 2)).toBe(false);
});

it('adds only an independently frozen vocabulary cue to eligible contextual Review', () => {
  const water = currentContextualPrompt('fi', 'vocab.vesi', 'production')!;
  const item = getVocabularyItem({ languageId: 'fi', wordId: water.wordId })!;
  expect(contextualDisplayCue(water)).toBeUndefined();
  expect(contextualDisplayCue(water, freezeFlashcard(item, 'sv'))).toEqual({ text: 'vatten', locale: 'sv' });
  expect(contextualDisplayCue(water, freezeFlashcard(item, 'en'))).toBeUndefined();
  const here = currentContextualPrompt('sv', 'sv-har-29eb189e', 'production')!;
  expect(contextualDisplayCue(here, { ...freezeFlashcard(item, 'sv'), target: here.form, locale: 'fi' })).toBeUndefined();
  expect(water.exercise.accepted).toEqual(['vesi']);
});

it('creates translated collection pairs alongside original personal text without making study records', () => {
  const db = testDatabase();
  migrateLearning(db);
  const store = new LearningStore(db, () => true);
  try {
    const language = 'sv';
    const collection = store.saveCollection(language, 'My collection', '');
    const ids = ['fönster', 'bok', 'rum', 'tack'].map((lemma) => getVocabulary(language)
      .find((item) => item.lemma === lemma)!.wordId);
    store.changeMemberships(language, ids.map((wordId) => ({ collectionId: collection, wordId, selected: true })));
    const personal = store.newPersonalId();
    store.saveEntry(language, personal, { ...blankDraft, displayForm: 'skärgårdsbåten', english: 'minun veneeni' },
      { collections: [collection] });
    const config = { source: 'collection', collectionId: collection, size: 10 } as const;
    const before = inventory(db, cardsTables);
    const started = store.wordMatch.start(language, config, undefined, () => 0.1, 'fi')!;
    expect(started.deck.pairs.find(({ wordId }) => wordId === ids[0])?.translation)
      .toEqual({ locale: 'fi', text: 'ikkuna' });
    expect(started.deck.pairs.find(({ wordId }) => wordId === personal))
      .toMatchObject({ english: 'minun veneeni', target: 'skärgårdsbåten', personalRevision: 1 });
    expect(started.deck.pairs.find(({ wordId }) => wordId === personal)?.translation).toBeUndefined();
    expect(store.wordMatch.pool(language, config, 'en').every(({ translation }) => !translation)).toBe(true);
    expect(store.wordMatch.current(language)?.deck).toEqual(started.deck);
    expect(inventory(db, cardsTables)).toEqual(before);
  } finally { db.closeSync(); }
});
