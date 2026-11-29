import { z } from 'zod';
import { openingUnit } from '../domain/course';
import {
  checkpointSchema,
  evaluate,
  exerciseAt,
  outcomeSchema,
} from '../domain/course/interaction';
import type { LearningLanguage } from '../domain/languages';
import type { LearningDatabase } from '../learning/database';
import type { Attempt } from '../learning/course-store';
import { BackupError } from './format';

type Reader = LearningDatabase & {
  getEachSync<T>(sql: string, ...args: (string | number | null)[]): Iterable<T>;
};
type StoredAttempt = Omit<Attempt, 'checkpoint'> & { checkpoint: string };
type Answer = {
  exerciseId: string;
  stepId: string;
  revision: number;
  sequence: number;
  responseNumber: number;
  raw: string | null;
  outcome: string;
  presented: string;
};
const orderSchema = z.array(z.string().min(1).max(200)).max(64);
function check(ok: unknown): asserts ok {
  if (!ok) throw new BackupError('The backup contains an inconsistent course record.');
}
function equal(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b);
}
function permutation(order: string[], choices: string[]) {
  return equal([...order].sort(), [...choices].sort());
}

export function inspectCourse(db: Reader) {
  check(
    !db.getAllSync(`SELECT 1 FROM course_progress p WHERE startedAt<0 OR NOT EXISTS
    (SELECT 1 FROM lesson_attempts a WHERE a.courseId=p.courseId AND a.languageId=p.languageId) LIMIT 1`)
      .length,
  );
  check(
    !db.getAllSync(`SELECT 1 FROM lesson_attempts a WHERE (a.status='completed') != EXISTS
    (SELECT 1 FROM course_completions c WHERE c.attemptId=a.id) LIMIT 1`).length,
  );
  check(
    !db.getAllSync(`SELECT 1 FROM course_completions c JOIN lesson_attempts a ON a.id=c.attemptId
    WHERE c.completedAt!=a.updatedAt LIMIT 1`).length,
  );
  const seen = new Set<string>();
  for (const a of db.getEachSync<StoredAttempt>('SELECT * FROM lesson_attempts ORDER BY rowid')) {
    const unit = openingUnit(a.languageId),
      { lesson } = unit;
    check(
      a.courseId === unit.courseId &&
        a.lessonId === lesson.id &&
        /^[0-9a-f]{32}$/.test(a.id) &&
        a.updatedAt >= 0,
    );
    const cp = checkpointSchema.parse(JSON.parse(a.checkpoint));
    const stepPrefix = 'step.' + unit.unitId.slice(5) + '.';
    const exPrefix = 'ex.' + unit.unitId.slice(5) + '.';
    check(
      cp.stepId.startsWith(stepPrefix) && cp.acknowledged.every((id) => id.startsWith(stepPrefix)),
    );
    check(a.status !== 'completed' || !cp.pending);
    const compatible = a.revision === unit.source.contentRevision;
    const cursor = lesson.steps.findIndex((s) => s.id === cp.stepId);
    const done = a.status === 'completed';
    const current = exerciseAt(lesson, cp.stepId, cp.child);
    check(!cp.pending || cp.responses > 0);
    check(
      new Set(cp.order).size === cp.order.length && new Set(cp.skipped).size === cp.skipped.length,
    );
    check(
      new Set(cp.acknowledged).size === cp.acknowledged.length &&
        cp.skipped.every((id) => cp.acknowledged.includes(id)),
    );
    if (compatible) {
      check(cursor >= 0);
      const step = lesson.steps[cursor];
      check(step.kind === 'checkpoint' ? cp.child < step.children.length : cp.child === 0);
      check(
        !done ||
          (cursor === lesson.steps.length - 1 &&
            !cp.pending &&
            (step.kind !== 'checkpoint' || cp.child === step.children.length - 1)),
      );
      check(
        equal(
          cp.acknowledged,
          lesson.steps.slice(0, cursor + Number(done)).map((s) => s.id),
        ),
      );
      check(cp.skipped.every((id) => lesson.steps.some((s) => s.id === id && !s.required)));
      check(
        permutation(
          cp.order,
          current?.kind === 'multiple_choice' ? current.choices.map((c) => c.id) : [],
        ),
      );
      check(current?.kind === 'text_input' || !cp.draft);
    }
    const counts = new Map<string, number>(),
      orders = new Map<string, string[]>();
    let lastSequence = 0,
      lastExerciseIndex = -1,
      currentCanRetry = false;
    let latestRaw: string | null = null;
    const retryable = new Set<string>();
    for (const s of db.getEachSync<Answer>(
      'SELECT * FROM course_submissions WHERE attemptId=? ORDER BY sequence',
      a.id,
    )) {
      check(s.stepId.startsWith(stepPrefix) && s.exerciseId.startsWith(exPrefix));
      const result = outcomeSchema.parse(JSON.parse(s.outcome)),
        order = orderSchema.parse(JSON.parse(s.presented));
      const prior = counts.get(s.exerciseId) ?? 0;
      check(
        s.revision === a.revision &&
          result.revision === a.revision &&
          s.responseNumber === prior + 1 &&
          s.sequence > lastSequence &&
          s.sequence <= a.sequence,
      );
      check(
        (s.raw === null) === (result.classification === 'not_sure') &&
          (s.raw === null || s.raw.trim().length > 0),
      );
      const key = a.courseId + '/' + s.exerciseId;
      check(!prior || retryable.has(s.exerciseId));
      check(result.assisted === (s.raw === null || seen.has(key)));
      check(result.canRetry === (result.classification !== 'accepted'));
      if (result.canRetry) retryable.add(s.exerciseId);
      else retryable.delete(s.exerciseId);
      check(result.assisted === result.modality.startsWith('supported_'));
      check(
        result.observations.every(
          (o) => o.modality === result.modality && o.assisted === result.assisted,
        ),
      );
      check(!prior || equal(orders.get(s.exerciseId), order));
      if (compatible) {
        const index = lesson.steps.findIndex((st) => st.id === s.stepId);
        const step = lesson.steps[index];
        check(
          index >= 0 &&
            index <= cursor &&
            (step.kind === 'exercise'
              ? step.exerciseId === s.exerciseId
              : step.kind === 'checkpoint' && step.children.includes(s.exerciseId)),
        );
        const ex = lesson.exercises.find((e) => e.id === s.exerciseId)!;
        const position =
          index * 256 + (step.kind === 'checkpoint' ? step.children.indexOf(ex.id) : 0);
        check(position >= lastExerciseIndex && position <= cursor * 256 + cp.child);
        lastExerciseIndex = position;
        check(permutation(order, ex.kind === 'multiple_choice' ? ex.choices.map((c) => c.id) : []));
        check(ex.kind !== 'multiple_choice' || s.raw === null || order.includes(s.raw));
        const expected = evaluate(lesson, ex, a.revision, s.exerciseId, s.raw, seen.has(key));
        check(
          result.classification === expected.classification &&
            result.modality === expected.modality &&
            result.model === expected.model &&
            result.feedback === expected.feedback,
        );
        if (current?.id === s.exerciseId) {
          currentCanRetry = result.canRetry;
          latestRaw = s.raw;
        }
        check(
          equal(
            result.observations.map((o) => o.target),
            ex.scored,
          ),
        );
        check(
          result.observations.every(
            (o) =>
              o.evidence ===
              (result.classification === 'accepted'
                ? 'demonstrated'
                : result.classification === 'near' || result.classification === 'conflict'
                  ? 'difficulty'
                  : 'unverified'),
          ),
        );
        check(
          ex.kind === 'multiple_choice'
            ? result.modality.endsWith('recognition')
            : !result.modality.endsWith('recognition'),
        );
      }
      seen.add(key);
      counts.set(s.exerciseId, prior + 1);
      orders.set(s.exerciseId, order);
      lastSequence = s.sequence;
    }
    if (!compatible) continue;
    check(done || cp.pending || !cp.responses || currentCanRetry);
    if (current?.kind === 'text_input' && (cp.pending || done) && latestRaw !== null)
      check(cp.draft === latestRaw);
    // Every acknowledged step/child, submission and retry consumes one transition. Draft edits consume none.
    const advanced =
      lesson.steps
        .slice(0, cursor)
        .reduce((n, step) => n + (step.kind === 'checkpoint' ? step.children.length : 1), 0) +
      cp.child +
      Number(done);
    const answered = [...counts.values()].reduce((sum, n) => sum + n, 0);
    const retries = answered - counts.size + Number(!done && !cp.pending && cp.responses > 0);
    check(a.sequence === advanced + answered + retries);
    check(cp.responses === (current ? (counts.get(current.id) ?? 0) : 0));
    check(!current || !cp.responses || equal(cp.order, orders.get(current.id)));
    for (const [i, step] of lesson.steps.slice(0, cursor + 1).entries()) {
      if ('encounters' in step)
        for (const target of step.encounters) {
          check(
            db.getAllSync(
              'SELECT 1 FROM course_encounters WHERE languageId=? AND courseId=? AND stepId=? AND target=?',
              a.languageId,
              a.courseId,
              step.id,
              target,
            ).length,
          );
        }
      const required =
        step.kind === 'exercise' && (i < cursor || done)
          ? [step.exerciseId]
          : step.kind === 'checkpoint'
            ? step.children.slice(0, i < cursor || done ? undefined : cp.child)
            : [];
      check(required.every((id) => counts.has(id)));
    }
  }
  for (const e of db.getEachSync<{
    languageId: LearningLanguage;
    revision: number;
    stepId: string;
    target: string;
    form: string;
    sense: string;
    role: string;
    checkpoint: string;
  }>(
    'SELECT e.*,a.checkpoint FROM course_encounters e JOIN lesson_attempts a ON a.id=e.attemptId',
  )) {
    const unit = openingUnit(e.languageId);
    if (e.revision !== unit.source.contentRevision) continue;
    const index = unit.lesson.steps.findIndex((s) => s.id === e.stepId);
    const step = unit.lesson.steps[index];
    check(step && 'encounters' in step && step.encounters.includes(e.target));
    check(index <= unit.lesson.steps.findIndex((s) => s.id === JSON.parse(e.checkpoint).stepId));
    const word = unit.vocabulary.find((w) => w.wordId === e.target);
    const phrase = unit.phrases.find((p) => p.id === e.target);
    check(
      word
        ? word.form === e.form && word.sense === e.sense && word.role === e.role
        : phrase &&
            phrase.expression === e.form &&
            phrase.english === e.sense &&
            phrase.role === e.role,
    );
  }
}
