import { outcomeSchema } from '../domain/course/interaction';
import { contextualReceipt, contextualReceiptSchema, gradeContextual } from '../domain/learning/contextual-review';
import {
  decodeContextual,
  hasLaterCardsRating,
  productionEncounter,
  reviewStateValue,
  type ContextualRow,
} from '../learning/contextual-review';
import type { LearningDatabase } from '../learning/database';
import { getReviewState } from '../learning/review-state';
import { BackupError } from './format';

type Row = ContextualRow & {
  phase: string;
  sessionCreatedAt: string;
  cursor: number;
  shownAt: string | null;
  revealedAt: string | null;
  skipped: number;
  mode: string;
  originKind: string;
  rating: string | null;
  batchSize: number;
  batch: number;
  hasRevisit: number;
};

const equal = (first: unknown, second: unknown) => JSON.stringify(first) === JSON.stringify(second);
function check(ok: unknown): asserts ok {
  if (!ok) throw new BackupError('The backup contains an inconsistent contextual Review record.');
}

export function inspectContextualReview(db: LearningDatabase) {
  const rows = db.getAllSync<Row>(
    `SELECT x.*, c.languageId,c.wordId,c.direction,c.shownAt,c.revealedAt,c.skipped,
      s.phase,s.cursor,s.createdAt AS sessionCreatedAt,s.mode,s.originKind,s.rowid AS batch,r.rating,
      (SELECT count(*) FROM session_cards q WHERE q.sessionId=x.sessionId AND q.pass='first') AS batchSize,
      EXISTS(SELECT 1 FROM session_cards q WHERE q.sessionId=x.sessionId AND q.pass='revisit'
        AND q.wordId=c.wordId AND q.direction=c.direction) AS hasRevisit
     FROM contextual_review x JOIN session_cards c USING(sessionId,pass,position)
     JOIN sessions s ON s.id=x.sessionId LEFT JOIN ratings r USING(sessionId,pass,position)
     ORDER BY s.rowid,x.position`,
  );
  const latest = new Map<string, ReturnType<typeof decodeContextual>>();
  for (const row of rows) {
    const { baseline, prompt, receipt, practice } = decodeContextual(row);
    check(row.mode === 'review_due' && row.originKind === 'today' && row.batchSize <= 10 &&
      !row.skipped && !row.rating && !row.revealedAt && !row.hasRevisit &&
      !row.wordId.startsWith('personal:') && row.draft.length <= 2000 &&
      baseline.dueAt <= Date.parse(row.sessionCreatedAt));
    check(baseline.lastRating || (baseline.level === 0 && baseline.spacedSuccesses === 0 && baseline.familiarity === 'learning'));
    check(productionEncounter(db, prompt, row.encounterAttempt) === row.encounterAttempt);

    const passed = row.position < row.cursor || ['offer', 'revisit', 'completed'].includes(row.phase);
    const future = row.phase === 'first' && row.position > row.cursor;
    check(!passed || !!receipt);
    check(!future || (!row.shownAt && !receipt && !row.draft));
    check(row.shownAt || (!receipt && !row.draft));

    const key = JSON.stringify([row.languageId, row.wordId, row.direction]);
    const preceding = latest.get(key);
    if (preceding?.receipt &&
        !hasLaterCardsRating(db, row, preceding.receipt.ratingsThrough, receipt?.ratingsThrough)) {
      check(preceding.receipt.action && equal(preceding.receipt.next, baseline));
    }

    if (receipt) {
      // The watermark locates this receipt among ordinary Cards ratings for the same obligation.
      check(receipt.ratingsThrough === 0 ||
        db.getAllSync('SELECT 1 FROM ratings WHERE sequence=?', receipt.ratingsThrough).length);
      check(!db.getAllSync(
        `SELECT 1 FROM ratings r JOIN session_cards c USING(sessionId,pass,position) JOIN sessions s ON s.id=c.sessionId
         WHERE c.languageId=? AND c.wordId=? AND c.direction=? AND c.pass='first'
           AND ((s.rowid < ? AND r.sequence > ?) OR (s.rowid > ? AND r.sequence <= ?)) LIMIT 1`,
        row.languageId,row.wordId,row.direction,row.batch,receipt.ratingsThrough,row.batch,receipt.ratingsThrough,
      ).length);
      check(equal(receipt, contextualReceiptSchema.parse(contextualReceipt(prompt, baseline, receipt.raw, receipt.time, receipt.ratingsThrough))));
      if (row.practising)
        check(receipt.outcome.classification !== 'accepted');
      if (!row.practising || practice) check(!row.draft);
      if (practice) check(equal(practice.outcome, outcomeSchema.parse(gradeContextual(prompt, practice.raw, true))));
      latest.set(key, decodeContextual(row));
    }
  }
  for (const row of latest.values()) {
    const receipt = row.receipt!;
    if (hasLaterCardsRating(db, row, receipt.ratingsThrough)) continue;
    const state = getReviewState(db, row);
    check(state && equal(reviewStateValue(state), receipt.next ?? row.baseline));
  }
}
