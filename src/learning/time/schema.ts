import type { LearningDatabase } from '../database';

export function upgradeToSix(db: LearningDatabase) {
  db.execSync(`
    CREATE TABLE study_clock (
      id INTEGER PRIMARY KEY CHECK(id=1), coverageStart TEXT NOT NULL, openDay TEXT NOT NULL,
      latestDay TEXT NOT NULL, target INTEGER CHECK(target BETWEEN 1 AND 180),
      receipt INTEGER NOT NULL DEFAULT 0 CHECK(receipt BETWEEN 0 AND 9007199254740991),
      CHECK(openDay<=latestDay AND coverageStart<=latestDay)
    );
    CREATE TABLE study_goal_history (
      startDay TEXT PRIMARY KEY NOT NULL, endDay TEXT NOT NULL CHECK(endDay>=startDay),
      target INTEGER CHECK(target BETWEEN 1 AND 180)
    );
    CREATE TABLE study_time (
      day TEXT NOT NULL, languageId TEXT NOT NULL CHECK(languageId IN ('fi','sv')),
      activity TEXT NOT NULL CHECK(activity IN ('course','cards','review','library')),
      ms INTEGER NOT NULL CHECK(ms BETWEEN 1 AND 9007199254740991),
      PRIMARY KEY(day,languageId,activity)
    );
    PRAGMA user_version=6;
  `);
}
