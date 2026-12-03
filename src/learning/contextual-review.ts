import {
  contextualPracticeSchema,
  contextualReceiptSchema,
  currentContextualPrompt,
  frozenContextualPrompt,
  scheduleStateSchema,
  type ContextualPrompt,
} from '../domain/learning/contextual-review';
import type { LearningDatabase } from './database';
import type { DirectionalRef } from './review-state';
import type { ReviewState } from '../domain/learning/review';

export type ContextualRow = DirectionalRef & {
  sessionId: string;
  position: number;
  snapshot: string;
  encounterAttempt: string;
  baseline: string;
  draft: string;
  receipt: string | null;
  practising: number;
  practice: string | null;
};

export function reviewStateValue({ dueAt, level, spacedSuccesses, familiarity, lastRating }: ReviewState) {
  return { dueAt, level, spacedSuccesses, familiarity, lastRating };
}

export function productionEncounter(db: LearningDatabase, prompt: ContextualPrompt, attempt?: string) {
  return db.getAllSync<{ attemptId: string }>(
    `SELECT e.attemptId FROM course_encounters e JOIN lesson_attempts a ON a.id=e.attemptId
     WHERE e.languageId=? AND e.courseId=? AND e.lessonId=? AND e.stepId=?
       AND e.target=? AND e.form=? AND e.sense=? AND e.role='production'
       AND e.revision=? AND a.revision=e.revision AND (? IS NULL OR a.id=?)`,
    prompt.languageId, 'course.' + prompt.languageId, prompt.exercise.lessonId, prompt.stepId,
    prompt.wordId, prompt.form, prompt.sense, prompt.contentRevision, attempt ?? null, attempt ?? null,
  )[0]?.attemptId;
}

export function freezeContextual(db: LearningDatabase, ref: DirectionalRef, sessionId: string, position: number, baseline: ReviewState) {
  const prompt = currentContextualPrompt(ref.languageId, ref.wordId, ref.direction);
  if (!prompt) return;
  const encounter = productionEncounter(db, prompt);
  if (!encounter) return;
  const last = db.getAllSync<{ receipt: string }>(
    `SELECT x.receipt FROM contextual_review x JOIN session_cards c USING(sessionId,pass,position)
     WHERE c.languageId=? AND c.wordId=? AND c.direction=? AND x.receipt IS NOT NULL
     ORDER BY x.rowid DESC LIMIT 1`,
    ref.languageId, ref.wordId, ref.direction,
  )[0];
  if (last) {
    const receipt = contextualReceiptSchema.parse(JSON.parse(last.receipt));
    // Give an unkeyed response a flashcard on the next batch without changing its due time.
    if (!receipt.action && !hasLaterCardsRating(db, ref, receipt.ratingsThrough)) return;
  }
  db.runSync(
    'INSERT INTO contextual_review(sessionId,position,snapshot,encounterAttempt,baseline) VALUES(?,?,?,?,?)',
    sessionId, position, JSON.stringify(prompt), encounter, JSON.stringify(reviewStateValue(baseline)),
  );
  return prompt;
}

export function hasLaterCardsRating(db: LearningDatabase, ref: DirectionalRef, watermark: number, through?: number) {
  return !!db.getAllSync(
    `SELECT 1 FROM ratings r JOIN session_cards c USING(sessionId,pass,position)
     WHERE c.languageId=? AND c.wordId=? AND c.direction=? AND c.pass='first'
       AND r.sequence>? AND (? IS NULL OR r.sequence<=?) LIMIT 1`,
    ref.languageId, ref.wordId, ref.direction, watermark, through ?? null, through ?? null,
  )[0];
}

export function contextualRows(db: LearningDatabase, sessionId: string) {
  return db.getAllSync<ContextualRow>(
    `SELECT x.*,c.languageId,c.wordId,c.direction FROM contextual_review x JOIN session_cards c USING(sessionId,pass,position)
     WHERE x.sessionId=? ORDER BY x.position`,
    sessionId,
  );
}

export function decodeContextual(row: ContextualRow) {
  return {
    ...row,
    prompt: frozenContextualPrompt(row.snapshot, row.languageId, row.wordId, row.direction),
    baseline: scheduleStateSchema.parse(JSON.parse(row.baseline)),
    receipt: row.receipt === null ? null : contextualReceiptSchema.parse(JSON.parse(row.receipt)),
    practice: row.practice === null ? null : contextualPracticeSchema.parse(JSON.parse(row.practice)),
  };
}

export type ContextualOccurrence = ReturnType<typeof decodeContextual>;
