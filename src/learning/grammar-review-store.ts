import type { LearningDatabase } from './database';
import type { LearningLanguage } from '../domain/languages';
import { currentSource, practiceHelp, currentGrammarAdmissions, frozenGrammarAdmission, gradeGrammar, grammarTargets, grammarScopeSchema, grammarTurnsSchema, matchesScope,
  type GrammarAdmission, type GrammarScope, type GrammarTurn } from '../domain/learning/grammar-review';
import type { GrammarHelpSource } from '../domain/course/interaction';

type Row = { id: number; languageId: LearningLanguage; scope: string; createdAt: number; updatedAt: number; closedAt: number | null; cursor: number; turns: string };
export function upgradeToTen(db: LearningDatabase) {
  db.execSync(`
    CREATE TABLE grammar_sessions (
      id INTEGER PRIMARY KEY, languageId TEXT NOT NULL CHECK(languageId IN ('fi','sv')),
      scope TEXT NOT NULL CHECK(length(scope)<=1024), createdAt INTEGER NOT NULL,
      updatedAt INTEGER NOT NULL, closedAt INTEGER, cursor INTEGER NOT NULL CHECK(cursor>=0),
      turns TEXT NOT NULL CHECK(length(turns)<=262144)
    );
    CREATE UNIQUE INDEX one_open_grammar_session ON grammar_sessions(languageId) WHERE closedAt IS NULL;
    PRAGMA user_version=10;
  `);
}
function decode(row: Row) {
  return { ...row, scope: grammarScopeSchema.parse(JSON.parse(row.scope)), turns: grammarTurnsSchema.parse(JSON.parse(row.turns)) };
}
export type GrammarSession = ReturnType<typeof decode>;

// Completion is a conservative standalone-practice gate. A recognition-only
// encounter cannot authorise written production, even if a course exercise used it.
function eligibleSource(db: LearningDatabase, a: GrammarAdmission, through: number, attempt?: string) {
  const source = db.getAllSync<{ id: string }>(
    `SELECT id FROM lesson_attempts WHERE languageId=? AND lessonId=? AND revision=?
      AND status='completed' AND updatedAt<=? AND (? IS NULL OR id=?) ORDER BY rowid DESC LIMIT 1`,
    a.language, a.exercise.lessonId, a.revision, through, attempt ?? null, attempt ?? null,
  )[0];
  if (!source) return;
  const production = a.exercise.kind !== 'multiple_choice';
  // A v2 concept is a topic, never an implicit promotion. Writing requires
  // a separate production encounter with the exact scored lexical form.
  if (a.version === 2 && production && !db.getAllSync(
    `SELECT 1 FROM course_encounters WHERE languageId=? AND target=? AND form=?
      AND role='production' AND createdAt<=? LIMIT 1`,
    a.language, a.exercise.scored[0], a.exercise.scoredForm!, through,
  ).length) return;
  for (const target of grammarTargets(a)) {
    if (!db.getAllSync(
      `SELECT 1 FROM course_encounters WHERE languageId=? AND target=? AND createdAt<=?
        AND (?=0 OR role='production') LIMIT 1`, a.language, target, through, production && a.version === 1 ? 1 : 0,
    ).length) return;
  }
  return source.id;
}
function ensure(ok: unknown): asserts ok {
  if (!ok) throw Error('Invalid grammar practice session');
}
function helpRank(help: GrammarHelpSource | null) { return help === 'reference' ? 2 : help === 'hint' ? 1 : 0; }
function same(a: unknown, b: unknown) { return JSON.stringify(a) === JSON.stringify(b); }

export function inspectGrammarReview(db: LearningDatabase) {
  for (const row of db.getAllSync<Row>('SELECT * FROM grammar_sessions ORDER BY id')) {
    const s = decode(row);
    ensure([s.id, s.cursor, s.createdAt, s.updatedAt].every(Number.isSafeInteger));
    ensure(s.id > 0 && s.createdAt >= 0 && s.updatedAt >= s.createdAt &&
      s.cursor <= s.turns.length && (s.closedAt === null ? s.cursor < s.turns.length : s.cursor === s.turns.length && s.closedAt === s.updatedAt));
    ensure(new Set(s.turns.map((t) => t.exerciseId)).size === s.turns.length);
    let time = s.createdAt;
    for (const [i, turn] of s.turns.entries()) {
      const admission = frozenGrammarAdmission(s.languageId, turn.exerciseId, turn.version);
      ensure(matchesScope(admission, s.scope) && eligibleSource(db, admission, s.createdAt, turn.sourceAttempt) === turn.sourceAttempt);
      ensure(i >= s.cursor || (turn.pending && turn.receipts.length && !turn.draft));
      ensure(i <= s.cursor || (!turn.pending && !turn.receipts.length && !turn.draft && !turn.help));
      ensure(!turn.pending || (!!turn.receipts.length && !turn.draft));
      ensure(turn.pending || turn.receipts.length < 2);
      ensure(turn.pending || !turn.receipts.length || turn.receipts[0].outcome.canRetry);
      ensure(admission.exercise.kind !== 'multiple_choice' || !turn.draft || admission.exercise.choices.some((c) => c.id === turn.draft));
      // Choice turns never expose assistance. Check across turns too, since
      // the store clamps the clock to the last committed session update.
      ensure(admission.exercise.kind !== 'multiple_choice' || turn.help === null);
      let rank = 0;
      for (const [index, receipt] of turn.receipts.entries()) {
        ensure(receipt.time >= time && receipt.time <= s.updatedAt && helpRank(receipt.help) >= rank);
        ensure(index === 0 || turn.receipts[index - 1].outcome.canRetry);
        ensure(same(receipt.outcome, gradeGrammar(admission, receipt.raw, index > 0 || !!receipt.help)));
        rank = helpRank(receipt.help); time = receipt.time;
      }
      ensure(helpRank(turn.help) >= rank && (!turn.pending || helpRank(turn.help) === rank));
    }
  }
}

export class GrammarReviewStore {
  constructor(private db: LearningDatabase, private commit: <T>(operation: () => T) => T, private now: () => number) {}
  current(language: LearningLanguage, id?: number): GrammarSession | undefined {
    if ((this.db.getAllSync<{ user_version: number }>('PRAGMA user_version')[0]?.user_version ?? 0) < 10) return;
    const row = this.db.getAllSync<Row>(`SELECT * FROM grammar_sessions WHERE languageId=?
      AND (? IS NULL AND closedAt IS NULL OR id=?) ORDER BY id DESC LIMIT 1`, language, id ?? null, id ?? null)[0];
    return row && decode(row);
  }
  candidates(language: LearningLanguage, scope: GrammarScope) {
    const now = this.now();
    return currentGrammarAdmissions(language, scope).flatMap((a) => {
      const sourceAttempt = eligibleSource(this.db, a, now);
      return sourceAttempt ? [{ admission: a, sourceAttempt }] : [];
    });
  }
  start(language: LearningLanguage, scope: GrammarScope) {
    return this.commit(() => {
      if (this.current(language)) throw Error('Resume your existing grammar session first');
      const now = this.now();
      // Round-robin across targets; preserve authored order within a target.
      const groups = new Map<string, ReturnType<GrammarReviewStore['candidates']>>();
      // A fixed first eight would permanently hide later patterns. Keep
      // authored order on ties and prefer the least recently shown exercises.
      const last = new Map(this.db.getAllSync<{ exercise: string; last: number }>(
        `SELECT json_extract(t.value,'$.exerciseId') AS exercise, max(s.id) AS last
         FROM grammar_sessions s, json_each(s.turns) t
         WHERE s.languageId=? AND s.closedAt IS NOT NULL GROUP BY exercise`, language,
      ).map(r => [r.exercise, r.last]));
      const candidates = this.candidates(language, scope).sort((a, b) =>
        (last.get(a.admission.exercise.id) ?? 0) - (last.get(b.admission.exercise.id) ?? 0));
      for (const candidate of candidates) {
        const key = grammarTargets(candidate.admission)[0];
        const group = groups.get(key) ?? [];
        group.push(candidate); groups.set(key, group);
      }
      const selected: ReturnType<GrammarReviewStore['candidates']> = [];
      while (selected.length < 8 && [...groups.values()].some((g) => g.length)) {
        for (const group of groups.values()) {
          if (selected.length === 8) break;
          if (group.length) selected.push(group.shift()!);
        }
      }
      const turns = grammarTurnsSchema.parse(selected.map(({ admission, sourceAttempt }) => ({
        exerciseId: admission.exercise.id, version: admission.version, sourceAttempt, draft: '', help: null, receipts: [], pending: false,
      })));
      this.db.runSync('INSERT INTO grammar_sessions(languageId,scope,createdAt,updatedAt,cursor,turns) VALUES(?,?,?,?,0,?)',
        language, JSON.stringify(grammarScopeSchema.parse(scope)), now, now, JSON.stringify(turns));
      return this.current(language)!;
    });
  }
  act(expected: GrammarSession, action: { type: 'draft'; value: string } | { type: 'help'; source: GrammarHelpSource } |
    { type: 'submit'; raw: string | null } | { type: 'retry' | 'continue' }) {
    return this.commit(() => {
      const current = this.current(expected.languageId);
      ensure(current && current.id === expected.id && current.cursor === expected.cursor && current.closedAt === null);
      const turn = current.turns[current.cursor], before = expected.turns[expected.cursor];
      ensure(turn.pending === before.pending && turn.receipts.length === before.receipts.length);
      const a = frozenGrammarAdmission(current.languageId, turn.exerciseId, turn.version);
      const now = Math.max(this.now(), current.updatedAt);
      if (action.type === 'draft') {
        ensure(!turn.pending && action.value.length <= 2000);
        ensure(a.exercise.kind !== 'multiple_choice' || !action.value || a.exercise.choices.some((c) => c.id === action.value));
        turn.draft = action.value;
      } else if (action.type === 'help') {
        ensure(!turn.pending && a.exercise.kind !== 'multiple_choice' &&
          currentSource(a) && practiceHelp(a).length);
        if (helpRank(action.source) > helpRank(turn.help)) turn.help = action.source;
      } else if (action.type === 'submit') {
        ensure(!turn.pending && turn.receipts.length < 2);
        // Grade the recorded draft, not a stale UI response. A reveal has no raw answer.
        ensure(action.raw === null || action.raw === turn.draft);
        const outcome = gradeGrammar(a, action.raw, !!turn.help || turn.receipts.length > 0);
        turn.receipts.push({ raw: action.raw, outcome, help: turn.help, time: now });
        turn.pending = true; turn.draft = '';
      } else if (action.type === 'retry') {
        ensure(turn.pending && turn.receipts.length === 1 && turn.receipts[0].outcome.canRetry);
        turn.pending = false;
      } else {
        ensure(turn.pending && turn.receipts.length);
        current.cursor += 1;
        if (current.cursor === current.turns.length) current.closedAt = now;
      }
      this.db.runSync('UPDATE grammar_sessions SET cursor=?,turns=?,updatedAt=?,closedAt=? WHERE id=?',
        current.cursor, JSON.stringify(current.turns), now, current.closedAt, current.id);
      return this.current(current.languageId, current.id)!;
    });
  }
  receipts(language: LearningLanguage) {
    return this.db.getAllSync<Row>('SELECT * FROM grammar_sessions WHERE languageId=? ORDER BY id', language)
      .flatMap((row) => {
        const session = decode(row);
        return session.turns.flatMap((turn: GrammarTurn) => turn.receipts.map((receipt) => ({
          ...receipt, sessionId: session.id, exerciseId: turn.exerciseId, version: turn.version,
        })));
      });
  }
}
