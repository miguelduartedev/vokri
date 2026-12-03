import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openingUnit } from '@/domain/course';
import {
  beginMatch,
  compatiblePair,
  matchOpening,
  type MatchPair,
  type MatchRound,
} from '@/domain/learning/word-match';
import { hour } from '@/domain/learning/review';
import { recordExposure } from '@/learning/review-state';
import { blankDraft } from '@/domain/learning/personal';
import { getVocabulary } from '@/domain/vocabulary/registry';
import { migrateLearning } from '@/learning/database';
import { inspectWordMatch } from '@/learning/word-match-store';
import { LearningStore } from '@/learning/store';
import { inventory, cardsTables, courseTables, walkLesson } from './course-fixture';
import { testDatabase } from './learning-db';

let directory: string;
let file: string;
let db: ReturnType<typeof testDatabase>;
let store: LearningStore;

function open() {
  db = testDatabase(file);
  migrateLearning(db);
  store = new LearningStore(db, () => true);
}
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'vokri-word-match-'));
  file = join(directory, 'learning.db');
  open();
});
afterEach(() => {
  db.closeSync();
  rmSync(directory, { recursive: true, force: true });
});

const personal = { source: 'personal', size: 10 } as const;
const fixtures: [string, string][] = [
  ['lintu', 'bird'],
  ['meri', 'sea'],
  ['pelto', 'field'],
  ['joki', 'river'],
  ['hame', 'skirt'],
  ['ikkuna', 'window'],
  ['saari', 'island'],
];
const id = (n: number) => 'personal:' + String(n).padStart(32, '0');
function add(
  n: number,
  entry: [string, string],
  language: 'fi' | 'sv' = 'fi',
  type = blankDraft.type,
) {
  store.saveEntry(language, id(n), {
    ...blankDraft,
    type,
    displayForm: entry[0],
    english: entry[1],
  });
}
function seed() {
  fixtures.forEach((entry, i) => add(i, entry));
}
function select(round: MatchRound, side: 'left' | 'right', pair: number) {
  return store.wordMatch.act(round, {
    type: 'tap',
    tile: { side, slot: round.checkpoint[side].indexOf(pair), pair },
  });
}
function solve(round: MatchRound) {
  const pair =
    round.checkpoint.selected?.pair ?? round.checkpoint.left.find((entry) => entry !== null)!;
  const left = round.checkpoint.selected ? round : select(round, 'left', pair)!;
  return select(left, left.checkpoint.selected!.side === 'left' ? 'right' : 'left', pair)!;
}
function finish(round: MatchRound) {
  while (round.checkpoint.phase !== 'summary') {
    round = store.wordMatch.act(solve(round), { type: 'settle' })!;
  }
  return round;
}

it('uses formal encounters and successful first-pass evidence as distinct, language-scoped sources', () => {
  const [unseen, almost, learned] = ['sauna', 'musiikki', 'auto'].map(
    (displayForm) => getVocabulary('fi').find((word) => word.displayForm === displayForm)!.wordId,
  );
  store.enrol('fi', [unseen, almost, learned]);
  const pool = (language: 'fi' | 'sv' = 'fi') =>
    store.wordMatch.pool(language, { source: 'learned' });
  expect(pool()).toHaveLength(0);
  for (const [wordId, rating] of [
    [almost, 'Almost'],
    [learned, 'Knew It'],
  ] as const) {
    store.start('fi', { kind: 'word', id: wordId }, 'recognition', [wordId]);
    const session = store.current('fi')!;
    const [card] = store.cards(session.id);
    store.present('fi', session.id, card);
    store.reveal('fi', session.id, card);
    expect(pool().some((pair) => pair.wordId === wordId)).toBe(false);
    store.rate('fi', session.id, card, rating);
    store.next('fi', session.id, card);
    if (store.current('fi')?.phase === 'offer') store.chooseRevisit('fi', session.id, false);
    store.dismiss('fi', session.id);
  }
  expect(pool().map(({ wordId }) => wordId)).toEqual([learned]);
  for (const language of ['fi', 'sv'] as const)
    walkLesson(store.course, store.course.start(language));
  const unitId = openingUnit('fi').unitId;
  const unit = store.wordMatch.pool('fi', { source: 'unit', unitId });
  expect(unit).toEqual(
    expect.arrayContaining([
      { wordId: 'vocab.hei', target: 'hei', english: 'hi or hello on arrival' },
    ]),
  );
  expect(
    compatiblePair(
      unit.find((pair) => pair.wordId === 'vocab.hei')!,
      unit.find((pair) => pair.wordId === 'vocab.moi')!,
    ),
  ).toBe(false);
  expect(
    compatiblePair(
      unit.find((pair) => pair.wordId === 'vocab.nakemiin')!,
      unit.find((pair) => pair.wordId === 'vocab.moi')!,
    ),
  ).toBe(false);
  expect(unit.some(({ wordId }) => wordId === learned)).toBe(false);
  expect(store.wordMatch.pool('fi', { source: 'unit', unitId: 'unit.getting-around' })).toEqual([]);
  expect(pool('sv').length).toBeGreaterThan(0);
  expect(pool('sv').some(({ wordId }) => wordId === learned)).toBe(false);
  expect(pool().some(({ wordId }) => wordId === almost)).toBe(false);
});

it('admits short personal phrases, deduplicates equivalent meanings and defers ambiguous simultaneous pairs', () => {
  add(0, ['store', 'shop or store'], 'sv');
  add(1, ['butik', 'store'], 'sv');
  add(2, ['bok', 'book'], 'sv');
  add(3, ['katt', 'cat'], 'sv');
  add(4, ['god morgon', 'good morning'], 'sv', 'Phrase');
  add(5, ['God morgon', 'GOOD MORNING'], 'sv', 'Phrase');
  add(6, ['Jag går hem.', 'I am going home.'], 'sv', 'Sentence');
  add(7, ['bok', 'volume'], 'sv');
  const pool = store.wordMatch.pool('sv', { source: 'combined' });
  expect(pool.map(({ wordId }) => wordId)).toEqual([0, 1, 2, 3, 4, 7].map(id));
  expect(store.wordMatch.pool('fi', { source: 'personal' })).toEqual([]);
  expect(compatiblePair(pool[0], pool[1])).toBe(false);
  expect(compatiblePair(pool[2], pool[5])).toBe(false);
  const started = store.wordMatch.start('sv', personal)!;
  expect(started.deck.pairs).toHaveLength(6);
  inspectWordMatch(db);
  expect(finish(started).checkpoint.matched).toHaveLength(6);
  inspectWordMatch(db);
});

it('recovers the frozen labels of a Swedish deck built before catalogue enrichment', () => {
  const pairs: MatchPair[] = [
    { wordId: 'sv-resa-964d6699', target: 'resa', english: 'to travel; trip' },
    { wordId: 'sv-gifta-00135fe4', target: 'gifta', english: 'to marry; married (plural)' },
    { wordId: 'sv-bok-9992bfa7', target: 'en bok', english: 'book' },
    { wordId: 'sv-hus-a331d508', target: 'ett hus', english: 'house' },
  ];
  const started = beginMatch(pairs, { source: 'learned', size: 10 }, () => 0.6)!;
  const roundId = 'c'.repeat(32);
  db.runSync(
    'INSERT INTO word_match (languageId,id,revision,deck,checkpoint) VALUES (?,?,?,?,?)',
    'sv', roundId, 0, JSON.stringify(started.deck), JSON.stringify(started.checkpoint),
  );
  inspectWordMatch(db);
  db.closeSync();
  open();
  const resumed = store.wordMatch.current('sv')!;
  expect(resumed.id).toBe(roundId);
  expect(resumed.deck.pairs).toEqual(expect.arrayContaining(pairs));
  expect(finish(resumed).checkpoint.matched).toHaveLength(4);
  expect(store.today('sv').due).toEqual([]);
});

it('keeps Finnish deck labels frozen through a catalogue key or glossary correction', () => {
  const pairs: MatchPair[] = [
    { wordId: 'vocab.karsi', target: 'karsi', english: 'pen; enclosure' },
    { wordId: 'vocab.tosi', target: 'tosi', english: 'really; true' },
    { wordId: 'vocab.kauppa', target: 'kauppa', english: 'shop; store' },
    { wordId: 'vocab.haluta', target: 'haluta', english: 'to want' },
  ];
  const started = beginMatch(pairs, { source: 'learned', size: 10 }, () => 0.6)!;
  const roundId = 'c'.repeat(32);
  db.runSync(
    'INSERT INTO word_match (languageId,id,revision,deck,checkpoint) VALUES (?,?,?,?,?)',
    'fi', roundId, 0, JSON.stringify(started.deck), JSON.stringify(started.checkpoint),
  );
  inspectWordMatch(db);
  db.closeSync();
  open();
  const resumed = store.wordMatch.current('fi')!;
  expect(resumed.id).toBe(roundId);
  expect(resumed.deck.pairs).toEqual(expect.arrayContaining(pairs));
  expect(finish(resumed).checkpoint.matched).toHaveLength(4);
  expect(store.today('fi').due).toEqual([]);
});

it('requires four simultaneously eligible pairs and shuffles both columns independently', () => {
  const pool = fixtures.map(
    ([target, english], i): MatchPair => ({ wordId: id(i), target, english }),
  );
  expect(matchOpening(pool.map((pair) => ({ ...pair, english: 'one meaning' })))).toBeUndefined();
  const randomValues = [...Array(6).fill(0.9), ...Array(3).fill(0), ...Array(3).fill(0.9)];
  const result = beginMatch(pool, personal, () => randomValues.shift()!)!;
  expect(result.checkpoint.left).not.toEqual(result.checkpoint.right);
  expect(new Set(result.checkpoint.left)).toEqual(new Set(result.checkpoint.right));
  expect(result.deck.pairs).toHaveLength(7);
});

it('recovers selection and pending correct feedback without double-counting or moving unmatched tiles', () => {
  seed();
  const round = store.wordMatch.start('fi', personal)!;
  const pair = round.checkpoint.right[0]!;
  const selected = select(round, 'right', pair)!;
  db.closeSync();
  open();
  expect(store.wordMatch.current('fi')).toEqual(selected);
  db.execSync(
    "CREATE TEMP TRIGGER fail_match BEFORE UPDATE ON word_match BEGIN SELECT RAISE(ABORT,'cannot write'); END;",
  );
  expect(() => select(selected, 'left', pair)).toThrow('cannot write');
  expect(store.wordMatch.current('fi')).toEqual(selected);
  db.execSync('DROP TRIGGER fail_match');
  const pending = select(selected, 'left', pair)!;
  expect(select(selected, 'left', pair)).toBeUndefined();
  expect(select(pending, 'left', pair)).toBeUndefined();
  expect(pending.checkpoint.matched).toEqual([pair]);
  inspectWordMatch(db);
  db.closeSync();
  open();
  expect(store.wordMatch.current('fi')).toEqual(pending);
  const settled = store.wordMatch.act(pending, { type: 'settle' })!;
  expect(store.wordMatch.act(pending, { type: 'settle' })).toBeUndefined();
  for (const side of ['left', 'right'] as const) {
    expect(settled.checkpoint[side]).toEqual(
      round.checkpoint[side].map((id) => (id === pair ? 4 : id)),
    );
  }
  expect(settled.checkpoint.matched).toEqual([pair]);
  inspectWordMatch(db);
});

it.each(['learn_new', 'review_due'] as const)(
  'keeps repeat and revisit results separate from an active %s session and its schedules',
  (mode) => {
    seed();
    store.course.start('fi');
    const [word, next] = getVocabulary('fi').map(({ wordId }) => wordId);
    store.enrol('fi', [word, next]);
    store.start('fi', { kind: 'word', id: word }, 'recognition', [word]);
    const first = store.current('fi')!;
    const [card] = store.cards(first.id);
    store.present('fi', first.id, card);
    store.reveal('fi', first.id, card);
    expect(store.rate('fi', first.id, card, 'Knew It')).toBe(true);
    store.next('fi', first.id, card);
    store.dismiss('fi', first.id);
    if (mode === 'review_due') {
      recordExposure(
        db,
        { languageId: 'fi', wordId: next, direction: 'recognition' },
        store.now() - 10 * hour,
      );
      store.startReview('fi');
    } else store.start('fi', { kind: 'word', id: next }, 'recognition', [next]);
    expect(store.current('fi')?.mode).toBe(mode);
    expect(db.getAllSync('SELECT * FROM review_state').length).toBeGreaterThan(0);
    const tables = [...cardsTables, ...courseTables, 'contextual_review'];
    const original = inventory(db, tables);
    const due = store.today('fi');
    const initial = store.wordMatch.start('fi', personal)!;
    const [a, b] = initial.checkpoint.left as number[];
    const selected = select(initial, 'left', a)!;
    const wrong = select(selected, 'right', b)!;
    expect(wrong.checkpoint).toMatchObject({
      matched: [],
      missed: [a, b],
      selected: selected.checkpoint.selected,
      feedback: { kind: 'incorrect' },
    });
    const corrected = select(wrong, 'right', a)!;
    expect(corrected.checkpoint.matched).toEqual([a]);
    const completed = finish(store.wordMatch.act(corrected, { type: 'settle' })!);
    const revisit = store.wordMatch.act(completed, { type: 'revisit' })!;
    expect(revisit.checkpoint.revisit?.queue).toHaveLength(2);
    const revisited = finish(revisit);
    expect(revisited.checkpoint.matched).toHaveLength(7);
    expect(revisited.checkpoint.revisit?.matched).toHaveLength(2);
    expect(store.wordMatch.act(revisited, { type: 'revisit' })).toBeUndefined();
    let end = revisited;
    for (let i = 0; i < 4; i++) end = finish(store.wordMatch.start('fi', personal, end)!);
    expect(store.wordMatch.act(end, { type: 'done' })?.checkpoint.dismissed).toBe(true);
    expect(inventory(db, tables)).toEqual(original);
    expect(store.today('fi')).toEqual(due);
    inspectWordMatch(db);
  },
);

it('skips an archived or changed unfinished personal occurrence without erasing its completed history', () => {
  seed();
  const initial = store.wordMatch.start('fi', personal)!;
  const settled = store.wordMatch.act(solve(initial), { type: 'settle' })!;
  const [matched] = settled.checkpoint.matched;
  const pair = settled.checkpoint.left.find((i) => i !== null)!;
  const existing = store.personal('fi', settled.deck.pairs[pair].wordId)!;
  store.saveEntry(
    'fi',
    existing.wordId,
    { ...existing, english: 'revised' },
    { original: existing },
  );
  store.archiveEntry('fi', settled.deck.pairs[matched].wordId);
  const reconciled = store.wordMatch.act(settled, { type: 'reconcile' })!;
  expect(reconciled.checkpoint.skipped).toEqual([pair]);
  expect(reconciled.checkpoint.matched).toEqual([matched]);
  expect(reconciled.checkpoint.left).not.toContain(pair);
  expect(finish(reconciled).checkpoint.matched).toHaveLength(6);
  inspectWordMatch(db);
});

it.each([10, 20, 'all'] as const)('freezes the chosen %s round size', (size) => {
  const available = Array.from({ length: 23 }, (_, i) =>
    ({ wordId: id(i), target: 'word ' + i, english: 'meaning ' + i }));
  const round = beginMatch(available, { source: 'personal', size }, () => 0.6)!;
  expect(round.deck.pairs).toHaveLength(size === 'all' ? 23 : size);
  expect(new Set(round.deck.pairs.map(({ wordId }) => wordId)).size).toBe(round.deck.pairs.length);
});

it('freezes available translated meanings for a newly started round and preserves personal text', () => {
  const language = 'sv';
  const wordId = 'sv-bok-9992bfa7';
  const config = { source: 'combined', size: 10 } as const;
  store.enrol(language, [wordId]);
  store.start(language, { kind: 'word', id: wordId }, 'recognition', [wordId]);
  const session = store.current(language)!;
  const [card] = store.cards(session.id);
  store.present(language, session.id, card);
  store.reveal(language, session.id, card);
  store.rate(language, session.id, card, 'Knew It');
  store.next(language, session.id, card);
  store.dismiss(language, session.id);
  ([['vind', 'wind'], ['tak', 'roof'], ['dörr', 'door']] as const)
    .forEach(([target, meaning], i) => add(i, [target, meaning], language));

  expect(store.wordMatch.pool(language, config, 'en').find((pair) => pair.wordId === wordId))
    .not.toHaveProperty('translation');
  const round = store.wordMatch.start(language, config, undefined, () => 0.1, 'fi')!;
  expect(round.deck.pairs.find((pair) => pair.wordId === wordId))
    .toMatchObject({ english: 'book', translation: { locale: 'fi', text: 'kirja' } });
  expect(round.deck.pairs.filter((pair) => pair.personalRevision).every((pair) => !pair.translation))
    .toBe(true);
  db.closeSync();
  open();
  expect(store.wordMatch.current(language)).toEqual(round);
  expect(store.wordMatch.pool(language, config, 'en').find((pair) => pair.wordId === wordId))
    .not.toHaveProperty('translation');
  expect(store.wordMatch.current(language)).toEqual(round);
  expect(() => inspectWordMatch(db)).not.toThrow();
});
