import { openingUnit } from '../domain/course';
import {
  checkpointSchema,
  enterStep,
  evaluate,
  exerciseAt,
  outcomeSchema,
  type Checkpoint,
  type Outcome,
} from '../domain/course/interaction';
import type { CourseUnit } from '../domain/course/schema';
import type { LearningLanguage } from '../domain/languages';
import type { LearningDatabase } from './database';

export interface Attempt {
  id: string;
  languageId: LearningLanguage;
  courseId: string;
  lessonId: string;
  revision: number;
  status: 'active' | 'completed' | 'superseded';
  sequence: number;
  updatedAt: number;
  checkpoint: Checkpoint;
}
export type Submission = {
  exerciseId: string;
  raw: string | null;
  outcome: Outcome;
  responseNumber: number;
};
type Row = Omit<Attempt, 'checkpoint'> & { checkpoint: string };
export type CourseAction =
  | { type: 'submit'; raw: string | null }
  | { type: 'retry' | 'continue' | 'skip' };

export class CourseStore {
  constructor(
    private db: LearningDatabase,
    private commit: <T>(f: () => T) => T,
    private now: () => number,
  ) {}

  current(language: LearningLanguage): Attempt | undefined {
    const unit = openingUnit(language);
    const row = this.db.getAllSync<Row>(
      `SELECT * FROM lesson_attempts WHERE languageId=? AND courseId=? AND lessonId=?
      AND status!='superseded' ORDER BY rowid DESC LIMIT 1`,
      language,
      unit.courseId,
      unit.lesson.id,
    )[0];
    return row && { ...row, checkpoint: checkpointSchema.parse(JSON.parse(row.checkpoint)) };
  }
  encountered(language: LearningLanguage) {
    return new Set(
      this.db
        .getAllSync<{
          target: string;
        }>(
          'SELECT target FROM course_encounters WHERE languageId=? AND courseId=?',
          language,
          openingUnit(language).courseId,
        )
        .map((r) => r.target),
    );
  }
  completionDetails(attempt: Attempt) {
    const { count } = this.db.getAllSync<{ count: number }>(
      'SELECT count(DISTINCT exerciseId) AS count FROM course_submissions WHERE attemptId=?',
      attempt.id,
    )[0];
    const forms = this.db.getAllSync<{ form: string }>(
      'SELECT form FROM course_encounters WHERE languageId=? AND courseId=? AND lessonId=? ORDER BY rowid',
      attempt.languageId,
      attempt.courseId,
      attempt.lessonId,
    );
    return { count, forms: forms.map((row) => row.form) };
  }
  lastCardsInteraction(id: string) {
    return this.db
      .getAllSync<{ stamp: string }>(
        `SELECT max(stamp) stamp FROM (
      SELECT createdAt stamp FROM sessions WHERE id=? UNION ALL SELECT endedAt FROM sessions WHERE id=?
      UNION ALL SELECT max(shownAt) FROM session_cards WHERE sessionId=? UNION ALL SELECT max(revealedAt) FROM session_cards WHERE sessionId=?
      UNION ALL SELECT max(ratedAt) FROM ratings WHERE sessionId=?)`,
        id,
        id,
        id,
        id,
        id,
      )
      .map((r) => Date.parse(r.stamp))[0];
  }
  private introduce(unit: CourseUnit, attemptId: string, cp: Checkpoint, now: number) {
    const step = unit.lesson.steps.find((s) => s.id === cp.stepId)!;
    if (!('encounters' in step)) return;
    for (const target of step.encounters) {
      const w = unit.vocabulary.find((v) => v.wordId === target);
      const p = unit.phrases.find((v) => v.id === target);
      if (!w && !p) throw new Error('Unknown course introduction.');
      this.db.runSync(
        `INSERT INTO course_encounters(languageId,courseId,lessonId,revision,stepId,target,form,sense,role,attemptId,createdAt)
        VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(languageId,courseId,stepId,target,form,sense) DO NOTHING`,
        unit.language,
        unit.courseId,
        unit.lesson.id,
        unit.source.contentRevision,
        step.id,
        target,
        w?.form ?? p!.expression,
        w?.sense ?? p!.english,
        w?.role ?? p!.role,
        attemptId,
        now,
      );
    }
  }
  start(language: LearningLanguage, restartId?: string) {
    return this.commit(() => {
      const unit = openingUnit(language),
        current = this.current(language);
      if (unit.lesson.availability !== 'playable') throw new Error('Lesson unavailable.');
      if (current) {
        if (current.status === 'completed' || current.revision === unit.source.contentRevision)
          return current;
        if (restartId !== current.id)
          throw new Error('This lesson has changed. Restart explicitly.');
        this.db.runSync("UPDATE lesson_attempts SET status='superseded' WHERE id=?", current.id);
      }
      const now = this.now(),
        cp = enterStep(unit.lesson, unit.lesson.steps[0].id);
      const { id } = this.db.getAllSync<{ id: string }>('SELECT lower(hex(randomblob(16))) id')[0];
      this.db.runSync(
        'INSERT INTO course_progress VALUES(?,?,?) ON CONFLICT DO NOTHING',
        language,
        unit.courseId,
        now,
      );
      this.db.runSync(
        "INSERT INTO lesson_attempts VALUES(?,?,?,?,?,'active',0,?,?)",
        id,
        language,
        unit.courseId,
        unit.lesson.id,
        unit.source.contentRevision,
        now,
        JSON.stringify(cp),
      );
      this.introduce(unit, id, cp, now);
      return this.current(language)!;
    });
  }
  latest(attempt: Attempt, exerciseId: string): Submission | undefined {
    const row = this.db.getAllSync<{ raw: string | null; outcome: string; responseNumber: number }>(
      'SELECT raw,outcome,responseNumber FROM course_submissions WHERE attemptId=? AND exerciseId=? ORDER BY responseNumber DESC LIMIT 1',
      attempt.id,
      exerciseId,
    )[0];
    return row && { ...row, exerciseId, outcome: outcomeSchema.parse(JSON.parse(row.outcome)) };
  }
  private match(expected: Attempt) {
    const current = this.current(expected.languageId);
    if (
      current?.id !== expected.id ||
      current.status !== 'active' ||
      current.sequence !== expected.sequence ||
      current.revision !== openingUnit(expected.languageId).source.contentRevision
    )
      return;
    return current;
  }
  draft(expected: Attempt, text: string) {
    this.commit(() => {
      const a = this.match(expected);
      if (!a) return;
      const cp = a.checkpoint,
        unit = openingUnit(a.languageId);
      if (
        cp.pending ||
        exerciseAt(unit.lesson, cp.stepId, cp.child)?.kind !== 'text_input' ||
        text.length > 2000
      )
        throw new Error('Draft unavailable.');
      this.db.runSync(
        'UPDATE lesson_attempts SET checkpoint=?,updatedAt=? WHERE id=?',
        JSON.stringify({ ...cp, draft: text }),
        this.now(),
        a.id,
      );
    });
  }
  act(expected: Attempt, action: CourseAction) {
    this.commit(() => {
      const a = this.match(expected);
      if (!a) return;
      const unit = openingUnit(a.languageId),
        { lesson } = unit,
        now = this.now();
      let cp = a.checkpoint;
      const index = lesson.steps.findIndex((s) => s.id === cp.stepId),
        step = lesson.steps[index];
      const ex = exerciseAt(lesson, step.id, cp.child);
      let status = a.status;
      if (action.type === 'submit') {
        if (!ex || cp.pending) return;
        const seen =
          this.db.getAllSync(
            `SELECT 1 FROM course_submissions s JOIN lesson_attempts a ON a.id=s.attemptId
          WHERE a.languageId=? AND a.courseId=? AND s.exerciseId=? LIMIT 1`,
            a.languageId,
            a.courseId,
            ex.id,
          ).length > 0;
        const result = evaluate(lesson, ex, a.revision, ex.id, action.raw, seen);
        this.db.runSync(
          'INSERT INTO course_submissions VALUES(?,?,?,?,?,?,?,?,?,?)',
          a.id,
          ex.id,
          step.id,
          a.sequence + 1,
          cp.responses + 1,
          a.revision,
          action.raw,
          JSON.stringify(result),
          JSON.stringify(cp.order),
          now,
        );
        cp = {
          ...cp,
          pending: true,
          responses: cp.responses + 1,
          draft: ex.kind === 'text_input' && action.raw !== null ? action.raw : cp.draft,
        };
      } else if (action.type === 'retry') {
        if (!ex || !cp.pending || !this.latest(a, ex.id)?.outcome.canRetry) return;
        cp = { ...cp, pending: false, draft: '' };
      } else {
        if ((action.type === 'skip' && step.required) || (ex && !cp.pending)) return;
        if (step.kind === 'checkpoint' && cp.child + 1 < step.children.length) {
          cp = enterStep(lesson, step.id, cp.child + 1, cp.acknowledged, cp.skipped);
        } else {
          const acknowledged = [...cp.acknowledged, step.id];
          const skipped = action.type === 'skip' ? [...cp.skipped, step.id] : cp.skipped;
          if (index === lesson.steps.length - 1) {
            status = 'completed';
            cp = { ...cp, pending: false, acknowledged, skipped };
            this.db.runSync(
              'INSERT INTO course_completions VALUES(?,?,?,?,?,?)',
              a.languageId,
              a.courseId,
              a.lessonId,
              a.revision,
              a.id,
              now,
            );
          } else {
            cp = enterStep(lesson, lesson.steps[index + 1].id, 0, acknowledged, skipped);
            this.introduce(unit, a.id, cp, now);
          }
        }
      }
      this.db.runSync(
        'UPDATE lesson_attempts SET checkpoint=?,sequence=sequence+1,status=?,updatedAt=? WHERE id=?',
        JSON.stringify(cp),
        status,
        now,
        a.id,
      );
    });
  }
}
