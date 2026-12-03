import { courseUnits, openingUnit, resolveLesson, introductionForms } from '../domain/course';
import {
  beginMatch,
  beginMatchRevisit,
  compatiblePair,
  deduplicatePairs,
  matchCheckpointSchema,
  matchConfigSchema,
  matchDeckSchema,
  matchLabels,
  removeStalePairs,
  settleMatch,
  tapMatch,
  type MatchConfig,
  type MatchPair,
  type MatchRound,
  type MatchTile,
} from '../domain/learning/word-match';
import { personalPrefix, searchKey, type PersonalEntry } from '../domain/learning/personal';
import type { LearningLanguage } from '../domain/languages';
import type { AppLocale } from '../i18n/locale';
import { authoredEncounterSense } from '../i18n/authored-course';
import { getCounterpart } from '../domain/vocabulary/localisation';
import { getVocabularyItem } from '../domain/vocabulary/registry';
import type { LearningDatabase } from './database';

export function upgradeToEight(db: LearningDatabase) {
  db.execSync(`
    CREATE TABLE word_match (
      languageId TEXT PRIMARY KEY NOT NULL CHECK(languageId IN ('fi','sv')),
      id TEXT NOT NULL CHECK(length(id)=32), revision INTEGER NOT NULL CHECK(revision>=0),
      deck TEXT NOT NULL CHECK(length(deck)<=850000),
      checkpoint TEXT NOT NULL CHECK(length(checkpoint)<=100000)
    );
    PRAGMA user_version=8;
  `);
}

type StoredRound = Omit<MatchRound, 'deck' | 'checkpoint'> & { deck: string; checkpoint: string };

export function decodeWordMatch(row: StoredRound): MatchRound {
  return {
    ...row,
    deck: matchDeckSchema.parse(JSON.parse(row.deck)),
    checkpoint: matchCheckpointSchema.parse(JSON.parse(row.checkpoint)),
  };
}

export function inspectWordMatch(db: Pick<LearningDatabase, 'getAllSync'>) {
  const fail = () => {
    throw Error('Invalid saved Word Match round.');
  };
  for (const row of db.getAllSync<StoredRound>('SELECT * FROM word_match')) {
    const { languageId, deck, checkpoint: cp } = decodeWordMatch(row);
    const { pairs, opening, config } = deck;
    if (!/^[a-f0-9]{32}$/u.test(row.id) || !Number.isSafeInteger(row.revision)) fail();
    if (config.unitId && !courseUnits(languageId).some(({ unitId }) => unitId === config.unitId))
      fail();
    if ((deck.version === 1 && config.collectionId) || (config.size !== 'all' && pairs.length > config.size)) fail();
    if (deduplicatePairs(pairs).length !== pairs.length || pairs.some((p) => !matchLabels(p)))
      fail();
    for (const pair of pairs) {
      const personal = pair.wordId.startsWith(personalPrefix);
      if (
        personal !== (pair.personalRevision !== undefined) ||
        (pair.translation && (personal || pair.translation.locale === languageId)) ||
        (config.source === 'personal' && !personal) ||
        (config.source === 'unit' && personal)
      )
        fail();
      if (personal) {
        const owner = db.getAllSync<
          Pick<PersonalEntry, 'languageId' | 'revision' | 'displayForm' | 'english'>
        >(
          'SELECT languageId,revision,displayForm,english FROM personal_entries WHERE wordId=?',
          pair.wordId,
        )[0];
        if (
          !owner ||
          owner.languageId !== languageId ||
          owner.revision < pair.personalRevision! ||
          (owner.revision === pair.personalRevision &&
            (searchKey(owner.displayForm.replace(/\*\*/gu, '')) !== searchKey(pair.target) ||
              searchKey(owner.english.replace(/\*\*/gu, '')) !== searchKey(pair.english)))
        )
          fail();
      } else if (!getVocabularyItem({ languageId, wordId: pair.wordId })) fail();
    }
    const ids = (values: number[]) =>
      new Set(values).size === values.length && values.every((id) => id < pairs.length);
    const left = cp.left.filter((id) => id !== null);
    const right = cp.right.filter((id) => id !== null);
    const validBoard = (values: number[]) =>
      ids(values) &&
      values.every((id, i) =>
        values.slice(0, i).every((other) => compatiblePair(pairs[id], pairs[other], deck.version)),
      );
    if (
      !validBoard(opening) ||
      !validBoard(left) ||
      !ids(right) ||
      left.length !== right.length ||
      left.some((id) => !right.includes(id)) ||
      !ids(cp.matched) ||
      !ids(cp.missed) ||
      !ids(cp.skipped) ||
      cp.skipped.some((id) => cp.matched.includes(id)) ||
      (cp.dismissed && cp.phase !== 'summary') ||
      (cp.phase === 'first' && cp.revisit) ||
      (cp.phase === 'revisit' && !cp.revisit)
    )
      fail();
    const roster = cp.revisit?.queue ?? pairs.map((_, i) => i);
    const matched = cp.revisit?.matched ?? cp.matched;
    if (
      cp.revisit &&
      (!ids(roster) ||
        !ids(matched) ||
        cp.matched.length + cp.skipped.length !== pairs.length ||
        roster.some((id) => !cp.missed.includes(id) || !cp.matched.includes(id)) ||
        matched.some((id) => !roster.includes(id)))
    )
      fail();
    const onBoard = (tile: MatchTile) => cp[tile.side][tile.slot] === tile.pair;
    if (cp.selected && (!onBoard(cp.selected) || matched.includes(cp.selected.pair))) fail();
    const feedback = cp.feedback;
    const pending = feedback?.kind === 'correct' ? feedback.first.pair : undefined;
    if (
      feedback &&
      (!onBoard(feedback.first) ||
        !onBoard(feedback.second) ||
        feedback.first.side === feedback.second.side ||
        (feedback.kind === 'correct'
          ? cp.selected !== null ||
            feedback.first.pair !== feedback.second.pair ||
            !matched.includes(feedback.first.pair)
          : !cp.selected ||
            cp.selected.side !== feedback.first.side ||
            cp.selected.slot !== feedback.first.slot ||
            cp.selected.pair !== feedback.first.pair ||
            feedback.first.pair === feedback.second.pair ||
            (!cp.revisit &&
              [feedback.first, feedback.second].some(({ pair }) => !cp.missed.includes(pair)))))
    )
      fail();
    if (
      left.some(
        (id) =>
          !roster.includes(id) ||
          cp.skipped.includes(id) ||
          (id !== pending && matched.includes(id)),
      )
    )
      fail();
    const outstanding = roster.some((id) => !matched.includes(id) && !cp.skipped.includes(id));
    if (
      cp.phase === 'summary'
        ? !!(left.length || cp.selected || cp.feedback || outstanding)
        : !left.length || (!outstanding && pending === undefined)
    )
      fail();
  }
}

export class WordMatchStore {
  constructor(
    private db: LearningDatabase,
    private commit: <T>(action: () => T) => T,
    private available: (language: LearningLanguage, wordId: string) => boolean,
  ) {}

  pool(languageId: LearningLanguage, config: Pick<MatchConfig, 'source' | 'unitId' | 'collectionId'>, counterpart: AppLocale = 'en') {
    const candidates: MatchPair[] = [];
    const locale = counterpart !== 'en' && counterpart !== languageId ? counterpart : undefined;
    const add = (pair: MatchPair, meaning?: string) => {
      const translated = locale && meaning && matchLabels({ ...pair, translation: { locale, text: meaning } });
      const valid = translated || matchLabels(pair);
      if (valid) candidates.push(valid);
    };
    const catalogue = (wordId: string) => {
      const item = getVocabularyItem({ languageId, wordId });
      if (!item || !this.available(languageId, wordId)) return;
      add({ wordId, target: item.displayForm, english: item.english },
        locale && getCounterpart(languageId, wordId, locale)?.[0]);
    };
    const personal = (entry?: PersonalEntry) => {
      if (entry && entry.type !== 'Sentence') add({
        wordId: entry.wordId, target: entry.displayForm, english: entry.english, personalRevision: entry.revision,
      });
    };
    if (config.source === 'collection') {
      const members = this.db.getAllSync<{ wordId: string }>(
        'SELECT wordId FROM collection_members WHERE languageId=? AND collectionId=? ORDER BY rowid',
        languageId, config.collectionId ?? null,
      );
      for (const { wordId } of members) {
        if (wordId.startsWith(personalPrefix)) personal(this.personals(languageId, wordId)[0]);
        else catalogue(wordId);
      }
      return deduplicatePairs(candidates);
    }
    if (config.source !== 'personal') {
      const lessons =
        config.source === 'unit'
          ? new Set(
              courseUnits(languageId)
                .find(({ unitId }) => unitId === config.unitId)
                ?.lessons.map(({ lesson }) => lesson.id),
            )
          : undefined;
      const introduced = this.db.getAllSync<{
        lessonId: string;
        stepId: string;
        target: string;
        form: string;
        sense: string;
      }>(
        'SELECT lessonId,stepId,target,form,sense FROM course_encounters WHERE languageId=? AND courseId=? ORDER BY rowid',
        languageId,
        openingUnit(languageId).courseId,
      );
      const base: typeof introduced = [], variants: typeof introduced = [];
      for (const row of introduced) {
        if (lessons && !lessons.has(row.lessonId)) continue;
        const item = getVocabularyItem({ languageId, wordId: row.target });
        if (!item || !this.available(languageId, item.wordId)) continue;
        (searchKey(row.form) === searchKey(item.displayForm) ? base : variants).push(row);
      }
      for (const row of [...base, ...variants]) {
        const pair = { wordId: row.target, target: row.form, english: row.sense };
        if (!locale) { add(pair); continue; }
        const unit = resolveLesson(languageId, row.lessonId);
        const step = unit.lesson.steps.find(({ id }) => id === row.stepId);
        const forms = step ? introductionForms(unit, step).filter(({ target }) => target === row.target) : [];
        const exact = forms.some((entry) => entry.form === row.form && entry.sense === row.sense) &&
          (languageId === 'sv' && (unit.stageId === 'stage.a1-foundations' || unit.stageId === 'stage.a1-everyday') || forms.every((entry) => entry.sense === row.sense));
        const authored = exact && authoredEncounterSense(unit.unitId, row.lessonId, row.stepId, row.target, locale, row.form, row.sense);
        // Even a word with the same spelling can have a narrower Course sense.
        add(pair, authored || undefined);
      }
      if (config.source !== 'unit') {
        const learned = this.db.getAllSync<{ wordId: string }>(
          `
          SELECT DISTINCT c.wordId FROM session_cards c
          JOIN ratings r USING(sessionId,pass,position)
          LEFT JOIN personal_entries p USING(languageId,wordId)
          WHERE c.languageId=? AND c.pass='first' AND r.rating='Knew It' AND c.skipped=0
            AND (c.contentRevision IS NULL OR (p.archivedAt IS NULL AND p.revision=c.contentRevision))
          UNION SELECT DISTINCT c.wordId FROM contextual_review x JOIN session_cards c USING(sessionId,pass,position)
          WHERE c.languageId=? AND json_extract(x.receipt,'$.action')='Knew It'
            AND json_extract(x.receipt,'$.outcome.assisted')=0
            AND json_extract(x.receipt,'$.outcome.modality')='independent_retrieval'

        `,
          languageId,
          languageId,
        );
        for (const { wordId } of learned) {
          if (wordId.startsWith(personalPrefix)) personal(this.personals(languageId, wordId)[0]);
          else catalogue(wordId);
        }
      }
    }
    if (config.source === 'personal' || config.source === 'combined') {
      for (const entry of this.personals(languageId)) personal(entry);
    }
    return deduplicatePairs(candidates);
  }

  private personals(languageId: LearningLanguage, id: string | null = null) {
    return this.db.getAllSync<PersonalEntry>(
      'SELECT * FROM personal_entries WHERE languageId=? AND archivedAt IS NULL AND (? IS NULL OR wordId=?) ORDER BY rowid',
      languageId,
      id,
      id,
    );
  }
  private stale(languageId: LearningLanguage) {
    const rows = this.db.getAllSync<{ wordId: string; revision: number }>(
      "SELECT wordId,revision FROM personal_entries WHERE languageId=? AND archivedAt IS NULL AND type!='Sentence'",
      languageId,
    );
    const active = new Map(rows.map(({ wordId, revision }) => [wordId, revision]));
    return (pair: MatchPair) =>
      pair.personalRevision !== undefined && active.get(pair.wordId) !== pair.personalRevision;
  }
  revisitCount(round: MatchRound) {
    const { checkpoint, deck } = round;
    if (checkpoint.revisit) return 0;
    const stale = this.stale(round.languageId);
    return checkpoint.missed.filter((i) => checkpoint.matched.includes(i) && !stale(deck.pairs[i]))
      .length;
  }
  current(languageId: LearningLanguage): MatchRound | undefined {
    const row = this.db.getAllSync<StoredRound>(
      'SELECT * FROM word_match WHERE languageId=?',
      languageId,
    )[0];
    return row && decodeWordMatch(row);
  }
  start(
    languageId: LearningLanguage,
    config: MatchConfig,
    expected?: MatchRound,
    random = Math.random,
    counterpart: AppLocale = 'en',
  ) {
    return this.commit(() => {
      const current = this.current(languageId);
      if (
        current &&
        (current.checkpoint.phase !== 'summary' ||
          !expected ||
          current.id !== expected.id ||
          current.revision !== expected.revision)
      )
        return;
      const next = beginMatch(
        this.pool(languageId, matchConfigSchema.parse(config), counterpart),
        config,
        random,
      );
      if (!next) return;
      const [{ id }] = this.db.getAllSync<{ id: string }>('SELECT lower(hex(randomblob(16))) id');
      this.db.runSync(
        `
        INSERT INTO word_match VALUES(?,?,0,?,?)
        ON CONFLICT(languageId) DO UPDATE SET id=excluded.id, revision=0, deck=excluded.deck, checkpoint=excluded.checkpoint
      `,
        languageId,
        id,
        JSON.stringify(next.deck),
        JSON.stringify(next.checkpoint),
      );
      return { id, languageId, revision: 0, ...next };
    });
  }
  act(
    expected: MatchRound,
    action:
      | { type: 'tap'; tile: MatchTile }
      | { type: 'settle' | 'reconcile' | 'revisit' | 'done' },
    random = Math.random,
  ) {
    return this.commit(() => {
      const round = this.current(expected.languageId);
      if (!round || round.id !== expected.id || round.revision !== expected.revision) return;
      const stale = this.stale(round.languageId);
      let next = removeStalePairs(round, stale);
      // An attempted tap against stale content only reconciles the saved board.
      if (!next) {
        switch (action.type) {
          case 'tap':
            next = tapMatch(round, action.tile);
            break;
          case 'settle':
            next = settleMatch(round);
            break;
          case 'revisit':
            next = beginMatchRevisit(round, stale, random);
            break;
          case 'done':
            if (round.checkpoint.phase === 'summary')
              next = { ...round.checkpoint, dismissed: true };
            break;
        }
      }
      if (!next) return;
      const change = this.db.runSync(
        'UPDATE word_match SET checkpoint=?,revision=revision+1 WHERE languageId=? AND id=? AND revision=?',
        JSON.stringify(next),
        round.languageId,
        round.id,
        round.revision,
      );
      if (!change.changes) return;
      return { ...round, checkpoint: next, revision: round.revision + 1 };
    });
  }
}
