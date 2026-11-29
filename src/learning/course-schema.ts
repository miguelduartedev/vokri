import type { LearningDatabase } from './database';

export function upgradeToFive(db: LearningDatabase) {
  db.execSync(`
    CREATE TABLE course_progress (
      languageId TEXT NOT NULL CHECK(languageId IN ('fi','sv')), courseId TEXT NOT NULL CHECK(courseId='course.'||languageId),
      startedAt INTEGER NOT NULL, PRIMARY KEY(languageId,courseId)
    );
    CREATE TABLE lesson_attempts (
      id TEXT PRIMARY KEY NOT NULL, languageId TEXT NOT NULL,courseId TEXT NOT NULL,lessonId TEXT NOT NULL,
      revision INTEGER NOT NULL CHECK(revision>0), status TEXT NOT NULL CHECK(status IN ('active','completed','superseded')),
      sequence INTEGER NOT NULL CHECK(sequence>=0), updatedAt INTEGER NOT NULL,checkpoint TEXT NOT NULL CHECK(length(checkpoint)<=16384),
      UNIQUE(id,languageId,courseId,lessonId,revision),
      FOREIGN KEY(languageId,courseId) REFERENCES course_progress(languageId,courseId)
    );
    CREATE UNIQUE INDEX one_active_course_attempt ON lesson_attempts(languageId,courseId) WHERE status='active';
    CREATE TABLE course_submissions (
      attemptId TEXT NOT NULL REFERENCES lesson_attempts(id), exerciseId TEXT NOT NULL,stepId TEXT NOT NULL,
      sequence INTEGER NOT NULL CHECK(sequence>0),responseNumber INTEGER NOT NULL CHECK(responseNumber>0),
      revision INTEGER NOT NULL CHECK(revision>0),raw TEXT CHECK(length(raw)<=2000),
      outcome TEXT NOT NULL CHECK(length(outcome)<=16384),presented TEXT NOT NULL CHECK(length(presented)<=8192),
      createdAt INTEGER NOT NULL, PRIMARY KEY(attemptId,exerciseId,responseNumber), UNIQUE(attemptId,sequence)
    );
    CREATE TABLE course_encounters (
      languageId TEXT NOT NULL,courseId TEXT NOT NULL,lessonId TEXT NOT NULL,revision INTEGER NOT NULL,
      stepId TEXT NOT NULL,target TEXT NOT NULL,form TEXT NOT NULL,sense TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('recognition','production')),attemptId TEXT NOT NULL,createdAt INTEGER NOT NULL,
      PRIMARY KEY(languageId,courseId,stepId,target,form,sense),
      FOREIGN KEY(attemptId,languageId,courseId,lessonId,revision)
        REFERENCES lesson_attempts(id,languageId,courseId,lessonId,revision)
    );
    CREATE TABLE course_completions (
      languageId TEXT NOT NULL,courseId TEXT NOT NULL,lessonId TEXT NOT NULL,revision INTEGER NOT NULL,
      attemptId TEXT NOT NULL UNIQUE,completedAt INTEGER NOT NULL, PRIMARY KEY(languageId,courseId,lessonId),
      FOREIGN KEY(attemptId,languageId,courseId,lessonId,revision)
        REFERENCES lesson_attempts(id,languageId,courseId,lessonId,revision)
    );
    PRAGMA user_version=5;
  `);
}
