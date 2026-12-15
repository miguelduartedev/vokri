import { finnishExtensionExit } from '../domain/course/extension';
import { z } from 'zod';
import { canResumeLesson, introductionForms, resolveLesson } from '../domain/course';
import {
  assessedPair,
  checkpointRoutes,
  parallelRoute,
  checkpointSchema,
  grammarHelpSource,
  supportsGrammarHelp,
  type GrammarHelpSource,
  counterpartCueSets,
  evaluate,
  evaluatePair,
  applyPair,
  boardPage,
  pairAnswer,
  type Checkpoint,
  type Exercise,
  type Outcome,
  exerciseAt,
  outcomeSchema,
} from '../domain/course/interaction';
import type { CourseUnit } from '../domain/course/schema';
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
    !db.getAllSync(`SELECT 1 FROM course_completions c JOIN lesson_attempts a ON a.id=c.attemptId
    WHERE c.completedAt!=a.updatedAt LIMIT 1`).length,
  );
  const seen = new Set<string>();
  const previousCompletions = new Set<string>();
  const exposedModels = new Set<string>();
  for (const a of db.getEachSync<StoredAttempt>('SELECT * FROM lesson_attempts ORDER BY rowid')) {
    const unit = resolveLesson(a.languageId, a.lessonId),
      { lesson } = unit;
    check(
      a.courseId === unit.courseId &&
        a.lessonId === lesson.id &&
        /^[0-9a-f]{32}$/.test(a.id) &&
        a.updatedAt >= 0,
    );
    const cp = checkpointSchema.parse(JSON.parse(a.checkpoint));
    if (cp.foundationsCounterpart) {
      const cue = counterpartCueSets[cp.foundationsCounterpart];
      check(a.languageId === cue.language && unit.stageId === cue.stage);
    }
    check(lesson.prerequisites.every((id) => previousCompletions.has(a.courseId + '/' + id)));
    const completionKey = a.courseId + '/' + a.lessonId;
    const currentStep = lesson.steps.find((step) => step.id === cp.stepId);
    const station = currentStep?.kind === 'checkpoint' && currentStep.station;
    const final = station ? currentStep : lesson.steps.at(-1);
    const alternate = !station && parallelRoute(final, cp.variant);
    if (cp.practice && lesson.id === finnishExtensionExit.lessonId)
      check(finnishExtensionExit.stations.some((id) => id === cp.stepId));
    if (cp.practice)
      check(
        cp.version === 2 &&
          cp.variant &&
          final?.kind === 'checkpoint' &&
          final.routes?.alternateInPractice &&
          cp.stepId === final.id,
      );
    const practice = cp.practice || alternate;
    const completion = db.getAllSync('SELECT 1 FROM course_completions WHERE attemptId=?', a.id);
    check(completion.length === Number(a.status === 'completed' && !practice));
    if (cp.variant)
      check(
        final?.kind === 'checkpoint' &&
          final.parallel &&
          (parallelRoute(final, cp.variant) || cp.variant === checkpointRoutes(final).primary.id),
      );
    if (practice) {
      check(previousCompletions.has(completionKey));
      if (final?.kind === 'checkpoint' && final.routes?.alternateInPractice) check(cp.practice);
    } else {
      check(!previousCompletions.has(completionKey));
      if (a.status === 'completed') previousCompletions.add(completionKey);
    }
    if (cp.version === 2) {
      if (canResumeLesson(unit, a.revision)) {
        check(!!lesson.revision);
        inspectInteraction(db, unit, a, cp, seen, exposedModels);
      } else inspectArchivedInteraction(db, a, cp, seen, exposedModels, unit);
      continue;
    }
    check(!lesson.revision || a.revision !== unit.source.contentRevision);
    check([cp.tokens, cp.board, cp.disclosed, cp.edits, cp.variant, cp.priceLookup, cp.grammarHelp].every((v) => v === undefined));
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
      check(
        result.awareness === undefined &&
          result.capability === undefined &&
          result.dimensions === undefined &&
          result.pair === undefined &&
          result.observations.every((o) => o.form === undefined),
      );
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
        const expected = evaluate(lesson, ex, a.revision, s.exerciseId, s.raw, seen.has(key), false, [], result.scorer);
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
    lessonId: string;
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
    const unit = resolveLesson(e.languageId, e.lessonId);
    check(e.stepId.startsWith('step.' + unit.unitId.slice(5) + '.'));
    if (!canResumeLesson(unit, e.revision)) continue;
    const index = unit.lesson.steps.findIndex((s) => s.id === e.stepId);
    const step = unit.lesson.steps[index];
    check(step && 'encounters' in step && step.encounters.includes(e.target));
    check(index <= unit.lesson.steps.findIndex((s) => s.id === JSON.parse(e.checkpoint).stepId));
    check(
      introductionForms(unit, step, e.revision).some(
        (f) =>
          f.target === e.target && f.form === e.form && f.sense === e.sense && f.role === e.role,
      ),
    );
  }
}

const supportedPriceOrder = z.strictObject({ choices: orderSchema, priceLookup: z.literal(true) });
const grammarHelpOrder = z.strictObject({ choices: orderSchema, grammarHelp: grammarHelpSource });
function responsePresentation(ex: Exercise, row: Answer): { order: unknown; priceLookup: boolean; grammarHelp?: GrammarHelpSource } {
  const value: unknown = JSON.parse(row.presented);
  if (value && typeof value === 'object' && 'grammarHelp' in value) {
    check(supportsGrammarHelp(ex));
    const { choices, grammarHelp } = grammarHelpOrder.parse(value);
    return { order: choices, priceLookup: false, grammarHelp };
  }
  if (ex.kind === 'multiple_choice' && ex.priceLookup && !Array.isArray(value)) {
    const { choices } = supportedPriceOrder.parse(value);
    return { order: choices, priceLookup: true };
  }
  return { order: value, priceLookup: false };
}

const boardOrder = z.strictObject({ left: orderSchema, right: orderSchema });
function presentation(ex: Exercise, cp: Checkpoint, value: unknown) {
  if (ex.kind === 'matching') {
    const { left, right } = boardOrder.parse(value);
    check(left.length === ex.pairs.length && right.length === ex.pairs.length);
    for (let i = 0; i < left.length; i += ex.capacity) {
      const page = ex.pairs.slice(i, i + ex.capacity);
      check(
        permutation(
          left.slice(i, i + ex.capacity),
          page.map((p) => p.left),
        ) &&
          permutation(
            right.slice(i, i + ex.capacity),
            page.map((p) => p.right),
          ),
      );
    }
    cp.order = left;
    cp.board = { right, selected: null, resolved: [], helped: [] };
  } else {
    cp.order = orderSchema.parse(value);
    const expected =
      ex.kind === 'multiple_choice'
        ? ex.choices.map((c) => c.id)
        : ex.kind === 'token_build'
          ? ex.tokens.map((t) => t.id)
          : [];
    check(ex.kind === 'token_build' ? equal(cp.order, expected) : permutation(cp.order, expected));
  }
}
function remember(
  course: string,
  exercise: string,
  o: Outcome,
  seen: Set<string>,
  exposed: Set<string>,
) {
  seen.add(course + '/' + exercise + (o.pair ? '/' + o.pair.id : ''));
  if (o.classification !== 'accepted') exposed.add(course + '/' + exercise);
  if (o.capability && o.classification !== 'accepted')
    exposed.add(JSON.stringify([course, o.capability.turn, o.model]));
}
function inspectInteraction(
  db: Reader,
  unit: CourseUnit,
  a: StoredAttempt,
  cp: Checkpoint,
  seen: Set<string>,
  exposed: Set<string>,
) {
  const { lesson } = unit,
    done = a.status === 'completed',
    steps = lesson.steps;
  const cursor = steps.findIndex((step) => step.id === cp.stepId);
  check(cursor >= 0);
  const step = steps[cursor];
  const route = step.kind === 'checkpoint' && step.parallel;
  check(
    route && step.kind === 'checkpoint'
      ? cp.variant === checkpointRoutes(step).primary.id || parallelRoute(step, cp.variant)
      : cp.variant === undefined,
  );
  const children =
    step.kind === 'checkpoint'
      ? parallelRoute(step, cp.variant)
        ? step.parallel!
        : step.children
      : [];
  check(cp.child < (children.length || 1));
  const staged = step.kind === 'checkpoint' && (route || step.facts);
  check(equal(cp.disclosed, staged ? children.slice(0, cp.child) : undefined));
  const station = step.kind === 'checkpoint' && step.station;
  const stationPractice = station && cp.practice;
  const start = stationPractice
    ? cursor
    : cp.practice || (!station && parallelRoute(step, cp.variant))
      ? steps.length - 1
      : 0;
  check(cursor >= start);
  check(
    !done ||
      ((stationPractice || cursor === steps.length - 1) && cp.child === (children.length || 1) - 1 && !cp.pending),
  );
  check(
    equal(
      cp.acknowledged,
      steps.slice(start, cursor + Number(done)).map((st) => st.id),
    ),
  );
  check(
    new Set(cp.skipped).size === cp.skipped.length &&
      cp.skipped.every(
        (id) => cp.acknowledged.includes(id) && steps.some((st) => st.id === id && !st.required),
      ),
  );
  const current = exerciseAt(lesson, cp.stepId, cp.child, cp.variant);
  check(
    (cp.tokens !== undefined) === (current?.kind === 'token_build') &&
      (cp.board !== undefined) === (current?.kind === 'matching'),
  );
  check(cp.edits === undefined || (!!cp.edits && (cp.tokens !== undefined || !!cp.board || !!cp.priceLookup)));
  check(!cp.priceLookup || (current?.kind === 'multiple_choice' && current.priceLookup && cp.edits === 1));
  check(!cp.grammarHelp || supportsGrammarHelp(current));
  check(!cp.draft || current?.kind === 'text_input' || current?.kind === 'transform');
  if (cp.tokens)
    check(
      new Set(cp.tokens).size === cp.tokens.length &&
        cp.tokens.every((id) => cp.order.includes(id)),
    );
  const iterator = db
    .getEachSync<Answer>(
      'SELECT * FROM course_submissions WHERE attemptId=? ORDER BY sequence',
      a.id,
    )
    [Symbol.iterator]();
  let item = iterator.next(),
    sequence = 0;
  const priorSeen = new Set(seen);
  for (let i = start; i <= cursor; i++) {
    const st = steps[i];
    for (const f of introductionForms(unit, st, a.revision))
      check(
        db.getAllSync(
          'SELECT 1 FROM course_encounters WHERE courseId=? AND lessonId=? AND stepId=? AND target=? AND form=? AND sense=?',
          a.courseId,
          a.lessonId,
          st.id,
          f.target,
          f.form,
          f.sense,
        ).length,
      );
    const childIds =
      st.kind === 'checkpoint'
        ? parallelRoute(st, cp.variant)
          ? st.parallel!
          : st.children
        : st.kind === 'exercise'
          ? [st.exerciseId]
          : [];
    const limit = i === cursor ? cp.child + 1 : childIds.length || 1;
    for (let j = 0; j < limit; j++) {
      const here = i === cursor && j === cp.child;
      const ex = lesson.exercises.find((e) => e.id === childIds[j]);
      if (!ex) {
        check(!childIds.length);
        if (here) check(!cp.pending && !cp.responses && !cp.order.length && !cp.grammarHelp);
        if (!here || done) sequence++;
        continue;
      }
      let responses = 0,
        last: Outcome | undefined,
        raw: string | null = null,
        lookedUp = false,
        grammarHelp: GrammarHelpSource | undefined;
      const savedOrder = here
        ? cp.board
          ? { left: cp.order, right: cp.board.right }
          : cp.order
        : undefined;
      const order =
        !item.done && item.value.exerciseId === ex.id
          ? responsePresentation(ex, item.value).order
          : savedOrder;
      const replay: Checkpoint = { ...cp, board: undefined };
      presentation(ex, replay, order);
      if (here) check(equal(order, savedOrder));
      while (!item.done && item.value.exerciseId === ex.id) {
        if (last) {
          check(
            last.canRetry ||
              (ex.kind === 'matching' && replay.board!.resolved.length < ex.pairs.length),
          );
          sequence++;
        }
        const row = item.value;
        const shown = responsePresentation(ex, row);
        check(!lookedUp || shown.priceLookup);
        lookedUp = shown.priceLookup;
        check(!grammarHelp || (shown.grammarHelp && (grammarHelp !== 'reference' || shown.grammarHelp === 'reference')));
        grammarHelp = shown.grammarHelp;
        check(
          row.stepId === st.id &&
            row.revision === a.revision &&
            row.sequence === ++sequence &&
            row.responseNumber === ++responses &&
            equal(shown.order, order),
        );
        raw = row.raw;
        const saved = outcomeSchema.parse(JSON.parse(row.outcome));
        const key = a.courseId + '/' + ex.id;
        if (ex.kind === 'matching') {
          check(raw !== null);
          const { first, second } = pairAnswer.parse(JSON.parse(raw));
          const pair = assessedPair(ex, first, second);
          check(pair);
          last = evaluatePair(ex, replay, raw, a.revision, priorSeen.has(key + '/' + pair.id));
          replay.board = applyPair(ex, replay, last);
        } else {
          const model =
            ex.kind === 'multiple_choice'
              ? ex.choices.find((c) => c.id === ex.accepted[0])!.text
              : ex.accepted[0];
          const earlier =
            seen.has(key) || exposed.has(JSON.stringify([a.courseId, ex.capability, model]));
          const supportSource = ex.supportFrom?.exerciseId ?? ex.nounSupportFrom;
          last = evaluate(
            lesson,
            ex,
            a.revision,
            ex.id,
            raw,
            earlier || !!grammarHelp,
            !!supportSource && exposed.has(a.courseId + '/' + supportSource),
            [
              ...ex.dimensionSupport?.flatMap(({ exerciseId, dimensions }) =>
                exposed.has(a.courseId + '/' + exerciseId) ? dimensions : [],
              ) ?? [],
              ...(lookedUp ? ['Written total'] : []),
            ],
            saved.scorer,
          );
        }
        check(equal(saved, outcomeSchema.parse(last)));
        remember(a.courseId, ex.id, last, seen, exposed);
        item = iterator.next();
      }
      const partial = ex.kind === 'matching' && replay.board!.resolved.length < ex.pairs.length;
      if (!here || done) check(last && !partial);
      if (here) {
        check(!lookedUp || !!cp.priceLookup);
        if (cp.pending || done) check(!!cp.priceLookup === lookedUp);
        check(!grammarHelp || (cp.grammarHelp && (grammarHelp !== 'reference' || cp.grammarHelp === 'reference')));
        if (cp.pending || done) check(cp.grammarHelp === grammarHelp);
        check(cp.responses === responses && (!cp.pending || !!last));
        if (last && !cp.pending && !done) {
          check(last.canRetry || partial);
          sequence++;
        }
        if ((cp.pending || done) && raw !== null) {
          if (ex.kind === 'token_build') check(equal(cp.tokens, JSON.parse(raw)));
          if (ex.kind === 'text_input' || ex.kind === 'transform') check(cp.draft === raw);
        }
        if (cp.board && ex.kind === 'matching') {
          check(
            equal(cp.board.resolved, replay.board!.resolved) &&
              equal(cp.board.helped, replay.board!.helped),
          );
          const selected = cp.board.selected;
          if (selected) {
            check(
              !cp.pending && !done && boardPage(ex, replay)[selected.side].includes(selected.id),
            );
            check(
              ex.pairs.some(
                (p) => p[selected.side] === selected.id && !cp.board!.resolved.includes(p.id),
              ),
            );
          }
        }
      }
      if (!here || done) sequence++;
    }
  }
  check(item.done && a.sequence === sequence);
}

// Historical revisions retain their original bounded receipts. Their authored order and answers may differ.
function inspectArchivedInteraction(
  db: Reader,
  a: StoredAttempt,
  cp: Checkpoint,
  seen: Set<string>,
  exposed: Set<string>,
  unit: CourseUnit,
) {
  const prefix = unit.unitId.slice(5) + '.',
    counts = new Map<string, number>();
  check(
    cp.stepId.startsWith('step.' + prefix) &&
      cp.acknowledged.every((s) => s.startsWith('step.' + prefix)),
  );
  check(
    new Set(cp.order).size === cp.order.length &&
      new Set(cp.acknowledged).size === cp.acknowledged.length,
  );
  check(
    cp.skipped.every((s) => cp.acknowledged.includes(s)) &&
      (!cp.pending || cp.responses > 0) &&
      (a.status !== 'completed' || !cp.pending),
  );
  const orders = new Map<string, unknown>();
  check(!(cp.board && cp.tokens) && !cp.priceLookup);
  check(!cp.grammarHelp || (!cp.board && !cp.tokens && !cp.order.length));
  if (cp.tokens)
    check(
      new Set(cp.tokens).size === cp.tokens.length &&
        cp.tokens.every((id) => cp.order.includes(id)),
    );
  if (cp.board) {
    const { right, helped, resolved, selected } = cp.board;
    check([right, helped, resolved].every((ids) => new Set(ids).size === ids.length));
    check(
      right.length === cp.order.length &&
        resolved.length <= right.length &&
        helped.length <= right.length,
    );
    if (selected)
      check(!cp.pending && (selected.side === 'right' ? right : cp.order).includes(selected.id));
  }
  let previous = 0;
  for (const row of db.getEachSync<Answer>(
    'SELECT * FROM course_submissions WHERE attemptId=? ORDER BY sequence',
    a.id,
  )) {
    const o = outcomeSchema.parse(JSON.parse(row.outcome)),
      presented: unknown = JSON.parse(row.presented);
    const supported = presented && typeof presented === 'object' && 'grammarHelp' in presented
      ? grammarHelpOrder.parse(presented) : undefined;
    if (supported) check(o.assisted && !o.pair && supported.choices.length === 0);
    const order = supported ? supported.choices : presented;
    check(
      row.exerciseId.startsWith('ex.' + prefix) &&
        row.stepId.startsWith('step.' + prefix) &&
        row.revision === a.revision &&
        o.revision === a.revision,
    );
    check(
      row.sequence > previous &&
        row.sequence <= a.sequence &&
        row.responseNumber === (counts.get(row.exerciseId) ?? 0) + 1,
    );
    if (o.pair) {
      const shown = boardOrder.parse(order);
      check(
        shown.left.length === shown.right.length &&
          [shown.left, shown.right].every((ids) => new Set(ids).size === ids.length),
      );
      check(row.raw !== null);
      const { first, second } = pairAnswer.parse(JSON.parse(row.raw));
      check(
        shown[first.side].includes(first.id) &&
          (second === null || shown[first.side === 'left' ? 'right' : 'left'].includes(second)),
      );
      check(
        (second === null) === (o.classification === 'not_sure') && (!o.pair.forced || o.assisted),
      );
    } else {
      const shown = orderSchema.parse(order);
      check(
        new Set(shown).size === shown.length &&
          (row.raw === null) === (o.classification === 'not_sure'),
      );
      if (row.raw !== null && shown.length) {
        if (o.modality.endsWith('recognition')) check(shown.includes(row.raw));
        else {
          const selected = orderSchema.parse(JSON.parse(row.raw));
          check(
            new Set(selected).size === selected.length &&
              selected.every((id) => shown.includes(id)),
          );
        }
      }
    }
    check(o.assisted === o.modality.startsWith('supported_'));
    check(!orders.has(row.exerciseId) || equal(order, orders.get(row.exerciseId)));
    orders.set(row.exerciseId, order);
    check(
      o.observations.every((obs) => obs.modality === o.modality && obs.assisted === o.assisted),
    );
    remember(a.courseId, row.exerciseId, o, seen, exposed);
    previous = row.sequence;
    counts.set(row.exerciseId, row.responseNumber);
  }
}
