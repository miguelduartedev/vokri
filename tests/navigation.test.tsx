import { translator } from '@/i18n/messages';
import { walkLesson } from './course-fixture';
import { bilingualInventory } from './backup-inventory';
import { openingUnit, unitLessons, courseLessons } from '@/domain/course';
import { exerciseAt } from '@/domain/course/interaction';
import { grammarEnrichment } from '@/domain/course/grammar-enrichment';
import { referenceIndex } from '@/domain/course/references';
import { authoredReference } from '@/i18n/authored-course';
import { testDatabase } from './learning-db';
import path from 'node:path';
import { AppState } from 'react-native';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { preferencesKey } from '@/preferences/store';
import { openLearningStore } from '@/learning/native';
import { api as notificationApi, deliver, pending, retain, tapResponse } from './reminder-native';
import { palettes } from '@/ui/theme';

jest.mock('expo-notifications', () => require('./reminder-native').api);
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
let mockDatabase: ReturnType<typeof testDatabase>;
jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: async () => {
    mockDatabase = require('./learning-db').testDatabase();
    return mockDatabase;
  },
}));
jest.mock('@/cards/portability-files', () => ({
  ...jest.requireActual('@/cards/portability-files'),
  pickVocabulary: jest.fn(),
}));
jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));

const mockPlayCue = jest.fn();
jest.mock('@/feedback/sounds', () => ({
  prepareStudySounds: () => ({ play: mockPlayCue, release: jest.fn() }),
}));
jest.mock('expo-haptics', () => ({
  ...jest.requireActual('expo-haptics'),
  impactAsync: jest.fn(async () => {}),
  selectionAsync: jest.fn(async () => {}),
  notificationAsync: jest.fn(async () => {}),
}));

const routes = path.resolve(__dirname, '../app');
afterAll(() => mockDatabase?.closeSync());
beforeEach(async () => {
  AppState.currentState = 'active';
  mockDatabase?.execSync(
    'DELETE FROM grammar_sessions; DELETE FROM course_completions; DELETE FROM course_encounters; DELETE FROM course_submissions; DELETE FROM lesson_attempts; DELETE FROM course_progress; DELETE FROM ratings; DELETE FROM session_cards; DELETE FROM sessions; DELETE FROM enrolments; DELETE FROM personal_entries; DELETE FROM collections;',
  );
  await AsyncStorage.removeItem(preferencesKey);
});

it('shows no destination while hydrating, then restores Swedish directly', async () => {
  let resolve!: (value: string) => void;
  jest.mocked(AsyncStorage.getItem).mockImplementationOnce(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  await renderRouter(routes);
  expect(screen.queryByText('Continue with Finnish')).toBeNull();
  expect(screen.queryByText('Start with the essentials.')).toBeNull();
  await act(async () =>
    resolve(JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'sv', appearance: 'dark' })),
  );
  await screen.findByText('Preview lesson');
  expect(screen).toHavePathname('/home');
  expect(screen.queryByText('Continue with Finnish')).toBeNull();
});

it('onboards, navigates three tabs, switches from Settings and the header, and retains appearance', async () => {
  await renderRouter(routes);
  const swedish = await screen.findByRole('radio', { name: 'Swedish, Svenska', checked: false });
  expect(screen.getByRole('radio', { name: 'Finnish, Suomi', checked: true })).toBeOnTheScreen();
  await fireEvent.press(swedish);
  expect(screen.getByRole('radio', { name: 'Swedish, Svenska', checked: true })).toBeOnTheScreen();
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('temporarily unavailable'));
  await fireEvent.press(screen.getByText('Continue with Swedish'));
  await screen.findByText(/could not be saved/);
  expect(screen).toHavePathname('/language-selection');
  await fireEvent.press(screen.getByText('Continue with Swedish'));
  await fireEvent.press(await screen.findByLabelText('Cards'));
  await fireEvent.press(await screen.findByText('Explore Swedish words'));
  expect(screen).toHavePathname('/cards/discover');
  expect(screen.getByText('Swedish Essentials')).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('My Words'));
  expect(screen).toHavePathname('/cards/my-words');
  expect(screen.getByText('Your Swedish words will live here.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('Settings'));
  await fireEvent.press(screen.getByLabelText('Appearance, System'));
  await fireEvent.press(await screen.findByRole('radio', { name: 'Dark' }));
  await screen.findByLabelText('Appearance, Dark');
  expect(screen.getByText('Settings.')).toHaveStyle({ color: palettes.dark.ink });
  await fireEvent.press(screen.getByLabelText('Learning language, Swedish · Svenska'));
  await fireEvent.press(await screen.findByRole('radio', { name: 'Finnish, Suomi' }));
  await fireEvent.press(await screen.findByLabelText('Back'));
  expect(screen).toHavePathname('/cards/today'); // Finnish has no saved destination yet.
  await fireEvent.press(screen.getByLabelText('Learning language, Finnish'));
  await fireEvent.press(await screen.findByRole('radio', { name: 'Swedish, Svenska' }));
  await waitFor(() =>
    expect(screen.getByText('Your Swedish words will live here.')).toBeOnTheScreen(),
  );
  expect(JSON.parse((await AsyncStorage.getItem(preferencesKey))!)).toMatchObject({
    activeLearningLanguage: 'sv',
    appearance: 'dark',
  });
});

it('retries a failed storage read and continues with Finnish on a fresh installation', async () => {
  jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('temporary'));
  await renderRouter(routes);
  expect(await screen.findByText('Preferences unavailable')).toBeOnTheScreen();
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('Try again'));
  await fireEvent.press(await screen.findByText('Continue with Finnish'));
  expect(await screen.findByText('Preview lesson')).toBeOnTheScreen();
  expect(screen).toHavePathname('/home');
});

it('opens a real curated deck, returns to its list, and preserves a catalogue query across word detail', async () => {
  await AsyncStorage.setItem(
    preferencesKey,
    JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'sv', appearance: 'system' }),
  );
  await renderRouter(routes, { initialUrl: '/discover' });
  await fireEvent.press(await screen.findByLabelText('Explore Swedish Essentials'));
  await fireEvent.press(await screen.findByLabelText('en bok, book, noun'));
  expect(await screen.findByText('Indefinite plural · böcker')).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('Back'));
  expect(await screen.findByText('24 words')).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('Back'));
  await fireEvent.press(await screen.findByLabelText('All Swedish words'));
  await fireEvent.changeText(screen.getByLabelText('Search vocabulary'), 'kirja');
  await fireEvent.press(await screen.findByLabelText('en bok, book, noun'));
  await fireEvent.press(await screen.findByLabelText('Back'));
  expect(await screen.findByDisplayValue('kirja')).toBeOnTheScreen();
  expect(await AsyncStorage.getAllKeys()).toEqual([preferencesKey]);
  for (const table of ['enrolments', 'session_cards', 'ratings']) {
    expect(mockDatabase.getAllSync('SELECT count(*) AS total FROM ' + table)).toEqual([
      { total: 0 },
    ]);
  }
});

it('intersects catalogue filters, clears an empty result and resets browsing when changing language', async () => {
  await AsyncStorage.setItem(
    preferencesKey,
    JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'fi', appearance: 'system' }),
  );
  await renderRouter(routes, { initialUrl: '/discover/all?language=fi&topic=Transport' });
  await fireEvent.press(await screen.findByLabelText('Filter by tier, All tiers'));
  await fireEvent.press(await screen.findByText('Core'));
  await fireEvent.changeText(screen.getByLabelText('Search vocabulary'), 'unmatchedzz');
  expect(await screen.findByText('No words found.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('Clear search'));
  await fireEvent.changeText(screen.getByLabelText('Search vocabulary'), 'tåg');
  await fireEvent.press(await screen.findByLabelText('juna, train, noun'));
  expect(await screen.findByText('Transport · Core')).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('Back'));
  expect(await screen.findByDisplayValue('tåg')).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('Learning language, Finnish'));
  await fireEvent.press(await screen.findByRole('radio', { name: 'Swedish, Svenska' }));
  expect(await screen.findByText('Swedish Essentials')).toBeOnTheScreen();
  expect(screen.queryByDisplayValue('tåg')).toBeNull();
});
it('recovers from an unknown vocabulary reference without creating learner records', async () => {
  await AsyncStorage.setItem(
    preferencesKey,
    JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'sv', appearance: 'system' }),
  );
  await renderRouter(routes, { initialUrl: '/cards/discover/word/unknown?language=sv' });
  await fireEvent.press(await screen.findByText('Back to Discover'));
  expect(await screen.findByText('Swedish Essentials')).toBeOnTheScreen();
  expect(await AsyncStorage.getAllKeys()).toEqual([preferencesKey]);
  for (const table of ['enrolments', 'session_cards', 'ratings']) {
    expect(mockDatabase.getAllSync('SELECT count(*) AS total FROM ' + table)).toEqual([
      { total: 0 },
    ]);
  }
});

it.each([
  ['sv-vatten-e20cc41e', 'vatten', 'Gender · ett', 'Indefinite plural'],
  ['sv-glasogon-464f502b', 'glasögon', 'Definite plural · glasögonen', 'Gender ·|Definite singular ·'],
  ['sv-stor-25e3d254', 'stor', 'Neuter · stort', 'Gender ·'],
  ['sv-ata-18777a45', 'äta', 'Supine · ätit', 'Gender ·'],
])(
  'renders supplied metadata and omits absent forms on %s',
  async (id, heading, expected, absent) => {
    await AsyncStorage.setItem(
      preferencesKey,
      JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'sv', appearance: 'system' }),
    );
    await renderRouter(routes, { initialUrl: '/discover/word/' + id + '?language=sv' });
    expect(await screen.findByRole('header', { name: heading })).toBeOnTheScreen();
    expect(screen.getByText(expected)).toBeOnTheScreen();
    expect(screen.queryByText(new RegExp(absent))).toBeNull();
  },
);
it('opens Discover safely when a restored detail belongs to the previous language', async () => {
  await AsyncStorage.setItem(
    preferencesKey,
    JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'fi', appearance: 'system' }),
  );
  await renderRouter(routes, { initialUrl: '/discover/word/sv-bok-9992bfa7?language=sv' });
  expect(await screen.findByText('Finnish Essentials')).toBeOnTheScreen();
  expect(screen.queryByText('en bok')).toBeNull();
});

it('studies an enrolled Swedish word in production and restores the actual completion summary', async () => {
  await AsyncStorage.setItem(
    preferencesKey,
    JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'sv', appearance: 'light' }),
  );
  await renderRouter(routes, { initialUrl: '/discover/word/sv-bok-9992bfa7?language=sv' });
  await fireEvent.press(await screen.findByText('Add to study'));
  await fireEvent.press(await screen.findByText('Learn New'));
  await fireEvent.press(await screen.findByRole('radio', { name: 'English → Swedish' }));
  await fireEvent.press(screen.getByText('Start session'));
  expect(await screen.findByRole('header', { name: 'book' })).toBeOnTheScreen();
  expect(screen.queryByText('Knew It')).toBeNull();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Show answer' })).toBeEnabled());
  await fireEvent.press(screen.getByRole('button', { name: 'Show answer' }));
  expect(await screen.findByText('en bok')).toBeOnTheScreen();
  expect(mockPlayCue).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('Almost'));
  await fireEvent.press(await screen.findByText('Next card'));
  await fireEvent.press(await screen.findByText('Revisit 1 word'));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Show answer' })).toBeEnabled());
  await fireEvent.press(screen.getByRole('button', { name: 'book, Show answer' }));
  expect(mockPlayCue.mock.calls.flat()).toEqual(['Almost']);
  await fireEvent.press(await screen.findByText('Knew It'));
  await fireEvent.press(await screen.findByText('Next card'));
  expect(await screen.findByText('New words studied · 1')).toBeOnTheScreen();
  expect(screen.getByText('Items revisited · 1')).toBeOnTheScreen();
  expect(mockPlayCue.mock.calls.flat()).toEqual(['Almost', 'Knew It', 'complete']);
  expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByText('Back to Today'));
  expect(screen).toHavePathname('/cards/today');
  expect(
    mockDatabase.getAllSync(
      'SELECT direction,pass,rating FROM learning_evidence_v1 ORDER BY sequence',
    ),
  ).toEqual([
    { direction: 'production', pass: 'first', rating: 'Almost' },
    { direction: 'production', pass: 'revisit', rating: 'Knew It' },
  ]);
});

it('confirms whole-deck enrolment, pauses a revealed card and replaces only after confirmation', async () => {
  await AsyncStorage.setItem(
    preferencesKey,
    JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'fi', appearance: 'light' }),
  );
  await renderRouter(routes, { initialUrl: '/discover/deck/fi.essentials?language=fi' });
  await fireEvent.press(await screen.findByText('Start with 5 words'));
  await fireEvent.press(await screen.findByText('Select all remaining'));
  expect(mockDatabase.getAllSync('SELECT count(*) AS n FROM enrolments')).toEqual([{ n: 0 }]);
  await fireEvent.press(screen.getByText('Add 24 to study'));
  expect(await screen.findByText('24 in study · 0 available to add')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Learn New'));
  await fireEvent.press(await screen.findByText('Start session'));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Show answer' })).toBeEnabled());
  await fireEvent.press(screen.getByRole('button', { name: 'Show answer' }));
  await fireEvent.press(screen.getByText('Again'));
  await fireEvent.press(await screen.findByText('Next card'));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Show answer' })).toBeEnabled());
  await fireEvent.press(screen.getByRole('button', { name: 'Show answer' }));
  await fireEvent.press(screen.getByLabelText('Close flashcards'));
  await fireEvent.press(await screen.findByText('Leave session'));
  await fireEvent.press(await screen.findByText('Learn New'));
  await fireEvent.press(await screen.findByText('Start a new session'));
  await fireEvent.press(screen.getByText('Keep current session'));
  expect(mockDatabase.getAllSync('SELECT count(*) AS n FROM sessions')).toEqual([{ n: 1 }]);
  await fireEvent.press(screen.getByText('Start a new session'));
  await fireEvent.press(screen.getByText('End and start new'));
  expect(await screen.findByRole('header', { name: 'kiitos' })).toBeOnTheScreen();
  expect(screen.queryByText('Again')).toBeNull();
  expect(mockDatabase.getAllSync('SELECT phase FROM sessions ORDER BY rowid')).toEqual([
    { phase: 'abandoned' },
    { phase: 'first' },
  ]);
  expect(mockDatabase.getAllSync('SELECT rating FROM learning_evidence_v1')).toEqual([
    { rating: 'Again' },
  ]);
});

it('refreshes Today when a due boundary passes and reviews the frozen directions with actual counts', async () => {
  jest.useFakeTimers({ now: Date.UTC(2026, 2, 28, 12) });
  try {
    await AsyncStorage.setItem(
      preferencesKey,
      JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'sv', appearance: 'light', hapticFeedback: false }),
    );
    await renderRouter(routes, { initialUrl: '/discover/word/sv-bok-9992bfa7?language=sv' });
    await fireEvent.press(await screen.findByText('Add to study'));
    await fireEvent.press(await screen.findByText('Learn New'));
    await fireEvent.press(await screen.findByText('Start session'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Show answer' })).toBeEnabled());
    await fireEvent.press(screen.getByRole('button', { name: 'Show answer' }));
    await fireEvent.press(await screen.findByText('Knew It'));
    await fireEvent.press(await screen.findByText('Next card'));
    // Both persisted directions mature while Today stays mounted.
    const [{ dueAt }] = mockDatabase.getAllSync<{ dueAt: number }>(
      'SELECT min(dueAt) AS dueAt FROM review_state',
    );
    jest.setSystemTime(dueAt - 5000);
    await fireEvent.press(await screen.findByText('Back to Today'));
    expect(await screen.findByText('All caught up.')).toBeOnTheScreen();
    await act(async () => {
      jest.advanceTimersByTime(dueAt - Date.now() - 1);
    });
    expect(screen.queryByRole('button', { name: 'Review 1 word' })).toBeNull();
    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    const due = await screen.findByRole('button', { name: 'Review 1 word' });
    await fireEvent.press(due);
    expect(await screen.findByText('1 of 2')).toBeOnTheScreen();
    expect(screen.getByText('DUE REVIEW')).toBeOnTheScreen();
    for (const rating of ['Again', 'Knew It']) {
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Show answer' })).toBeEnabled(),
      );
      await fireEvent.press(screen.getByRole('button', { name: 'Show answer' }));
      await fireEvent.press(await screen.findByText(rating));
      expect(await screen.findByText(/Next (recognition|production) review/)).toBeOnTheScreen();
      await fireEvent.press(await screen.findByText('Next card'));
    }
    await fireEvent.press(await screen.findByText('Finish session'));
    expect(await screen.findByText('Cards reviewed · 2')).toBeOnTheScreen();
    expect(mockPlayCue.mock.calls.flat()).toEqual(['Knew It', 'complete', 'Again', 'Knew It', 'complete']);
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
    expect(screen.getByText('Distinct words · 1')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Back to Today'));
    expect(await screen.findByText('All caught up.')).toBeOnTheScreen();
    expect(
      mockDatabase.getAllSync(
        "SELECT rating,direction FROM learning_evidence_v2 WHERE source='cards.review_due' ORDER BY sequence",
      ),
    ).toEqual([
      { rating: 'Again', direction: 'recognition' },
      { rating: 'Knew It', direction: 'production' },
    ]);
  } finally {
    jest.useRealTimers();
  }
});

it('captures a Swedish sentence, searches its translation, studies it and keeps the authored note behind reveal', async () => {
  await AsyncStorage.setItem(
    preferencesKey,
    JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'sv', appearance: 'light' }),
  );
  await renderRouter(routes, { initialUrl: '/my-words' });
  await fireEvent.press(await screen.findByText('Add your first word'));
  await fireEvent.press(await screen.findByText('Sentence'));
  await fireEvent.press(screen.getByText('Save sentence'));
  expect(await screen.findByText(/Enter both/)).toBeOnTheScreen();
  await fireEvent.changeText(
    screen.getByLabelText('Swedish expression'),
    'Jag skulle vilja ha en kopp kaffe.',
  );
  await fireEvent.changeText(
    screen.getByLabelText('English meaning'),
    'I would like a cup of coffee.',
  );
  await fireEvent.press(
    screen.getByRole('button', { name: 'Add optional details', expanded: false }),
  );
  expect(
    screen.getByRole('button', { name: 'Hide optional details', expanded: true }),
  ).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('Personal note'), 'At the café');
  await fireEvent.press(screen.getByText('Save sentence'));
  expect(await screen.findByText('Saved · Not in study')).toBeOnTheScreen();
  expect(mockDatabase.getAllSync('SELECT * FROM enrolments')).toEqual([]);
  await fireEvent.press(screen.getByLabelText('Back'));
  await fireEvent.changeText(await screen.findByLabelText('Search My Words'), 'coffee');
  await fireEvent.press(screen.getByText('Sentences'));
  await fireEvent.press(
    await screen.findByLabelText(
      'Jag skulle vilja ha en kopp kaffe., I would like a cup of coffee.',
    ),
  );
  await fireEvent.press(await screen.findByText('Add to study'));
  await fireEvent.press(await screen.findByText('Learn New'));
  await fireEvent.press(await screen.findByText('Start session'));
  expect(
    await screen.findByRole('header', { name: 'Jag skulle vilja ha en kopp kaffe.' }),
  ).toBeOnTheScreen();
  expect(screen.queryByText(/At the café/)).toBeNull();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Show answer' })).toBeEnabled());
  await fireEvent.press(screen.getByRole('button', { name: 'Show answer' }));
  expect(await screen.findByText(/At the café/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Knew It'));
  await fireEvent.press(await screen.findByText('Next card'));
  await fireEvent.press(await screen.findByText('Back to word'));
  expect(await screen.findByText('In study · Introduced')).toBeOnTheScreen();
});

it('offers the curated match and preserves the separate draft across a failed combined save', async () => {
  await AsyncStorage.setItem(
    preferencesKey,
    JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'sv', appearance: 'light' }),
  );
  await renderRouter(routes, { initialUrl: '/my-words' });
  await fireEvent.press(await screen.findByText('Add your first word'));
  await fireEvent.changeText(screen.getByLabelText('Swedish expression'), 'en nyckel');
  await fireEvent.changeText(screen.getByLabelText('English meaning'), 'a key to my apartment');
  await fireEvent.press(screen.getByText('Save and add to study'));
  await fireEvent.press(
    await screen.findByRole('button', { name: /^View existing entry: en nyckel, / }),
  );
  await fireEvent.press(await screen.findByText('Add to study'));
  expect(mockDatabase.getAllSync('SELECT count(*) AS n FROM personal_entries')).toEqual([{ n: 0 }]);
  await fireEvent.press(screen.getByLabelText('Back'));
  mockDatabase.execSync(
    "CREATE TRIGGER fail_capture BEFORE INSERT ON personal_entries BEGIN SELECT RAISE(ABORT,'failed'); END",
  );
  try {
    await fireEvent.press(await screen.findByText('Keep as a separate entry'));
    expect(await screen.findByText(/Your text is still here/)).toBeOnTheScreen();
    expect(screen.getByDisplayValue('a key to my apartment')).toBeOnTheScreen();
  } finally {
    mockDatabase.execSync('DROP TRIGGER fail_capture');
  }
  await fireEvent.press(screen.getByText('Save and add to study'));
  await fireEvent.press(await screen.findByText('Keep as a separate entry'));
  expect(await screen.findByText('In study · New')).toBeOnTheScreen();
  expect(mockDatabase.getAllSync('SELECT count(*) AS n FROM enrolments')).toEqual([{ n: 2 }]);
  expect(mockDatabase.getAllSync('SELECT * FROM ratings')).toEqual([]);
});

it('organizes a curated word from My Words, enrols it explicitly and returns to its collection after study', async () => {
  await AsyncStorage.setItem(
    preferencesKey,
    JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'fi', appearance: 'light' }),
  );
  await renderRouter(routes, { initialUrl: '/my-words' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Collections' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Create a collection' }));
  await fireEvent.press(await screen.findByText('Create collection'));
  expect(await screen.findByText('Enter a collection name.')).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('Collection name'), 'Course work');
  mockDatabase.execSync(
    "CREATE TRIGGER reject_collection BEFORE INSERT ON collections BEGIN SELECT RAISE(ABORT,'failure'); END",
  );
  try {
    await fireEvent.press(screen.getByText('Create collection'));
    expect(await screen.findByText(/Your text is still here/)).toBeOnTheScreen();
    expect(screen.getByDisplayValue('Course work')).toBeOnTheScreen();
  } finally {
    mockDatabase.execSync('DROP TRIGGER reject_collection');
  }
  await fireEvent.press(screen.getByText('Create collection'));
  await fireEvent.press(await screen.findByRole('button', { name: 'Add items' }));
  await fireEvent.changeText(screen.getByLabelText('Find vocabulary'), 'hei');
  await fireEvent.press(await screen.findByRole('checkbox', { name: 'hei' }));
  await fireEvent.press(screen.getByText('Save membership'));
  expect(await screen.findByText('1 item · 0 in study · 0 due')).toBeOnTheScreen();
  expect(mockDatabase.getAllSync('SELECT * FROM enrolments')).toHaveLength(0);
  await fireEvent.press(screen.getByText('Add 1 to study'));
  await fireEvent.press(await screen.findByText('Learn New'));
  await fireEvent.press(await screen.findByText('Start session'));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Show answer' })).toBeEnabled());
  await fireEvent.press(screen.getByText('Show answer'));
  await fireEvent.press(await screen.findByText('Knew It'));
  await fireEvent.press(await screen.findByText('Next card'));
  await fireEvent.press(await screen.findByText('Back to collection'));
  expect(await screen.findByRole('header', { name: 'Course work' })).toBeOnTheScreen();
  expect(screen.getByText('1 item · 1 in study · 0 due')).toBeOnTheScreen();
});
it('requires a noun when the article selector supplies the only text, and accepts an intentionally typed standalone article', async () => {
  await AsyncStorage.setItem(
    preferencesKey,
    JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'sv', appearance: 'light' }),
  );
  await renderRouter(routes, { initialUrl: '/personal/edit?language=sv' });
  await fireEvent.press(await screen.findByText('ett'));
  await fireEvent.changeText(screen.getByLabelText('English meaning'), 'one');
  await fireEvent.press(screen.getByText('Save word'));
  expect(await screen.findByText('Enter the noun after its article.')).toBeOnTheScreen();
  expect(mockDatabase.getAllSync('SELECT * FROM personal_entries')).toHaveLength(0);
  await fireEvent.changeText(screen.getByLabelText('Swedish expression'), 'ett');
  await fireEvent.press(screen.getByText('Save word'));
  if (screen.queryByText('Keep as a separate entry'))
    await fireEvent.press(screen.getByText('Keep as a separate entry'));
  expect(await screen.findByText('Saved · Not in study')).toBeOnTheScreen();
  expect(mockDatabase.getAllSync('SELECT displayForm FROM personal_entries')).toEqual([
    { displayForm: 'ett' },
  ]);
});

it('restores a frozen card from Today and returns to the overview when its collection was deleted', async () => {
  await AsyncStorage.setItem(
    preferencesKey,
    JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'sv', appearance: 'light' }),
  );
  await renderRouter(routes, { initialUrl: '/today' });
  await screen.findByText('Explore Swedish words');
  const store = await openLearningStore(),
    word = 'sv-bok-9992bfa7';
  await act(async () => {
    const id = store.saveCollection('sv', 'Earlier chapter', '');
    store.changeMemberships('sv', [{ collectionId: id, wordId: word, selected: true }]);
    store.enrol('sv', [word]);
    store.start('sv', { kind: 'collection', id }, 'production');
    const session = store.current('sv')!,
      card = store.cards(session.id)[0];
    store.present('sv', session.id, card);
    store.reveal('sv', session.id, card);
    store.deleteCollection('sv', id);
  });
  await fireEvent.press(await screen.findByText('Resume session'));
  await fireEvent.press(await screen.findByText('Resume flashcards'));
  expect(await screen.findByText('en bok')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Knew It'));
  await fireEvent.press(await screen.findByText('Next card'));
  await fireEvent.press(await screen.findByText('Back to collections'));
  expect(await screen.findByText('A place for your words.')).toBeOnTheScreen();
  expect(store.today('sv')).toMatchObject({ enrolled: 1, introduced: 1 });
});

it('previews a Swedish file from Finnish Settings and commits only after explicit confirmation', async () => {
  const { pickVocabulary } = jest.requireMock('@/cards/portability-files');
  const document = {
    format: 'vokri-cards-my-words',
    version: 1,
    exportedAt: '2026-11-25T12:00:00.000Z',
    learningLanguage: 'sv',
    personalEntries: [
      {
        languageId: 'sv',
        wordId: 'personal:' + 'f'.repeat(32),
        type: 'Sentence',
        displayForm: 'En blå dörr stod öppen.',
        english: 'A blue door stood open.',
      },
    ],
    collections: [],
    memberships: [],
  };
  pickVocabulary.mockResolvedValue({ name: 'swedish.json', document });
  await AsyncStorage.setItem(
    preferencesKey,
    JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'fi', appearance: 'system' }),
  );
  await renderRouter(routes, { initialUrl: '/settings' });
  await fireEvent.press(await screen.findByText('Import vocabulary'));
  await fireEvent.press(await screen.findByText('Choose JSON file'));
  await screen.findByText('Import into Swedish?');
  const store = await openLearningStore();
  expect(store.personal('sv', document.personalEntries[0].wordId)).toBeUndefined();
  await fireEvent.press(screen.getByText('Preview Swedish vocabulary'));
  await screen.findByText('Review before you add.');
  expect(store.personal('sv', document.personalEntries[0].wordId)).toBeUndefined();
  await fireEvent.press(screen.getByText('Confirm import'));
  await screen.findByText('Vocabulary imported.');
  expect(store.personal('sv', document.personalEntries[0].wordId)?.english).toBe(
    'A blue door stood open.',
  );
  expect(store.personal('fi', document.personalEntries[0].wordId)).toBeUndefined();
  await fireEvent.press(screen.getByText('Back to Settings'));
  expect(await screen.findByLabelText('Learning language, Finnish · Suomi')).toBeOnTheScreen();
});

it('announces the chosen existing vocabulary when an import match is revisited', async () => {
  const { pickVocabulary } = jest.requireMock('@/cards/portability-files');
  pickVocabulary.mockResolvedValue({
    name: 'course.json',
    document: {
      format: 'vokri-cards-my-words',
      version: 1,
      exportedAt: '2026-11-25T12:00:00.000Z',
      learningLanguage: 'fi',
      personalEntries: [
        {
          languageId: 'fi',
          wordId: 'personal:' + '3'.repeat(32),
          type: 'Word',
          displayForm: 'olla',
          english: 'to exist',
        },
      ],
      collections: [],
      memberships: [],
    },
  });
  await AsyncStorage.setItem(
    preferencesKey,
    JSON.stringify({
      schemaVersion: 1,
      activeLearningLanguage: 'fi',
      appearance: 'system',
    }),
  );
  await renderRouter(routes, { initialUrl: '/portability/import' });
  await fireEvent.press(await screen.findByText('Choose JSON file'));
  await fireEvent.press(await screen.findByText('Review matches · 1 remaining'));
  const name = 'Use olla · to be';
  await fireEvent.press(await screen.findByRole('button', { name, selected: false }));
  await fireEvent.press(await screen.findByText('Review matches · 0 remaining'));
  expect(await screen.findByRole('button', { name, selected: true })).toBeOnTheScreen();
});

it('defaults both accessible switches on for legacy records and persists each choice independently', async () => {
  await AsyncStorage.setItem(preferencesKey, JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'fi', appearance: 'system' }));
  await renderRouter(routes, { initialUrl: '/settings' });
  const sound = await screen.findByRole('switch', { name: 'Sound effects' });
  const haptic = screen.getByRole('switch', { name: 'Haptic feedback' });
  expect(sound.props.value).toBe(true);
  expect(haptic.props.value).toBe(true);
  await fireEvent(sound, 'valueChange', false);
  await waitFor(() => expect(screen.getByRole('switch', { name: 'Sound effects' }).props.value).toBe(false));
  expect(screen.getByRole('switch', { name: 'Haptic feedback' }).props.value).toBe(true);
  expect(JSON.parse((await AsyncStorage.getItem(preferencesKey))!)).toMatchObject({ soundEffects: false });
});

it('emits feedback only after commit and keeps an acknowledged rating silent on resume', async () => {
  await AsyncStorage.setItem(preferencesKey, JSON.stringify({
    schemaVersion: 1, activeLearningLanguage: 'sv', appearance: 'system', soundEffects: false,
  }));
  await renderRouter(routes, { initialUrl: '/discover/word/sv-bok-9992bfa7?language=sv' });
  await fireEvent.press(await screen.findByText('Add to study'));
  await fireEvent.press(await screen.findByText('Learn New'));
  await fireEvent.press(await screen.findByText('Start session'));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Show answer' })).toBeEnabled());
  expect(Haptics.selectionAsync).toHaveBeenCalledTimes(2); // Learn New and Start session.
  jest.mocked(Haptics.selectionAsync).mockClear();
  await fireEvent.press(screen.getByText('Show answer'));
  expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
  mockDatabase.execSync("CREATE TRIGGER fail_feedback BEFORE INSERT ON ratings BEGIN SELECT RAISE(ABORT,'full'); END");
  try {
    await fireEvent.press(screen.getByText('Again'));
    await screen.findByText(/could not be saved/);
    expect(Haptics.impactAsync).not.toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Soft);
  } finally {
    mockDatabase.execSync('DROP TRIGGER fail_feedback');
  }
  jest.mocked(Haptics.impactAsync).mockRejectedValueOnce(Error('Taptic Engine unavailable'));
  await fireEvent.press(screen.getByText('Again'));
  await screen.findByText('Again · Rating saved');
  expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Soft);
  expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1); // Neither failed nor accepted ratings added a tap.
  await fireEvent.press(screen.getByLabelText('Close flashcards'));
  await fireEvent.press(await screen.findByText('Leave session'));
  jest.mocked(Haptics.impactAsync).mockClear();
  jest.mocked(Haptics.selectionAsync).mockClear();
  await fireEvent.press(await screen.findByLabelText('Today'));
  await fireEvent.press(await screen.findByText('Resume session'));
  await fireEvent.press(await screen.findByText('Resume flashcards'));
  await screen.findByText('Again · Rating saved');
  expect(Haptics.impactAsync).not.toHaveBeenCalled();
  expect(Haptics.selectionAsync).toHaveBeenCalledTimes(3); // Tab, Resume session, Resume flashcards.
  expect(mockPlayCue).not.toHaveBeenCalled();
});

it('opens a persisted undismissed summary without replaying completion or rating cues', async () => {
  await AsyncStorage.setItem(preferencesKey, JSON.stringify({
    schemaVersion: 1, activeLearningLanguage: 'fi', appearance: 'system',
  }));
  await renderRouter(routes, { initialUrl: '/today' });
  await screen.findByText('Explore Finnish words');
  const store = await openLearningStore();
  await act(async () => {
    store.enrol('fi', ['vocab.hei']);
    store.start('fi', { kind: 'today' }, 'recognition');
    const id = store.current('fi')!.id;
    const card = store.cards(id)[0];
    store.present('fi', id, card);
    store.reveal('fi', id, card);
    store.rate('fi', id, card, 'Knew It');
    store.next('fi', id, card);
  });
  await fireEvent.press(await screen.findByText('View session summary'));
  await screen.findByText('New words studied · 1');
  expect(mockPlayCue).not.toHaveBeenCalled();
  expect(Haptics.notificationAsync).not.toHaveBeenCalled();
});

it('pulses once for an ordinary control, tab and input tap and applies the global switch immediately', async () => {
  await AsyncStorage.setItem(preferencesKey, JSON.stringify({
    schemaVersion: 1, activeLearningLanguage: 'fi', appearance: 'system',
  }));
  await renderRouter(routes, { initialUrl: '/today' });
  await fireEvent.press(await screen.findByLabelText('Discover'));
  await fireEvent.press(await screen.findByLabelText('Search vocabulary'));
  expect(Haptics.selectionAsync).toHaveBeenCalledTimes(2);
  await fireEvent.press(screen.getByLabelText('Settings'));
  expect(Haptics.selectionAsync).toHaveBeenCalledTimes(3);
  const toggle = await screen.findByRole('switch', { name: 'Haptic feedback' });
  await fireEvent(toggle, 'valueChange', false);
  await fireEvent.press(screen.getByLabelText('Appearance, System'));
  await fireEvent.press(screen.getByRole('radio', { name: 'Dark' }));
  expect(Haptics.selectionAsync).toHaveBeenCalledTimes(3);
  await fireEvent(screen.getByRole('switch', { name: 'Haptic feedback' }), 'valueChange', true);
  await waitFor(() => expect(Haptics.selectionAsync).toHaveBeenCalledTimes(4));
  expect(mockPlayCue).not.toHaveBeenCalled();
});

it('opens Today for a reminder tap after hydration and preserves a revealed session on a later tap', async () => {
  retain(tapResponse(100));
  let finish!: (record: string) => void;
  jest.mocked(AsyncStorage.getItem).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  await renderRouter(routes, { initialUrl: '/settings' });
  expect(notificationApi.clearLastNotificationResponse).not.toHaveBeenCalled();
  await act(async () => finish(JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'fi', appearance: 'system' })));
  await screen.findByText('Explore Finnish words');
  expect(screen).toHavePathname('/cards/today');
  const store = await openLearningStore();
  await act(async () => {
    store.enrol('fi', ['vocab.hei']);
    store.start('fi', { kind: 'today' }, 'recognition');
  });
  await fireEvent.press(await screen.findByText('Resume session'));
  await fireEvent.press(await screen.findByText('Resume flashcards'));
  await fireEvent.press(await screen.findByText('Show answer'));
  const session = store.current('fi')!;
  const cards = store.cards(session.id);
  await act(async () => deliver(tapResponse(101)));
  await screen.findByText('Resume session');
  expect(screen).toHavePathname('/cards/today');
  expect(store.current('fi')).toEqual(session);
  expect(store.cards(session.id)).toEqual(cards);
  await fireEvent.press(await screen.findByLabelText('Settings'));
  await act(async () => deliver(tapResponse(101)));
  expect(screen).toHavePathname('/settings');
});

it('keeps the switch off until opted in, shows external denial and reconciles on foreground', async () => {
  await AsyncStorage.setItem(preferencesKey, JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'sv', appearance: 'system' }));
  const changes = jest.mocked(AppState.addEventListener);
  await renderRouter(routes, { initialUrl: '/settings' });
  const toggle = await screen.findByRole('switch', { name: 'Daily reminder' });
  expect(toggle.props.value).toBe(false);
  expect(screen.queryByText('Reminder time')).toBeNull();
  expect(notificationApi.requestPermissionsAsync).not.toHaveBeenCalled();
  await fireEvent(toggle, 'valueChange', true);
  await screen.findByText(/Your daily reminder is scheduled/);
  const emit = () => changes.mock.calls.filter(([type]) => type === 'change').at(-1)![1]('active');
  notificationApi.getPermissionsAsync.mockResolvedValueOnce({ granted: false, status: 'denied', canAskAgain: false, ios: { status: 1 } });
  await act(async () => emit());
  await screen.findByText('Open device settings');
  expect(pending.size).toBe(0);
  await act(async () => emit());
  await screen.findByText(/Your daily reminder is scheduled/);
  await fireEvent(screen.getByRole('switch', { name: 'Daily reminder' }), 'valueChange', false);
  await waitFor(() => expect(pending.size).toBe(0));
  expect(screen.queryByText('Reminder time')).toBeNull();

});

function databaseRows() {
  const tables = mockDatabase.getAllSync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name",
  );
  return Object.fromEntries(tables.map(({ name }) => [
    name, mockDatabase.getAllSync('SELECT * FROM "' + name + '" ORDER BY rowid'),
  ]));
}

it('browses both previews and references without changing bilingual learning, sessions, or reminder settings', async () => {
  const prefs = {
    schemaVersion: 1, activeLearningLanguage: 'fi', appearance: 'dark',
    dailyReminder: { enabled: true, hour: 9, minute: 25 }, directions: { fi: 'production', sv: 'mixed' },
  };
  await AsyncStorage.setItem(preferencesKey, JSON.stringify(prefs));
  const store = await openLearningStore();
  bilingualInventory(store);
  const before = databaseRows();
  await renderRouter(routes);
  expect(await screen.findByText('Resume session')).toBeOnTheScreen();
  for (const tab of ['Home', 'Course', 'Cards', 'Review', 'Library']) {
    expect(screen.getByLabelText(tab)).toBeOnTheScreen();
  }
  await fireEvent.press(screen.getByText('Preview lesson'));
  expect(await screen.findByText('A few words you can use today.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('Close lesson preview'));
  expect(screen).toHavePathname('/home');
  await fireEvent.press(screen.getByLabelText('Course'));
  await fireEvent.press(screen.getByLabelText('Learning language, Finnish'));
  await fireEvent.press(await screen.findByRole('radio', { name: 'Swedish, Svenska' }));
  await screen.findByText('Meet at the door');
  await fireEvent.press(screen.getByText('Preview lesson'));
  expect(await screen.findByText(/In stressed tack/)).toBeOnTheScreen();
  expect(screen.queryByText(openingUnit('sv').lesson.exercises[0].prompt)).toBeNull();
  await fireEvent.press(screen.getByLabelText('Close lesson preview'));
  expect(screen).toHavePathname('/course');
  await fireEvent.press(screen.getByLabelText('Library'));
  await fireEvent.press(await screen.findByText('Useful expressions'));
  await screen.findByText('Hur mår du?');
  await fireEvent.press(screen.getByLabelText('Home'));
  await screen.findByText('View session summary');
  await fireEvent.press(screen.getByLabelText('Learning language, Swedish'));
  await fireEvent.press(await screen.findByRole('radio', { name: 'Finnish, Suomi' }));
  await screen.findByText('Resume session');
  expect(databaseRows()).toEqual(before);
  expect(JSON.parse((await AsyncStorage.getItem(preferencesKey))!)).toEqual(prefs);
});

it('retains Discover when revisiting Cards, then overrides it for a Swedish reminder without writing study data', async () => {
  await AsyncStorage.setItem(preferencesKey, JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'sv', appearance: 'system' }));
  await renderRouter(routes, { initialUrl: '/discover' });
  await screen.findByText('Swedish Essentials');
  await fireEvent.press(screen.getByLabelText('Home'));
  await fireEvent.press(screen.getByLabelText('Cards'));
  await screen.findByText('Swedish Essentials');
  const before = databaseRows();
  await act(async () => deliver(tapResponse(202)));
  await screen.findByText('Explore Swedish words');
  expect(screen).toHavePathname('/cards/today');
  expect(databaseRows()).toEqual(before);
});

it.each(['/lesson/sv/lesson.first-meetings.greet-a-classmate', '/lesson/fi/lesson.hello.i-am-you-are'])(
  'returns an unavailable or foreign preview to the active course (%s)', async initialUrl => {
    await AsyncStorage.setItem(preferencesKey, JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'fi', appearance: 'system' }));
    await renderRouter(routes, { initialUrl });
    await screen.findByText('Preview lesson');
    expect(screen).toHavePathname('/course');
    expect(screen.queryByText('Meet at the door')).toBeNull();
  },
);

it('counts distinct due words and resumes the same frozen review across Review and Home', async () => {
  await AsyncStorage.setItem(preferencesKey, JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'fi', appearance: 'system' }));
  const store = await openLearningStore();
  store.enrol('fi', ['vocab.hei']);
  store.start('fi', { kind: 'today' }, 'recognition');
  const initial = store.current('fi')!.id;
  const card = store.cards(initial)[0];
  store.present('fi', initial, card);
  store.reveal('fi', initial, card);
  store.rate('fi', initial, card, 'Knew It');
  store.next('fi', initial, card);
  store.dismiss('fi', initial);
  mockDatabase.execSync("UPDATE review_state SET dueAt=0 WHERE languageId='fi'");
  expect(store.today('fi').due).toHaveLength(2);
  await renderRouter(routes);
  await screen.findByText('Review 1 word');
  await fireEvent.press(screen.getByLabelText('Review'));
  await screen.findByText('1 word');
  await fireEvent.press(screen.getByText('Start review'));
  await screen.findByLabelText('Close flashcards');
  const review = store.current('fi')!;
  expect(review.mode).toBe('review_due');
  const frozen = store.cards(review.id);
  await fireEvent.press(screen.getByLabelText('Close flashcards'));
  await fireEvent.press(await screen.findByText('Leave session'));
  expect(screen).toHavePathname('/review');
  await fireEvent.press(screen.getByLabelText('Home'));
  await fireEvent.press(await screen.findByText('Resume session'));
  await screen.findByText('Resume flashcards');
  expect(store.current('fi')).toEqual(review);
  expect(store.cards(review.id)).toEqual(frozen);
  await fireEvent.press(screen.getByLabelText('Close flashcards'));
  expect(screen).toHavePathname('/home');
});

it.each([
  ['/discover/word/sv-bok-9992bfa7?language=fi', '/cards/discover'],
  ['/discover/deck/no-such-deck?language=sv', '/cards/discover'],
  ['/my-words/deleted?language=fi', '/cards/my-words/collections'],
])('resolves an invalid legacy link %s safely', async (initialUrl, safe) => {
  await AsyncStorage.setItem(preferencesKey, JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'fi', appearance: 'system' }));
  await renderRouter(routes, { initialUrl });
  await waitFor(() => expect(screen).toHavePathname(safe));
  expect(mockDatabase.getAllSync('SELECT * FROM sessions')).toEqual([]);
});

it('keeps the nested search when visiting another Cards destination or the global Library', async () => {
  await AsyncStorage.setItem(preferencesKey, JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'sv', appearance: 'system' }));
  await renderRouter(routes, { initialUrl: '/discover/all?language=sv' });
  await fireEvent.changeText(await screen.findByLabelText('Search vocabulary'), 'en bok');
  await fireEvent.press(screen.getByLabelText('My Words'));
  await fireEvent.press(screen.getByLabelText('Library'));
  await fireEvent.press(screen.getByLabelText('Cards'));
  expect(screen).toHavePathname('/cards/my-words');
  await fireEvent.press(screen.getByLabelText('Discover'));
  await screen.findByDisplayValue('en bok');
  expect(screen).toHavePathname('/cards/discover/all');
});

it('lets an unconsumed Swedish reminder override ordinary cold startup at the root', async () => {
  retain(tapResponse(303));
  await AsyncStorage.setItem(preferencesKey, JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'sv', appearance: 'light' }));
  await renderRouter(routes);
  await screen.findByText('Explore Swedish words');
  expect(screen).toHavePathname('/cards/today');
  expect(notificationApi.clearLastNotificationResponse).toHaveBeenCalledTimes(1);
  expect(mockDatabase.getAllSync('SELECT * FROM enrolments')).toEqual([]);
});

it.each(['fi', 'sv'] as const)(
  'starts %s from Home, returns to each caller and completes only the opening lesson',
  async (language) => {
    await AsyncStorage.setItem(
      preferencesKey,
      JSON.stringify({ schemaVersion: 1, activeLearningLanguage: language, appearance: 'light' }),
    );
    const store = await openLearningStore();
    const { lesson } = openingUnit(language);
    await renderRouter(routes);
    expect(store.course.current(language)).toBeUndefined();
    const press = async (label: string) => fireEvent.press(await screen.findByText(label));
    await press('Start lesson');
    expect(screen).toHavePathname('/learn/' + language + '/' + lesson.id);
    expect(screen.queryByLabelText('Library')).toBeNull();
    await press('Continue');
    const checkpoint = store.course.current(language);
    await fireEvent.press(screen.getByLabelText('Close lesson'));
    await press('Keep learning');
    await fireEvent.press(screen.getByLabelText('Close lesson'));
    await press('Save and leave');
    expect(screen).toHavePathname('/home');
    await screen.findByText('Resume lesson');
    await fireEvent.press(screen.getByLabelText('Course'));
    await screen.findByText(/In progress/);
    await press('Resume lesson');
    expect(store.course.current(language)).toEqual(checkpoint);
    await fireEvent.press(screen.getByLabelText('Close lesson'));
    await press('Save and leave');
    expect(screen).toHavePathname('/course');
    await press('Resume lesson');
    for (let i = 0; i < 50; i++) {
      const attempt = store.course.current(language)!;
      if (attempt.status === 'completed') break;
      const cp = attempt.checkpoint,
        step = lesson.steps.find((s) => s.id === cp.stepId)!;
      const exercise = step.kind === 'exercise' || step.kind === 'checkpoint';
      if (exercise && !cp.pending) await press(lesson.participation.notSureLabel);
      else if (!step.required) await press('Skip optional note');
      else if (screen.queryByText('Finish lesson')) await press('Finish lesson');
      else await press('Continue');
    }
    await press('Back to Course');
    await screen.findByText(/Lesson 1.1 · Completed/);
    await fireEvent.press(screen.getByLabelText(lesson.title+', Lesson 1.1 · Completed'));
    await press('Back to Course');
    expect(mockDatabase.getAllSync('SELECT * FROM course_completions')).toHaveLength(1);
    await fireEvent.press(screen.getByLabelText('Library'));
    await press('Vocabulary');
    expect(screen.getAllByText('Met in your lesson')).toHaveLength(language === 'fi' ? 6 : 4);
    expect(store.current(language)).toBeUndefined();
  },
);
it('uses per-language Cards destinations at cold entry and routes a notification explicitly to Today', async () => {
  await AsyncStorage.setItem(
    preferencesKey,
    JSON.stringify({
      schemaVersion: 1,
      activeLearningLanguage: 'sv',
      appearance: 'light',
      cardsDestinations: { fi: 'discover', sv: 'my-words' },
    }),
  );
  await renderRouter(routes);
  await fireEvent.press(await screen.findByLabelText('Cards'));
  await screen.findByText('Your Swedish words will live here.');
  await act(async () => deliver(tapResponse(409)));
  await screen.findByText('Explore Swedish words');
  expect(screen).toHavePathname('/cards/today');
  expect(JSON.parse((await AsyncStorage.getItem(preferencesKey))!).cardsDestinations).toEqual({
    fi: 'discover',
    sv: 'today',
  });
});
it('recommends the more recently used resumable activity, with Course first on a tie', async () => {
  await AsyncStorage.setItem(
    preferencesKey,
    JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'fi', appearance: 'light' }),
  );
  const store = await openLearningStore();
  bilingualInventory(store);
  const a = store.course.start('fi'),
    cards = store.current('fi')!;
  const stamp = store.course.lastCardsInteraction(cards.id);
  mockDatabase.runSync('UPDATE lesson_attempts SET updatedAt=? WHERE id=?', stamp - 1, a.id);
  await renderRouter(routes);
  await screen.findByText('YOUR CARDS SESSION');
  await screen.findByText('Resume lesson');
  mockDatabase.runSync('UPDATE lesson_attempts SET updatedAt=? WHERE id=?', stamp, a.id);
  await act(async () => {
    store.course.start('fi');
  });
  await screen.findByText('IN PROGRESS');
  await screen.findByText('Resume session');
  await fireEvent.press(screen.getByText('Resume lesson'));
  expect(store.current('fi')).toEqual(cards);
});

it.each([
  '/learn/fi/lesson.hello.i-am-you-are',
  '/learn/sv/lesson.first-meetings.greet-a-classmate',
  '/learn/fi/missing',
])(
  'does not create an attempt from a locked, foreign or unknown learning URL %s',
  async (initialUrl) => {
    await AsyncStorage.setItem(
      preferencesKey,
      JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'fi', appearance: 'system' }),
    );
    await renderRouter(routes, { initialUrl });
    await screen.findByText('Preview lesson');
    expect(screen).toHavePathname('/course');
    expect(mockDatabase.getAllSync('SELECT * FROM lesson_attempts')).toEqual([]);
  },
);
it('edits one daily goal from Home and Settings, keeps invalid text local and retries a failed save', async () => {
  await AsyncStorage.setItem(
    preferencesKey,
    JSON.stringify({ schemaVersion: 1, appearance: 'light', activeLearningLanguage: 'sv' }),
  );
  await renderRouter(routes, { initialUrl: '/home' });
  const store = await openLearningStore();
  await fireEvent.press(await screen.findByText('Set goal'));
  await fireEvent.press(await screen.findByText('Cancel'));
  expect(await screen.findByText('Set goal')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Set goal'));
  await fireEvent.press(await screen.findByLabelText('Custom duration'));
  const input = await screen.findByLabelText('Minutes per language');
  await fireEvent.changeText(input, '181');
  await fireEvent.press(screen.getByText('Use duration'));
  expect(await screen.findByText('Enter a whole number from 1 to 180.')).toBeOnTheScreen();
  await fireEvent.changeText(input, '25');
  await fireEvent.press(screen.getByText('Use duration'));
  const failing = jest.spyOn(store.time, 'setGoal').mockImplementationOnce(() => {
    throw Error('full');
  });
  await fireEvent.press(await screen.findByText('Save goal'));
  await screen.findByText(/could not be saved/);
  expect(store.time.state().target).toBeNull();
  await fireEvent.press(screen.getByText('Save goal'));
  expect(await screen.findByText('Edit goal')).toBeOnTheScreen();
  failing.mockRestore();
  await fireEvent.press(screen.getByLabelText('Settings'));
  await fireEvent.press(await screen.findByLabelText('Daily learning goal, 25 min'));
  await fireEvent.press(await screen.findByLabelText('45 minutes'));
  await fireEvent.press(screen.getByLabelText('Cancel'));
  expect(screen).toHavePathname('/settings');
  await fireEvent.press(await screen.findByLabelText('Daily learning goal, 25 min'));
  await fireEvent.press(await screen.findByText('Turn off daily goal'));
  expect(screen).toHavePathname('/settings');
  await screen.findByLabelText('Daily learning goal, Off');
});
it('instruments real session modes from Cards and Review and excludes the picker, leave prompt and recap', async () => {
  await AsyncStorage.setItem(
    preferencesKey,
    JSON.stringify({ schemaVersion: 1, appearance: 'light', activeLearningLanguage: 'sv' }),
  );
  const store = await openLearningStore();
  const enter = jest.spyOn(store.tracker, 'enter'),
    leave = jest.spyOn(store.tracker, 'leave');
  try {
    await renderRouter(routes, { initialUrl: '/cards/discover/word/sv-bok-9992bfa7?language=sv' });
    await fireEvent.press(await screen.findByText('Add to study'));
    await fireEvent.press(await screen.findByText('Learn New'));
    expect(enter).not.toHaveBeenCalled();
    await fireEvent.press(await screen.findByText('Start session'));
    await screen.findByText('Show answer');
    const focus = enter.mock.calls.at(-1)![0];
    expect(focus).toMatchObject({ activity: 'cards', language: 'sv' });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Show answer' })).toBeEnabled());
    await fireEvent.press(screen.getByRole('button', { name: 'Show answer' }));
    await fireEvent.press(await screen.findByText('Knew It'));
    await fireEvent.press(await screen.findByText('Next card'));
    await screen.findByText('New words studied · 1');
    expect(leave).toHaveBeenCalledWith(focus.owner);
    await fireEvent.press(screen.getByText('Back to Today'));
    mockDatabase.execSync("UPDATE review_state SET dueAt=0 WHERE languageId='sv'");
    await fireEvent.press(await screen.findByLabelText('Review'));
    await fireEvent.press(await screen.findByText('Start review'));
    await screen.findByText('Show answer');
    expect(enter.mock.calls.at(-1)![0]).toMatchObject({ activity: 'review', language: 'sv' });
    const review = enter.mock.calls.at(-1)![0];
    await fireEvent.press(screen.getByLabelText('Close flashcards'));
    await screen.findByText('Leave session');
    expect(leave).toHaveBeenCalledWith(review.owner);
    for (const tab of ['Home', 'Cards']) {
      await fireEvent.press(await screen.findByText('Leave session'));
      await fireEvent.press(await screen.findByLabelText(tab));
      if (tab === 'Cards') await fireEvent.press(await screen.findByLabelText('Today'));
      await fireEvent.press(await screen.findByText('Resume session'));
      await fireEvent.press(await screen.findByText('Resume flashcards'));
      await screen.findByText('Show answer');
      expect(enter.mock.calls.at(-1)![0]).toMatchObject({ activity: 'review', language: 'sv' });
      await fireEvent.press(screen.getByLabelText('Close flashcards'));
    }
  } finally {
    enter.mockRestore();
    leave.mockRestore();
  }
});

it('preserves a filtered Library list and times only its focused authored detail', async () => {
  await AsyncStorage.setItem(
    preferencesKey,
    JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'fi', appearance: 'light' }),
  );
  const store = await openLearningStore(),
    before = databaseRows(),
    enter = jest.spyOn(store.tracker, 'enter'),
    leave = jest.spyOn(store.tracker, 'leave');
  try {
    await renderRouter(routes, { initialUrl: '/library' });
    await fireEvent.press(await screen.findByText('Grammar'));
    const field = await screen.findByLabelText('Search grammar');
    await fireEvent.changeText(field, 'harmony');
    const pattern = grammarEnrichment('fi', 'grammar.vowel-harmony-awareness')!;
    await screen.findByText(pattern.title.en);
    expect(screen.queryByText('Personal pronouns')).toBeNull();
    expect(enter).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText(pattern.title.en));
    await screen.findByText(pattern.description.en);
    expect(enter).toHaveBeenCalledTimes(1);
    const focus = enter.mock.calls[0][0];
    expect(focus).toMatchObject({ language: 'fi', activity: 'library' });
    await fireEvent.press(screen.getByLabelText('Back to Grammar'));
    expect(await screen.findByDisplayValue('harmony')).toBeOnTheScreen();
    expect(leave).toHaveBeenCalledWith(focus.owner);
    expect(databaseRows()).toEqual(before);
    await fireEvent.press(screen.getByLabelText('Clear search'));
    await screen.findByText('Personal pronouns');
  } finally {
    enter.mockRestore();
    leave.mockRestore();
  }
});
it('shows Swedish catalogue forms beside the unchanged authored Library sense', async () => {
  await AsyncStorage.setItem(
    preferencesKey,
    JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'sv', appearance: 'light' }),
  );
  const { course } = await openLearningStore();
  const lessons = [...unitLessons('sv'), ...unitLessons('sv', 'unit.personal-profiles')];
  for (const { lesson } of lessons) walkLesson(course, course.begin('sv', lesson.id));
  await renderRouter(routes, { initialUrl: '/library/category?language=sv&category=vocabulary' });
  await fireEvent.changeText(await screen.findByLabelText('Search vocabulary'), 'ett land');
  await fireEvent.press(await screen.findByLabelText('ett land, country of origin'));
  expect(await screen.findByText('country of origin')).toBeOnTheScreen();
  expect(screen.getByText('CATALOGUE FORMS')).toBeOnTheScreen();
  expect(screen.getByText('Indefinite plural · länder')).toBeOnTheScreen();
  expect(screen.getByText('Definite plural · länderna')).toBeOnTheScreen();
});

it.each([
  ['/reference?language=sv&category=grammar&id=grammar.personal-pronouns-mina-sina', '/library'],
  ['/reference?language=fi&category=grammar&id=unknown', '/library/category'],
  ['/library/category?language=fi&category=foreign', '/library'],
])(
  'recovers a stale reference %s without starting a reading window',
  async (initialUrl, expected) => {
    await AsyncStorage.setItem(
      preferencesKey,
      JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'fi', appearance: 'system' }),
    );
    const enter = jest.spyOn((await openLearningStore()).tracker, 'enter');
    try {
      await renderRouter(routes, { initialUrl });
      await waitFor(() => expect(screen).toHavePathname(expected));
      expect(enter).not.toHaveBeenCalled();
    } finally {
      enter.mockRestore();
    }
  },
);
it('keeps the period, anchor and scope when returning from clipped dates and day detail', async () => {
  await AsyncStorage.setItem(
    preferencesKey,
    JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'fi', appearance: 'light' }),
  );
  const store = await openLearningStore(),
    clock = jest.spyOn(store, 'now').mockImplementation(() => +new Date('2026-11-29T15:00:00'));
  const enter = jest.spyOn(store.tracker, 'enter');
  try {
    mockDatabase.execSync(
      'DELETE FROM study_clock; DELETE FROM study_goal_history; DELETE FROM study_time;',
    );
    const { historyFixture } = require('./history-fixture');
    historyFixture(store.time);
    await renderRouter(routes, { initialUrl: '/progress' });
    await fireEvent.press(await screen.findByText('Learning time'));
    await screen.findByText('3 h 9 min');
    await fireEvent.press(screen.getByText('Month'));
    await screen.findByText('13 h 57 min');
    await fireEvent.press(screen.getByLabelText('Language filter, Both'));
    await fireEvent.press(await screen.findByRole('radio', { name: 'Swedish' }));
    await screen.findByText('5 h 9 min');
    await fireEvent.press(
      screen.getByLabelText(/23–29 November 2026\. Swedish, 1 hour 22 minutes/),
    );
    await fireEvent.press(
      await screen.findByLabelText(/Tuesday 24 November\. Swedish, 21 minutes/),
    );
    await screen.findByText('Target that day · 20 min per language');
    expect(screen.queryByText('Finnish')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Back to Learning time'));
    await screen.findByLabelText(/Tuesday 24 November\. Swedish, 21 minutes/);
    await fireEvent.press(screen.getByLabelText('Back to Learning time'));
    await screen.findByText('5 h 9 min');
    expect(screen.getByRole('tab', { name: 'Month', selected: true })).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('Previous period'));
    await screen.findByText('October 2026');
    expect(enter).not.toHaveBeenCalled();
    expect(JSON.parse((await AsyncStorage.getItem(preferencesKey))!).activeLearningLanguage).toBe(
      'fi',
    );
  } finally {
    clock.mockRestore();
    enter.mockRestore();
  }
});

it.each([
  ['/home', 'Home'],
  ['/review', 'Review'],
  ['/cards/today', 'Today'],
])(
  'returns a completed frozen review to %s and releases only that summary',
  async (initialUrl, label) => {
    await AsyncStorage.setItem(
      preferencesKey,
      JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'fi', appearance: 'light' }),
    );
    const store = await openLearningStore();
    store.enrol('fi', ['vocab.hei']);
    store.start('fi', { kind: 'today' }, 'recognition');
    const learn = store.current('fi')!.id,
      first = store.cards(learn)[0];
    store.present('fi', learn, first);
    store.reveal('fi', learn, first);
    store.rate('fi', learn, first, 'Knew It');
    store.next('fi', learn, first);
    store.dismiss('fi', learn);
    mockDatabase.execSync("UPDATE review_state SET dueAt=0 WHERE languageId='fi'");
    store.startReview('fi');
    const review = store.current('fi')!.id;
    for (const card of store.cards(review)) {
      store.present('fi', review, card);
      store.reveal('fi', review, card);
      store.rate('fi', review, card, 'Knew It');
      store.next('fi', review, card);
    }
    const evidence = mockDatabase.getAllSync('SELECT * FROM ratings');
    await renderRouter(routes, { initialUrl });
    await fireEvent.press(await screen.findByText('View session summary'));
    await screen.findByText('No vocabulary is due now.');
    await fireEvent.press(screen.getByText('Back to ' + label));
    expect(screen).toHavePathname(initialUrl);
    expect(store.current('fi')).toBeUndefined();
    expect(mockDatabase.getAllSync('SELECT * FROM ratings')).toEqual(evidence);
  },
);
it('returns from a reached word to the same Discover query and explicitly adds its canonical item', async () => {
  await AsyncStorage.setItem(
    preferencesKey,
    JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'fi', appearance: 'light' }),
  );
  const store = await openLearningStore();
  store.course.act(store.course.start('fi'), { type: 'continue' });
  await renderRouter(routes, { initialUrl: '/course' });
  await fireEvent.press(await screen.findByLabelText('Course vocabulary, Hello'));
  await screen.findByText('2 words reached in Hello.');
  await fireEvent.changeText(screen.getByLabelText('Search course words'), 'hei');
  await fireEvent.press(await screen.findByText('hei'));
  await screen.findByText('Add to study');
  await fireEvent.press(screen.getByLabelText('Back'));
  expect(await screen.findByDisplayValue('hei')).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('Add hei to Cards'));
  await screen.findByText('In your study words');
  await fireEvent.press(screen.getByText('Back to Course'));
  expect(screen).toHavePathname('/course');
  expect(store.inventory('fi').enrolled.has('vocab.hei')).toBe(true);
  expect(mockDatabase.getAllSync('SELECT * FROM ratings')).toHaveLength(0);
});

it('returns directly opened category, Progress and history pages to their labelled parents', async () => {
  await AsyncStorage.setItem(
    preferencesKey,
    JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'fi', appearance: 'light' }),
  );
  await renderRouter(routes, { initialUrl: '/library/category?language=fi&category=grammar' });
  await fireEvent.press(await screen.findByLabelText('Back to Library'));
  await waitFor(() => expect(screen).toHavePathname('/library'));
  await fireEvent.press(screen.getByLabelText('Course'));
  await fireEvent.press(await screen.findByText('Your progress'));
  await fireEvent.press(await screen.findByText('Learning time'));
  await fireEvent.press(await screen.findByLabelText('Back to Your progress'));
  await waitFor(() => expect(screen).toHavePathname('/progress'));
  await fireEvent.press(screen.getByLabelText('Back to Course'));
  await waitFor(() => expect(screen).toHavePathname('/course'));
});
it('guards a direct People & Things route before Hello completion', async () => {
  await AsyncStorage.setItem(
    preferencesKey,
    JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'fi', appearance: 'light' }),
  );
  const first = unitLessons('fi', 'unit.people-and-things')[0];
  await renderRouter(routes, { initialUrl: '/learn/fi/' + first.lesson.id });
  await screen.findByText('PEOPLE & THINGS · 0 OF 5 LESSONS COMPLETE');
  expect(screen).toHavePathname('/course');
  expect((await openLearningStore()).course.current('fi')).toBeUndefined();
});

it('opens People & Things from the completed Hello summary and returns to its own reached words', async () => {
  await AsyncStorage.setItem(
    preferencesKey,
    JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'fi', appearance: 'light' }),
  );
  const { course } = await openLearningStore();
  const hello = unitLessons('fi');
  for (const u of hello) walkLesson(course, course.begin('fi', u.lesson.id));
  const last = hello.at(-1)!;
  await renderRouter(routes, { initialUrl: '/learn/fi/' + last.lesson.id });
  await screen.findByText('UNIT 1 COMPLETE');
  await fireEvent.press(screen.getByText('Continue to Lesson 2.1'));
  await screen.findByText('Here, there, and already known.');
  await fireEvent.press(screen.getByText('Continue'));
  await fireEvent.press(screen.getByLabelText('Close lesson'));
  await fireEvent.press(await screen.findByText('Save and leave'));
  await fireEvent.press(await screen.findByLabelText('Course vocabulary, People & Things'));
  await screen.findByText('3 words reached in People & Things.');
  expect(screen.queryByLabelText('Add kieli to Cards')).toBeNull();
  await fireEvent.press(screen.getByLabelText('Add tämä to Cards'));
  expect((await openLearningStore()).inventory('fi').enrolled.has('vocab.tama')).toBe(true);
});
it('opens Swedish 2.1 from its original Hello recap and keeps unreached words out of Discover', async () => {
  await AsyncStorage.setItem(
    preferencesKey,
    JSON.stringify({ schemaVersion: 1, activeLearningLanguage: 'sv', appearance: 'light' }),
  );
  const store = await openLearningStore(),
    { course } = store;
  const hello = unitLessons('sv'),
    profile = unitLessons('sv', 'unit.personal-profiles')[0];
  for (const u of hello) walkLesson(course, course.begin('sv', u.lesson.id));
  await renderRouter(routes, { initialUrl: '/learn/sv/' + hello.at(-1)!.lesson.id });
  await screen.findByText('UNIT 1 COMPLETE');
  await fireEvent.press(screen.getByText('Continue to Lesson 2.1'));
  await screen.findByText(
    'Your badge reads Eli. Give your own name with the full naming turn from the first meeting.',
  );
  expect(course.current('sv')?.lessonId).toBe(profile.lesson.id);
  await fireEvent.press(screen.getByLabelText('Close lesson'));
  await fireEvent.press(await screen.findByText('Save and leave'));
  await fireEvent.press(await screen.findByLabelText('Course vocabulary, Who are you?'));
  await screen.findByText('0 words reached in Who are you?');
  expect(screen.queryByLabelText('Add namn to Cards')).toBeNull();
});

it.each(['sv', 'fi'])(
  'guards the Swedish profiles deep link with %s selected before its prerequisite',
  async (language) => {
    await AsyncStorage.setItem(
      preferencesKey,
      JSON.stringify({ schemaVersion: 1, activeLearningLanguage: language, appearance: 'light' }),
    );
    const id = unitLessons('sv', 'unit.personal-profiles')[0].lesson.id;
    await renderRouter(routes, { initialUrl: '/learn/sv/' + id });
    await waitFor(() => expect(screen).toHavePathname('/course'));
    expect((await openLearningStore()).course.current('sv')).toBeUndefined();
  },
);

it('switches app and counterpart languages in Settings without changing the route or learning language', async () => {
  await AsyncStorage.setItem(preferencesKey, JSON.stringify({
    schemaVersion: 1, activeLearningLanguage: 'sv', appearance: 'light',
  }));
  await renderRouter(routes, { initialUrl: '/settings' });
  await screen.findByLabelText('App Language, English');
  const { course } = await openLearningStore();
  await act(() => {
    const draft = walkLesson(course, course.start('sv'), (attempt) =>
      attempt.checkpoint.stepId === 'step.first-meetings.welcome-a-latecomer');
    course.draft(draft, 'Välkommen');
  });
  const lesson = course.current('sv');
  expect(lesson?.checkpoint.draft).toBe('Välkommen');
  await fireEvent.press(screen.getByLabelText('App Language, English'));
  await fireEvent.press(await screen.findByRole('radio', { name: 'Suomi' }));
  await screen.findByLabelText('Sovelluksen kieli, Suomi');
  expect(screen).toHavePathname('/settings');
  expect(screen.getByText('Tällä kurssilla automaattinen valinta on Suomi.')).toBeOnTheScreen();
  await fireEvent.press(await screen.findByLabelText('Käännöskieli, Automaattinen'));
  await fireEvent.press(await screen.findByRole('radio', { name: 'Svenska' }));
  await screen.findByText('Kurssin käännöskieli: English.');
  expect(course.current('sv')).toEqual(lesson);
  const saved = JSON.parse((await AsyncStorage.getItem(preferencesKey))!);
  expect(saved).toMatchObject({
    activeLearningLanguage: 'sv', appearance: 'light', appLocale: 'fi', translationLanguage: 'sv',
  });
});

it.each([
  ['fi', 'lesson.where-are-you.location-review', 'ex.where-are-you.location-review.final-in-shop', 'Saying where something is'],
  ['sv', 'lesson.daily-timetable.lead-with-the-time', 'ex.daily-timetable.type-a-new-time-led-entry', 'Putting time first'],
] as const)('preserves the %s written exercise through contextual grammar disclosure and reference navigation', async (language, lessonId, exerciseId, title) => {
  await AsyncStorage.setItem(preferencesKey, JSON.stringify({
    schemaVersion: 1, activeLearningLanguage: language, appearance: 'light', appLocale: 'en', translationLanguage: 'en',
  }));
  const { course } = await openLearningStore();
  const lessons = courseLessons(language);
  const target = lessons.findIndex((u) => u.lesson.id === lessonId);
  for (const { lesson } of lessons.slice(0, target)) walkLesson(course, course.begin(language, lesson.id));
  const lesson = lessons[target].lesson;
  const exercise = lesson.exercises.find((e) => e.id === exerciseId)!;
  const attempt = walkLesson(course, course.begin(language, lessonId), ({ checkpoint }) =>
    exerciseAt(lesson, checkpoint.stepId, checkpoint.child, checkpoint.variant)?.id === exerciseId);
  const current = () => course.current(language, lessonId)!;
  await renderRouter(routes, { initialUrl: '/learn/' + language + '/' + lessonId });
  const control = await screen.findByLabelText('Grammar help');
  expect(control.props.accessibilityState.expanded).toBe(false);
  expect(current().checkpoint.grammarHelp).toBeUndefined();
  await fireEvent.changeText(screen.getByLabelText('Your answer'), 'partial');
  await fireEvent.press(control);
  expect(screen.getByLabelText('Grammar help').props.accessibilityState.expanded).toBe(true);
  expect(current().checkpoint.grammarHelp).toBe('hint');
  expect(screen.getByLabelText('Your answer').props.value).toBe('partial');
  await fireEvent.press(screen.getByLabelText('Grammar help'));
  expect(screen.getByLabelText('Grammar help').props.accessibilityState.expanded).toBe(false);
  expect(current().checkpoint.grammarHelp).toBe('hint');
  await fireEvent.press(screen.getByLabelText('Grammar help'));
  await fireEvent.press(screen.getByLabelText('Learn more: ' + title));
  await screen.findByText(title);
  await waitFor(() => expect(screen).toHavePathname('/reference'));
  expect(current().checkpoint).toMatchObject({ draft: 'partial', grammarHelp: 'reference' });
  await browseGrammarComparisonAndBack(language);
  await fireEvent.press(screen.getByLabelText('Back to Lesson'));
  await waitFor(() => expect(screen).toHavePathname('/learn/' + language + '/' + lessonId));
  expect(current().id).toBe(attempt.id);
  expect(current().sequence).toBe(attempt.sequence);
  expect(screen.getByLabelText('Your answer').props.value).toBe('partial');
  await fireEvent.changeText(screen.getByLabelText('Your answer'), exercise.accepted[0]);
  await fireEvent.press(screen.getByText('Check answer'));
  await waitFor(() => expect(current().checkpoint.pending).toBe(true));
  expect(course.latest(current(), exerciseId)?.outcome).toMatchObject({ classification: 'accepted', assisted: true });
  expect(screen.getByText('You used grammar help on this turn.')).toBeOnTheScreen();
  expect(mockDatabase.getAllSync('SELECT id FROM lesson_attempts WHERE lessonId=?', lessonId)).toHaveLength(1);
});

it.each([
  ['fi', 'lesson.where-are-you.saying-in', 'step.where-are-you.saying-in.inessive', 'Saying where something is'],
  ['sv', 'lesson.daily-timetable.lead-with-the-time', 'step.daily-timetable.time-takes-one-place', 'Putting time first'],
] as const)('renders %s explicit grammar teaching and returns from its reference without recording assistance', async (language, lessonId, stepId, title) => {
  await AsyncStorage.setItem(preferencesKey, JSON.stringify({
    schemaVersion: 1, activeLearningLanguage: language, appearance: 'light', appLocale: 'en', translationLanguage: 'en',
  }));
  const { course } = await openLearningStore();
  const lessons = courseLessons(language);
  const target = lessons.findIndex((u) => u.lesson.id === lessonId);
  expect(target).toBeGreaterThan(0);
  for (const { lesson } of lessons.slice(0, target)) walkLesson(course, course.begin(language, lesson.id));
  const lesson = lessons[target].lesson;
  const attempt = walkLesson(course, course.begin(language, lessonId), ({ checkpoint }) => checkpoint.stepId === stepId);
  const current = () => course.current(language, lessonId)!;
  const before = current();
  const encountersBefore = mockDatabase.getAllSync('SELECT * FROM course_encounters WHERE lessonId=?', lessonId);
  await renderRouter(routes, { initialUrl: '/learn/' + language + '/' + lessonId });
  await screen.findByText(title);
  if (language === 'fi') {
    expect(screen.getByLabelText('talossa')).toBeOnTheScreen();
    expect(screen.getByText('Ending: ssa')).toBeOnTheScreen();
  } else {
    expect(screen.getAllByText('2 · Finite verb')).toHaveLength(2);
    expect(screen.getByText('Klockan åtta')).toBeOnTheScreen();
  }
  expect(screen.queryByLabelText('Grammar help')).toBeNull();
  await fireEvent.press(screen.getByLabelText('Learn more: ' + title));
  await waitFor(() => expect(screen).toHavePathname('/reference'));
  await browseGrammarComparisonAndBack(language);
  await fireEvent.press(screen.getByLabelText('Back to Lesson'));
  await waitFor(() => expect(screen).toHavePathname('/learn/' + language + '/' + lessonId));
  expect(current()).toEqual(before);
  expect(mockDatabase.getAllSync('SELECT * FROM course_encounters WHERE lessonId=?', lessonId)).toEqual(encountersBefore);
  await fireEvent.press(screen.getByText('Continue'));
  await waitFor(() => expect(current().checkpoint.stepId).not.toBe(stepId));
  expect(current().id).toBe(attempt.id);
  expect(current().checkpoint.grammarHelp).toBeUndefined();
  expect(current().checkpoint.acknowledged).toContain(stepId);
  const next = walkLesson(course, current(), ({ checkpoint }) =>
    !!exerciseAt(lesson, checkpoint.stepId, checkpoint.child, checkpoint.variant));
  expect(next.checkpoint.grammarHelp).toBeUndefined();
});

it.each([
  ['sv', 'lesson.daily-timetable.lead-with-the-time', 'ex.daily-timetable.file-her-start', 'Klockan sju hon börjar', 'Verb-second word order'],
  ['sv', 'lesson.leisure-plans.describe-an-option', 'ex.leisure-plans.describe-the-ett-word', 'roligt', 'Adjective agreement'],
] as const)('preserves the recorded feedback and outcome when opening its %s grammar reference', async (language, lessonId, exerciseId, raw, title) => {
  await AsyncStorage.setItem(preferencesKey, JSON.stringify({
    schemaVersion: 1, activeLearningLanguage: language, appearance: 'light', appLocale: 'en', translationLanguage: 'en',
  }));
  const { course } = await openLearningStore();
  const lessons = courseLessons(language);
  const target = lessons.findIndex((u) => u.lesson.id === lessonId);
  for (const { lesson } of lessons.slice(0, target)) walkLesson(course, course.begin(language, lesson.id));
  const lesson = lessons[target].lesson;
  const exercise = lesson.exercises.find((e) => e.id === exerciseId)!;
  const start = walkLesson(course, course.begin(language, lessonId), ({ checkpoint }) =>
    exerciseAt(lesson, checkpoint.stepId, checkpoint.child, checkpoint.variant)?.id === exerciseId);
  course.act(start, { type: 'submit', raw });
  const current = () => course.current(language, lessonId)!;
  const before = current();
  const receipt = course.latest(before, exerciseId)!;
  expect(receipt.raw).toBe(raw);
  expect(before.checkpoint.pending).toBe(true);
  const records = mockDatabase.getAllSync('SELECT * FROM course_submissions WHERE attemptId=?', start.id);
  await renderRouter(routes, { initialUrl: '/learn/' + language + '/' + lessonId });
  if (receipt.outcome.classification === 'accepted') {
    await fireEvent.press(await screen.findByLabelText('Why this works'));
  }
  await fireEvent.press(await screen.findByLabelText('Learn more: ' + title));
  await waitFor(() => expect(screen).toHavePathname('/reference'));
  if (title === 'Verb-second word order') await browseGrammarComparisonAndBack(language);
  await fireEvent.press(screen.getByLabelText('Back to Lesson'));
  await waitFor(() => expect(screen).toHavePathname('/learn/' + language + '/' + lessonId));
  expect(current()).toEqual(before);
  expect(course.latest(current(), exerciseId)).toEqual(receipt);
  expect(mockDatabase.getAllSync('SELECT * FROM course_submissions WHERE attemptId=?', start.id)).toEqual(records);
  if (receipt.outcome.canRetry) {
    await fireEvent.press(screen.getByText('Try again'));
    await waitFor(() => expect(current().checkpoint.pending).toBe(false));
    await fireEvent.changeText(screen.getByLabelText('Your answer'), exercise.accepted[0]);
    await fireEvent.press(screen.getByText('Check answer'));
    await waitFor(() => expect(current().checkpoint.pending).toBe(true));
    expect(course.latest(current(), exerciseId)?.outcome).toMatchObject({ classification: 'accepted', assisted: true });
  }
});

async function browseGrammarComparisonAndBack(language: 'fi' | 'sv') {
  const comparison = language === 'fi' ? 'Location and direction' : 'Subject first or time first?';
  await fireEvent.press(await screen.findByText('Compare: ' + comparison));
  await screen.findByText(comparison);
  const id = language === 'fi' ? 'grammar.fi-ext-housing.inner-triplets' : 'grammar.subject-first-routine';
  const related = authoredReference(referenceIndex(language, [], new Set()).find((r) => r.id === id)!, 'en', 'en');
  await fireEvent.press(await screen.findByText(related.grammar?.title.en ?? related.title));
  await screen.findByLabelText('Back to Grammar');
  await fireEvent.press(screen.getByLabelText('Back to Grammar'));
  await screen.findByText(comparison);
  await fireEvent.press(screen.getByLabelText('Back to Grammar'));
  await screen.findByLabelText('Back to Lesson');
}

it('combines grammar filters and search and returns to the same selection after browsing a reference', async () => {
  await AsyncStorage.setItem(preferencesKey, JSON.stringify({
    schemaVersion: 1, activeLearningLanguage: 'fi', appearance: 'light', appLocale: 'en', translationLanguage: 'en',
  }));
  await renderRouter(routes, { initialUrl: '/library/category?language=fi&category=grammar' });
  await fireEvent.press(await screen.findByLabelText('Introduced'));
  await screen.findByText('No concepts introduced yet. You can explore all concepts.');
  await fireEvent.press(screen.getByLabelText('Not yet introduced'));
  await fireEvent.changeText(screen.getByLabelText('Search grammar'), 'inessive');
  await fireEvent.press(await screen.findByText('Saying where something is'));
  await screen.findByText('Common mistakes');
  expect(screen.getByText('Covered in')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Compare: Location and direction'));
  await screen.findByText('Location and direction');
  expect(screen.getByLabelText('kauppaan')).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('Back to Grammar'));
  await screen.findByText('Saying where something is');
  await fireEvent.press(screen.getByLabelText('Back to Grammar'));
  await screen.findByDisplayValue('inessive');
  expect(screen.getByLabelText('Not yet introduced').props.accessibilityState.selected).toBe(true);
  expect(mockDatabase.getAllSync('SELECT * FROM course_encounters')).toEqual([]);
  expect(mockDatabase.getAllSync('SELECT * FROM course_submissions')).toEqual([]);
});

it('opens real concept practice, preserves written drafts and nested review-origin references, and resumes without replacing a session', async () => {
  await AsyncStorage.setItem(preferencesKey, JSON.stringify({
    schemaVersion: 1, activeLearningLanguage: 'sv', appearance: 'light', appLocale: 'en', translationLanguage: 'en',
  }));
  const store = await openLearningStore();
  const units = courseLessons('sv');
  const end = units.findIndex((u) => u.lesson.id === 'lesson.daily-timetable.lead-with-the-time');
  for (const { lesson } of units.slice(0, end + 1)) walkLesson(store.course, store.course.begin('sv', lesson.id));
  await renderRouter(routes, { initialUrl: '/reference?language=sv&category=grammar&id=grammar.time-first-main-clause' });
  await fireEvent.press(await screen.findByText('Practise this pattern'));
  await waitFor(() => expect(screen).toHavePathname('/grammar-practice'));
  const current = () => store.grammarReview.current('sv')!;
  const started = current();
  expect(started.turns).toHaveLength(2);
  expect(screen.getByText('Check answer').parent).toBeDefined();
  await fireEvent.changeText(screen.getByLabelText('Your answer'), 'Klockan sju hon börjar');
  await fireEvent.press(screen.getByText('Check answer'));
  await screen.findByText('Verb-second word order');
  const before = current();
  await fireEvent.press(await screen.findByLabelText('Learn more: Verb-second word order'));
  await fireEvent.press(await screen.findByText('Compare: Subject first or time first?'));
  await screen.findByText('Subject first or time first?');
  await fireEvent.press(screen.getByLabelText('Back to Grammar'));
  await fireEvent.press(await screen.findByLabelText('Back to Grammar practice'));
  await waitFor(() => expect(screen).toHavePathname('/grammar-practice'));
  expect(current()).toEqual(before);
  await fireEvent.press(screen.getByText('Continue'));
  await screen.findByLabelText('Your answer');
  await fireEvent.changeText(screen.getByLabelText('Your answer'), 'Klockan nio');
  await fireEvent.press(screen.getByLabelText('Grammar help'));
  expect(current().turns[1].help).toBe('hint');
  await fireEvent.press(screen.getByLabelText('Close'));
  await waitFor(() => expect(screen).toHavePathname('/reference'));
  await fireEvent.press(await screen.findByText('Resume grammar practice'));
  await waitFor(() => expect(screen).toHavePathname('/grammar-practice'));
  expect(current().id).toBe(started.id);
  expect(screen.getByLabelText('Your answer').props.value).toBe('Klockan nio');
  expect(current().turns[1].help).toBe('hint');
});

it('teaches a source, preserves the supported draft through a related reference and unlocks exact form practice', async () => {
  await AsyncStorage.setItem(preferencesKey, JSON.stringify({
    schemaVersion: 1, activeLearningLanguage: 'fi', appearance: 'dark', appLocale: 'en', translationLanguage: 'sv',
  }));
  const { course, grammarReview } = await openLearningStore();
  const id = 'lesson.fi-ext-housing.say-from-and-to';
  const scope = { kind: 'concept', id: 'grammar.fi-ext-housing.inner-triplets' } as const;
  const lessons = courseLessons('fi');
  for (const { lesson } of lessons) {
    if (lesson.id === id) break;
    walkLesson(course, course.begin('fi', lesson.id));
  }
  const lesson = lessons.find(u => u.lesson.id === id)!.lesson;
  const current = () => course.current('fi', id)!;
  const start = walkLesson(course, course.begin('fi', id, { counterpart: 'sv' }),
    a => a.checkpoint.stepId.endsWith('.route-roles'));
  await renderRouter(routes, { initialUrl: '/learn/fi/' + id });
  await screen.findByLabelText('kaupassa');
  expect(screen.getByText('Stem change: pp → p')).toBeOnTheScreen();
  expect(screen.getByText('i butiken')).toBeOnTheScreen();
  expect(grammarReview.candidates('fi', scope)).toEqual([]);
  const exercise = 'ex.fi-ext-housing.say-from-and-to.write-a-source';
  await act(async () => {
    walkLesson(course, start, ({ checkpoint: cp }) => exerciseAt(lesson, cp.stepId, cp.child)?.id === exercise);
  });
  await fireEvent.changeText(await screen.findByLabelText('Your answer'), 'Tulen kirjastoon.');
  await fireEvent.press(screen.getByLabelText('Grammar help'));
  await fireEvent.press(await screen.findByLabelText('Learn more: Location, source and destination'));
  await fireEvent.press(await screen.findByText('Compare: Location and direction'));
  await fireEvent.press(await screen.findByLabelText('Back to Grammar'));
  await fireEvent.press(await screen.findByLabelText('Back to Lesson'));
  expect((await screen.findByLabelText('Your answer')).props.value).toBe('Tulen kirjastoon.');
  await fireEvent.press(screen.getByText('Check answer'));
  await screen.findByText('Tulen kirjastosta.');
  expect(course.latest(current(), exercise)?.outcome).toMatchObject({ classification: 'near', assisted: true });
  await fireEvent.press(screen.getByText('Try again'));
  await fireEvent.changeText(await screen.findByLabelText('Your answer'), 'Tulen kirjastosta.');
  await fireEvent.press(screen.getByText('Check answer'));
  expect(course.latest(current(), exercise)?.outcome).toMatchObject({ classification: 'accepted', modality: 'supported_production' });
  await act(async () => { walkLesson(course, current()); });
  expect(grammarReview.candidates('fi', scope).map(c => c.admission.exercise.scoredForm)).toContain('kirjastossa');
}, 30000);

it('reveals a complete Finnish frame in Swedish and records a supported review retry', async () => {
  await AsyncStorage.setItem(preferencesKey, JSON.stringify({
    schemaVersion: 1, activeLearningLanguage: 'fi', appearance: 'dark', appLocale: 'sv', translationLanguage: 'sv',
  }));
  const { course, grammarReview } = await openLearningStore();
  for (const { lesson } of courseLessons('fi')) {
    walkLesson(course, course.begin('fi', lesson.id));
    if (lesson.id === 'lesson.fi-ext-verbs.ask-and-negate') break;
  }
  const session = grammarReview.start('fi', { kind: 'concept', id: 'grammar.fi-ext-verbs.present-negatives' });
  await renderRouter(routes, { initialUrl: '/grammar-practice?language=fi&id=' + session.id });
  await screen.findByText('Skriv den nekande verbfras som saknas.');
  expect(screen.queryByText('Me emme puhu suomea.')).toBeNull();
  const { t } = translator('sv');
  await fireEvent.press(screen.getByText(t('cards.iMNotSureYet')));
  await screen.findByText('Me emme puhu suomea.');
  expect(screen.queryByText(t('grammar.compareModel'))).toBeNull();
  await fireEvent.press(screen.getByText(t('action.retry')));
  await fireEvent.changeText(await screen.findByLabelText(t('cards.yourAnswer')), 'emme puhu');
  await fireEvent.press(screen.getByText(t('cards.checkAnswer')));
  expect(grammarReview.receipts('fi').map(r => r.outcome.modality)).toEqual(['supported_production', 'supported_production']);
  await fireEvent.press(await screen.findByLabelText(t('grammar.whyWorks')));
  expect(screen.getByText('Emme ota kahvia.')).toBeOnTheScreen();
}, 30000);
