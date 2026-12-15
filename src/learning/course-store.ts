import { confidenceExit, confidenceSamples } from '../domain/course/confidence';
import { foundationsSamples, summarizeWritingSamples, writingSampleStatus } from '../domain/course/foundations';
import { extensionStages, finnishExtensionExit } from '../domain/course/extension';
import { grammarAssistance } from '../domain/course/grammar-enrichment';
import type { Encounter } from '../domain/course/references';
import { openingUnit, resolveLesson, courseLessons, courseUnits, foundationsUnits, finalFoundationsLesson, introductionForms, canResumeLesson } from '../domain/course';
import {
  nextPracticeRoute,
  isCheckpointStation,
  parallelRoute,
  assessedPair,
  checkpointSchema,
  evaluatePair,
  applyPair,
  boardPage,
  type Endpoint,
  type GrammarHelpSource,
  supportsGrammarHelp,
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
  | { type: 'grammar_help'; source: GrammarHelpSource }
  | { type: 'tokens'; tokens: string[] }
  | { type: 'endpoint'; endpoint: Endpoint }
  | { type: 'retry' | 'continue' | 'skip' | 'price_lookup' };

export class CourseStore {
  constructor(
    private db: LearningDatabase,
    private commit: <T>(f: () => T) => T,
    private now: () => number,
  ) {}

  current(language: LearningLanguage, lessonId?: string): Attempt | undefined {
    const unit = openingUnit(language);
    const row = this.db.getAllSync<Row>(
      `SELECT * FROM lesson_attempts WHERE languageId=? AND courseId=? AND (? IS NULL OR lessonId=?)
      AND status!='superseded' ORDER BY (status='active') DESC,rowid DESC LIMIT 1`,
      language,
      unit.courseId,
      lessonId ?? null,
      lessonId ?? null,
    )[0];
    return (
      row && {
        ...row,
        checkpoint: checkpointSchema.parse(JSON.parse(row.checkpoint)),
      }
    );
  }
  completed(language: LearningLanguage) {
    return new Set(
      this.db
        .getAllSync<{
          lessonId: string;
        }>(
          'SELECT lessonId FROM course_completions WHERE languageId=? AND courseId=?',
          language,
          openingUnit(language).courseId,
        )
        .map((r) => r.lessonId),
    );
  }
  recommended(language: LearningLanguage) {
    const active = this.current(language);
    if (active?.status === 'active') return resolveLesson(language, active.lessonId);
    const units = courseLessons(language),
      done = this.completed(language);
    return (
      units.find(
        (u) => !done.has(u.lesson.id) && u.lesson.prerequisites.every((id) => done.has(id)),
      ) ?? units[units.length - 1]
    );
  }
  foundationsComplete(language: LearningLanguage) {
    const groups = foundationsUnits(language);
    const done = this.completed(language);
    return groups.length === openingUnit(language).foundationsUnits &&
      groups.every((unit) => unit.lessons.every(({ lesson }) => done.has(lesson.id)));
  }

  foundationsReport(language: LearningLanguage) {
    if (!this.foundationsComplete(language)) return [];
    const samples = foundationsSamples[language];
    const outcomes = this.completionOutcomes(finalFoundationsLesson(language));
    return summarizeWritingSamples(samples, outcomes).map((row, i) => ({
      ...row, turn: samples[i].turn, modelOpened: outcomes.get(samples[i].turn)?.classification === 'not_sure',
    }));
  }
  foundationsEvidence(language: LearningLanguage) {
    return this.foundationsReport(language).map(({ label, detail }) => ({ label, detail }));
  }

  private completedStage(language: LearningLanguage, stageId: string,
    requirements: { units: number; lessons: number; lessonId: string; opener: string; stations: readonly string[] }) {
    const groups = courseUnits(language).filter((unit) => unit.stageId === stageId);
    const lessons = groups.flatMap(({ lessons }) => lessons);
    if (groups.length !== requirements.units || lessons.length !== requirements.lessons) return undefined;
    const done = this.completed(language);
    const exit = lessons.at(-1)!;
    if (exit.lesson.id !== requirements.lessonId || !lessons.every(({ lesson }) => done.has(lesson.id)))
      return undefined;
    const record = this.db.getAllSync<{ checkpoint: string }>(
      `SELECT a.checkpoint FROM course_completions c JOIN lesson_attempts a ON a.id=c.attemptId
      WHERE c.languageId=? AND c.courseId=? AND c.lessonId=? AND a.status='completed'`,
      language, exit.courseId, exit.lesson.id,
    )[0];
    if (!record) return undefined;
    const cursor = checkpointSchema.parse(JSON.parse(record.checkpoint));
    const required = [requirements.opener, ...requirements.stations];
    return !cursor.practice && required.every((id) =>
      cursor.acknowledged.includes(id) && exit.lesson.steps.some((step) => step.id === id && isCheckpointStation(step)),
    ) ? exit : undefined;
  }

  private completedExtension(language: LearningLanguage) {
    const { assessment, ...plan } = extensionStages[language];
    return assessment && this.completedStage(language, 'stage.a1-everyday', { ...plan, ...assessment.exit });
  }

  private completedConfidence(language: LearningLanguage) {
    return this.completedStage(language, confidenceExit.stageId, confidenceExit);
  }

  confidenceComplete(language: LearningLanguage) {
    return !!this.completedConfidence(language);
  }

  confidenceEvidence(language: LearningLanguage) {
    const exit = this.completedConfidence(language);
    if (!exit) return [];
    const originals = exit.lesson.steps.filter(isCheckpointStation)
      .filter(({ id }) => confidenceExit.stations.some((station) => station === id));
    const exercises = new Set(originals.flatMap((step) => [...step.children, ...(step.parallel ?? [])]));
    const outcomes = this.completionOutcomes(exit, exercises);
    return confidenceSamples.map((sample) => ({
      id: sample.id, status: writingSampleStatus(sample, outcomes.get(sample.turn)),
    }));
  }

  extensionComplete(language: LearningLanguage) {
    return !!this.completedExtension(language);
  }

  extensionReport(language: LearningLanguage) {
    const exit = this.completedExtension(language);
    const assessment = extensionStages[language].assessment;
    if (!exit || !assessment) return [];
    const { samples } = assessment;
    const outcomes = this.completionOutcomes(exit);
    return summarizeWritingSamples(samples, outcomes).map((row, i) => {
      const { id, turn, dimension } = samples[i];
      return { ...row, id, turn, dimension, modelOpened: outcomes.get(turn)?.classification === 'not_sure' };
    });
  }

  extensionEvidence(language: LearningLanguage) {
    return this.extensionReport(language).map(({ label, detail }) => ({ label, detail }));
  }

  private completionOutcomes(unit: CourseUnit, exercises?: ReadonlySet<string>) {
    const rows = this.db.getAllSync<{ exerciseId: string; outcome: string }>(
      'SELECT s.exerciseId,s.outcome FROM course_submissions s JOIN course_completions c ON c.attemptId=s.attemptId WHERE c.languageId=? AND c.courseId=? AND c.lessonId=? AND s.responseNumber=1',
      unit.language, unit.courseId, unit.lesson.id,
    );
    return new Map(rows.flatMap(({ exerciseId, outcome }) => {
      if (exercises && !exercises.has(exerciseId)) return [];
      const turn = unit.lesson.exercises.find((exercise) => exercise.id === exerciseId)?.capability;
      return turn ? [[turn, outcomeSchema.parse(JSON.parse(outcome))] as const] : [];
    }));
  }

  freshCheckpoint(attempt: Attempt, separateTurn?: string, dimension?: string) {
    const { lesson } = resolveLesson(attempt.languageId, attempt.lessonId);
    const step = lesson.steps.find((s) => s.id === attempt.checkpoint.stepId);
    if (attempt.status !== 'completed' || step?.kind !== 'checkpoint') return false;
    const route = parallelRoute(step, attempt.checkpoint.variant) ? step.parallel! : step.children;
    const rows = this.db.getAllSync<{ exerciseId: string; outcome: string }>(
      'SELECT exerciseId,outcome FROM course_submissions WHERE attemptId=? AND stepId=? AND responseNumber=1',
      attempt.id,
      step.id,
    );
    const sampled = route.filter((id) => {
      const turn = lesson.exercises.find((e) => e.id === id)!.capability ?? '';
      return separateTurn
        ? turn === separateTurn
        : !step.freshTurns || step.freshTurns.includes(turn);
    });
    return (
      sampled.length > 0 &&
      sampled.every((id) => {
        const row = rows.find((r) => r.exerciseId === id);
        if (!row) return false;
        const result = outcomeSchema.parse(JSON.parse(row.outcome));
        const independent = dimension
          ? result.dimensions?.[dimension] === 'demonstrated' &&
            !result.assistedDimensions?.includes(dimension)
          : !result.assistedDimensions?.length;
        return result.capability?.result === 'demonstrated' && !result.assisted && independent;
      })
    );
  }
  encounters(language: LearningLanguage) {
    return this.db.getAllSync<Encounter>(
      'SELECT lessonId,stepId,target,form,sense FROM course_encounters WHERE languageId=? AND courseId=? ORDER BY rowid',
      language,
      openingUnit(language).courseId,
    );
  }
  readSteps(language: LearningLanguage) {
    const result = new Set<string>();
    for (const row of this.db.getAllSync<{ checkpoint: string }>(
      'SELECT checkpoint FROM lesson_attempts WHERE languageId=? AND courseId=?',
      language,
      openingUnit(language).courseId,
    )) {
      const cp = checkpointSchema.parse(JSON.parse(row.checkpoint));
      for (const id of cp.acknowledged) if (!cp.skipped.includes(id)) result.add(id);
    }
    return result;
  }
  responses(language: LearningLanguage) {
    return this.db
      .getAllSync<{
        lessonId: string;
        exerciseId: string;
        raw: string | null;
        outcome: string;
        createdAt: number;
      }>(
        `SELECT a.lessonId,s.exerciseId,s.raw,s.outcome,s.createdAt FROM course_submissions s JOIN lesson_attempts a ON a.id=s.attemptId
      WHERE a.languageId=? AND a.courseId=? ORDER BY s.createdAt DESC,s.rowid DESC`,
        language,
        openingUnit(language).courseId,
      )
      .map((row) => ({ ...row, outcome: outcomeSchema.parse(JSON.parse(row.outcome)) }));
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
    return { count, forms: [...new Set(forms.map((row) => row.form))] };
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
  private introduce(unit: CourseUnit, attemptId: string, revision: number, cp: Checkpoint, now: number) {
    const step = unit.lesson.steps.find((s) => s.id === cp.stepId)!;
    for (const { target, form, sense, role } of introductionForms(unit, step, revision)) {
      this.db.runSync(
        `INSERT INTO course_encounters(languageId,courseId,lessonId,revision,stepId,target,form,sense,role,attemptId,createdAt)
        VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(languageId,courseId,stepId,target,form,sense) DO NOTHING`,
        unit.language,
        unit.courseId,
        unit.lesson.id,
        revision,
        step.id,
        target,
        form,
        sense,
        role,
        attemptId,
        now,
      );
    }
  }
  start(language: LearningLanguage, restartId?: string) {
    return this.begin(language, openingUnit(language).lesson.id, { restartId });
  }
  begin(
    language: LearningLanguage,
    lessonId: string,
    options: { restartId?: string; practice?: boolean; stationId?: string; counterpart?: 'en' | 'sv' | 'fi' } = {},
  ) {
    return this.commit(() => {
      const unit = resolveLesson(language, lessonId),
        current = this.current(language, lessonId),
        active = this.current(language);
      const done = this.completed(language);
      if (!unit.lesson.prerequisites.every((id) => done.has(id)))
        throw Error('Complete the preceding lesson first.');
      const stationId = options.stationId ?? (options.restartId && current?.checkpoint.practice
        ? current.checkpoint.stepId
        : undefined);
      const station = unit.lesson.steps.filter(isCheckpointStation).find((step) => step.id === stationId);
      if ((options.stationId && !station) ||
          (lessonId === finnishExtensionExit.lessonId &&
            (options.stationId || options.practice) &&
            !finnishExtensionExit.stations.some((id) => id === stationId)))
        throw Error('Station practice unavailable.');
      const final = station || unit.lesson.steps.at(-1);
      const practice = options.practice === true || !!options.stationId;
      if (practice && (!done.has(lessonId) || final?.kind !== 'checkpoint' || !final.parallel))
        throw Error('Practice unavailable.');
      if (
        active?.status === 'active' &&
        active.lessonId !== lessonId &&
        current?.status !== 'completed'
      )
        throw Error('Resume your active lesson first.');
      if (practice && active?.status === 'active') throw Error('Resume your active lesson first.');
      if (unit.lesson.availability !== 'playable') throw new Error('Lesson unavailable.');
      if (current && !practice) {
        if (current.status === 'completed' || canResumeLesson(unit, current.revision))
          return current;
        if (options.restartId !== current.id)
          throw new Error('This lesson has changed. Restart explicitly.');
        this.db.runSync("UPDATE lesson_attempts SET status='superseded' WHERE id=?", current.id);
      }
      // Older Hello practice cursors already identify their practice route by variant.
      const resumePractice =
        current &&
        options.restartId === current.id &&
        (current.checkpoint.practice || parallelRoute(final, current.checkpoint.variant));
      const previousStation = station ? this.db.getAllSync<{ checkpoint: string }>(
        "SELECT checkpoint FROM lesson_attempts WHERE languageId=? AND lessonId=? AND status='completed' AND json_extract(checkpoint,'$.stepId')=? ORDER BY rowid DESC LIMIT 1",
        language, lessonId, station.id,
      )[0] : undefined;
      const firstSitting = station && !previousStation &&
        (lessonId === confidenceExit.lessonId || lessonId === finnishExtensionExit.lessonId)
        ? this.db.getAllSync<{ checkpoint: string }>(
          `SELECT a.checkpoint FROM course_completions c JOIN lesson_attempts a ON a.id=c.attemptId
          WHERE c.languageId=? AND c.lessonId=?`, language, lessonId,
        )[0]
        : undefined;
      const previous = previousStation ?? firstSitting;
      const priorVariant = station
        ? previous && checkpointSchema.parse(JSON.parse(previous.checkpoint)).variant
        : current?.checkpoint.variant;
      const route =
        final?.kind === 'checkpoint' && (practice || resumePractice)
          ? practice
            ? nextPracticeRoute(final, priorVariant).id
            : current?.checkpoint.variant
          : undefined;
      const cueVersion = language === 'sv' && options.counterpart === 'fi'
        ? unit.stageId === 'stage.a1-foundations' ? 'fi-v2'
          : unit.stageId === 'stage.a1-everyday' ? 'extension-fi-v1'
          : unit.stageId === 'stage.a2-confidence' ? 'confidence-fi-v1' : undefined
        : language === 'sv' && unit.stageId === 'stage.a2-confidence' && options.counterpart
          ? 'confidence-en-v1'
          : language === 'fi' && options.counterpart === 'sv'
            ? unit.stageId === 'stage.a1-everyday' ? 'finnish-extension-sv-v1' : 'finnish-a1-sv-v1'
            : undefined;
      const now = this.now(),
        cp = enterStep(
          unit.lesson,
          route ? final!.id : unit.lesson.steps[0].id,
          0,
          [],
          [],
          route,
          route && final?.kind === 'checkpoint' && final.routes?.alternateInPractice
            ? true
            : undefined,
          cueVersion,
        );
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
      this.introduce(unit, id, unit.source.contentRevision, cp, now);
      return this.current(language, lessonId)!;
    });
  }
  latest(attempt: Attempt, exerciseId: string): Submission | undefined {
    const row = this.db.getAllSync<{
      raw: string | null;
      outcome: string;
      responseNumber: number;
    }>(
      'SELECT raw,outcome,responseNumber FROM course_submissions WHERE attemptId=? AND exerciseId=? ORDER BY responseNumber DESC LIMIT 1',
      attempt.id,
      exerciseId,
    )[0];
    return (
      row && {
        ...row,
        exerciseId,
        outcome: outcomeSchema.parse(JSON.parse(row.outcome)),
      }
    );
  }
  private match(expected: Attempt) {
    const current = this.current(expected.languageId);
    if (
      current?.id !== expected.id ||
      current.status !== 'active' ||
      current.sequence !== expected.sequence ||
      current.checkpoint.edits !== expected.checkpoint.edits ||
      !canResumeLesson(resolveLesson(expected.languageId, expected.lessonId), current.revision)
    )
      return;
    return current;
  }
  draft(expected: Attempt, text: string) {
    this.commit(() => {
      const a = this.match(expected);
      if (!a) return;
      const cp = a.checkpoint,
        unit = resolveLesson(a.languageId, a.lessonId);
      if (
        cp.pending ||
        !['text_input', 'transform'].includes(
          exerciseAt(unit.lesson, cp.stepId, cp.child, cp.variant)?.kind ?? '',
        ) ||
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
    return this.commit(() => {
      const a = this.match(expected);
      if (!a) return;
      const unit = resolveLesson(a.languageId, a.lessonId),
        { lesson } = unit,
        now = this.now();
      let cp = a.checkpoint;
      const index = lesson.steps.findIndex((s) => s.id === cp.stepId),
        step = lesson.steps[index];
      const ex = exerciseAt(lesson, step.id, cp.child, cp.variant);
      let status = a.status;
      let advanceBy = 1;
      let saved: Outcome | undefined;
      const edit = (next: Checkpoint) => {
        this.db.runSync(
          'UPDATE lesson_attempts SET checkpoint=?,updatedAt=? WHERE id=?',
          JSON.stringify({ ...next, edits: (cp.edits ?? 0) + 1 }),
          now,
          a.id,
        );
      };
      if (action.type === 'grammar_help') {
        if (cp.version !== 2 || cp.pending || !ex || !supportsGrammarHelp(ex) ||
            !grammarAssistance(a.languageId, ex.id).length)
          throw Error('Grammar assistance unavailable.');
        // Assistance is monotonic within a turn; reference is stronger than inline help.
        // Like draft edits it does not consume an exercise transition.
        if (cp.grammarHelp === 'reference' || cp.grammarHelp === action.source) return;
        this.db.runSync(
          'UPDATE lesson_attempts SET checkpoint=?,updatedAt=? WHERE id=?',
          JSON.stringify({ ...cp, grammarHelp: action.source }),
          now,
          a.id,
        );
        return;
      }
      if (action.type === 'price_lookup') {
        if (cp.pending || ex?.kind !== 'multiple_choice' || !ex.priceLookup)
          throw Error('Price lookup unavailable.');
        if (!cp.priceLookup) edit({ ...cp, priceLookup: true });
        return;
      }
      if (action.type === 'tokens') {
        if (
          cp.pending ||
          ex?.kind !== 'token_build' ||
          new Set(action.tokens).size !== action.tokens.length ||
          action.tokens.some((t) => !cp.order.includes(t))
        )
          throw Error('Invalid construction');
        edit({ ...cp, tokens: action.tokens });
        return;
      }
      let pairRaw: string | undefined;
      if (action.type === 'endpoint') {
        if (cp.pending || ex?.kind !== 'matching' || !cp.board) return;
        const tile = action.endpoint,
          selected = cp.board.selected,
          page = boardPage(ex, cp);
        const p = ex.pairs.find((p) => p[tile.side] === tile.id);
        if (!p || !page[tile.side].includes(tile.id) || cp.board.resolved.includes(p.id)) return;
        if (!selected || selected.side === tile.side) {
          edit({ ...cp, board: { ...cp.board, selected: selected?.id === tile.id ? null : tile } });
          return;
        }
        pairRaw = JSON.stringify({ first: selected, second: tile.id });
      }
      if (action.type === 'submit' || action.type === 'endpoint') {
        if (!ex || cp.pending) return;
        let raw = action.type === 'submit' ? action.raw : pairRaw!;
        let result: Outcome;
        if (ex.kind === 'matching') {
          const board = cp.board!;
          if (raw === null) {
            const first = board.selected ?? {
              side: 'left',
              id: boardPage(ex, cp).left.find(
                (left) => !board.resolved.includes(ex.pairs.find((p) => p.left === left)!.id),
              )!,
            };
            raw = JSON.stringify({ first, second: null });
          } else if (!pairRaw) throw Error('Select a pair.');
          const { first, second } = JSON.parse(raw);
          const pair = assessedPair(ex, first, second)!;
          const past =
            this.db.getAllSync(
              "SELECT 1 FROM course_submissions s JOIN lesson_attempts a ON a.id=s.attemptId WHERE a.languageId=? AND a.courseId=? AND a.id!=? AND s.exerciseId=? AND json_extract(outcome,'$.pair.id')=? LIMIT 1",
              a.languageId,
              a.courseId,
              a.id,
              ex.id,
              pair.id,
            ).length > 0;
          result = evaluatePair(ex, cp, raw, a.revision, past);
          const updatedBoard = applyPair(ex, cp, result);
          cp = { ...cp, board: updatedBoard };
          // Commit correct intermediate matches and their acknowledgement together.
          if (result.classification === 'accepted' && updatedBoard.resolved.length < ex.pairs.length)
            advanceBy = 2;
        } else {
          if (ex.kind === 'token_build' && raw !== null && raw !== JSON.stringify(cp.tokens))
            throw Error('Construction changed');
          const model =
            ex.kind === 'multiple_choice'
              ? ex.choices.find((c) => c.id === ex.accepted[0])!.text
              : ex.accepted[0];
          const seen =
            this.db.getAllSync(
              `SELECT 1 FROM course_submissions s JOIN lesson_attempts a ON a.id=s.attemptId
            WHERE a.languageId=? AND a.courseId=? AND (s.exerciseId=? OR
              (json_extract(outcome,'$.capability.turn')=? AND json_extract(outcome,'$.model')=? AND json_extract(outcome,'$.classification')!='accepted')) LIMIT 1`,
              a.languageId,
              a.courseId,
              ex.id,
              ex.capability ?? null,
              model,
            ).length > 0;
          const wasRevealed = (exerciseId: string) =>
            this.db.getAllSync(
              "SELECT 1 FROM course_submissions WHERE exerciseId=? AND json_extract(outcome,'$.classification') != 'accepted' LIMIT 1",
              exerciseId,
            ).length > 0;
          const supportSource = ex.supportFrom?.exerciseId ?? ex.nounSupportFrom;
          result = evaluate(
            lesson,
            ex,
            a.revision,
            ex.id,
            raw,
            seen || !!cp.grammarHelp,
            !!supportSource && wasRevealed(supportSource),
            [
              ...ex.dimensionSupport?.flatMap(({ exerciseId, dimensions }) =>
                wasRevealed(exerciseId) ? dimensions : [],
              ) ?? [],
              ...(cp.priceLookup ? ['Written total'] : []),
            ],
          );
        }
        this.db.runSync(
          'INSERT INTO course_submissions VALUES(?,?,?,?,?,?,?,?,?,?)',
          a.id,
          ex.id,
          step.id,
          a.sequence + 1,
          cp.responses + 1,
          a.revision,
          raw,
          JSON.stringify(result),
          JSON.stringify(cp.grammarHelp
            ? { choices: cp.order, grammarHelp: cp.grammarHelp }
            : cp.priceLookup ? { choices: cp.order, priceLookup: true }
            : cp.board ? { left: cp.order, right: cp.board.right } : cp.order),
          now,
        );
        saved = result;
        cp = {
          ...cp,
          pending: advanceBy === 1,
          responses: cp.responses + 1,
          draft:
            (ex.kind === 'text_input' || ex.kind === 'transform') && raw !== null ? raw : cp.draft,
        };
      } else if (action.type === 'retry') {
        if (!ex || !cp.pending || !this.latest(a, ex.id)?.outcome.canRetry) return;
        cp = { ...cp, pending: false, draft: '', ...(cp.tokens ? { tokens: [] } : {}) };
      } else {
        if ((action.type === 'skip' && step.required) || (ex && !cp.pending)) return;
        if (ex?.kind === 'matching' && cp.board!.resolved.length < ex.pairs.length) {
          cp = { ...cp, pending: false };
        } else if (step.kind === 'checkpoint' && cp.child + 1 < step.children.length) {
          cp = enterStep(
            lesson,
            step.id,
            cp.child + 1,
            cp.acknowledged,
            cp.skipped,
            cp.variant,
            cp.practice,
            cp.foundationsCounterpart,
          );
        } else {
          const acknowledged = [...cp.acknowledged, step.id];
          const skipped = action.type === 'skip' ? [...cp.skipped, step.id] : cp.skipped;
          if (index === lesson.steps.length - 1 || (step.kind === 'checkpoint' && step.station && cp.practice)) {
            if (!cp.practice && a.lessonId === finnishExtensionExit.lessonId) {
              const plan = extensionStages.fi;
              const groups = courseUnits('fi').filter((group) => group.stageId === 'stage.a1-everyday');
              const requiredLessons = groups.flatMap((group) => group.lessons);
              const completed = this.completed('fi');
              const requiredStations = [finnishExtensionExit.opener, ...finnishExtensionExit.stations];
              if (groups.length !== plan.units || requiredLessons.length !== plan.lessons ||
                  !requiredLessons.every(({ lesson }) => lesson.id === a.lessonId || completed.has(lesson.id)) ||
                  !requiredStations.every((id) => acknowledged.includes(id)))
                throw Error('Complete the preceding lesson first.');
            }
            status = 'completed';
            cp = { ...cp, pending: false, acknowledged, skipped };
            if (!cp.practice && (!parallelRoute(step, cp.variant) ||
                lesson.id === confidenceExit.lessonId || lesson.id === finnishExtensionExit.lessonId))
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
            const next = lesson.steps[index + 1];
            cp = enterStep(
              lesson, next.id, 0, acknowledged, skipped,
              next.kind === 'checkpoint' && next.station ? cp.variant : undefined,
              undefined, cp.foundationsCounterpart,
            );
            this.introduce(unit, a.id, a.revision, cp, now);
          }
        }
      }
      this.db.runSync(
        'UPDATE lesson_attempts SET checkpoint=?,sequence=sequence+?,status=?,updatedAt=? WHERE id=?',
        JSON.stringify(cp),
        advanceBy,
        status,
        now,
        a.id,
      );
      return saved;
    });
  }
}
