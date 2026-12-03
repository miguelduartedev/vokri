import { flashcardSnapshotSchema, type FlashcardSnapshot } from '../domain/learning/flashcard-content';
import type { Card } from '../domain/learning/model';
import type { LearningDatabase } from './database';

export function upgradeToNine(db: LearningDatabase) {
  db.execSync(`
    CREATE TABLE flashcard_snapshots (
      sessionId TEXT NOT NULL, pass TEXT NOT NULL, position INTEGER NOT NULL,
      content TEXT NOT NULL,
      PRIMARY KEY(sessionId,pass,position),
      FOREIGN KEY(sessionId,pass,position) REFERENCES session_cards(sessionId,pass,position) ON DELETE CASCADE
    );
    PRAGMA user_version=9;
  `);
}

export function saveFlashcardSnapshot(
  db: LearningDatabase, id: string, card: Pick<Card, 'pass' | 'position'>, content: FlashcardSnapshot,
) {
  db.runSync('INSERT INTO flashcard_snapshots(sessionId,pass,position,content) VALUES(?,?,?,?)',
    id, card.pass, card.position, JSON.stringify(content));
}

export function readFlashcardSnapshot(
  db: LearningDatabase, id: string, card: Pick<Card, 'pass' | 'position'>,
) {
  const row = db.getAllSync<{ content: string }>(
    'SELECT content FROM flashcard_snapshots WHERE sessionId=? AND pass=? AND position=?',
    id, card.pass, card.position,
  )[0];
  return row && flashcardSnapshotSchema.parse(JSON.parse(row.content));
}

export function copyRevisitSnapshot(db: LearningDatabase, id: string, card: Card) {
  db.runSync(`
    INSERT INTO flashcard_snapshots(sessionId,pass,position,content)
    SELECT r.sessionId,r.pass,r.position,f.content
    FROM session_cards r JOIN flashcard_snapshots f ON f.sessionId=r.sessionId
    WHERE f.sessionId=? AND f.pass='first' AND f.position=?
      AND r.pass='revisit' AND r.wordId=? AND r.direction=?
  `, id, card.position, card.wordId, card.direction);
}
