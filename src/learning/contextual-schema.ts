import type { LearningDatabase } from './database';

export function upgradeToSeven(db: LearningDatabase) {
  db.execSync(`
    CREATE TABLE contextual_review (
      sessionId TEXT NOT NULL, pass TEXT NOT NULL DEFAULT 'first' CHECK(pass='first'),
      position INTEGER NOT NULL, snapshot TEXT NOT NULL, encounterAttempt TEXT NOT NULL,
      baseline TEXT NOT NULL, draft TEXT NOT NULL DEFAULT '',
      receipt TEXT, practising INTEGER NOT NULL DEFAULT 0 CHECK(practising IN (0,1)), practice TEXT,
      PRIMARY KEY(sessionId,pass,position),
      FOREIGN KEY(sessionId,pass,position) REFERENCES session_cards(sessionId,pass,position),
      FOREIGN KEY(encounterAttempt) REFERENCES lesson_attempts(id),
      CHECK((practising=0 AND practice IS NULL) OR (practising=1 AND receipt IS NOT NULL))
    );
    PRAGMA user_version=7;
  `);
}
