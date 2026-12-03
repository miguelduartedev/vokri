import { openingUnit, resolveLesson } from '@/domain/course';
import { exerciseAt, boardPage } from '@/domain/course/interaction';
import type { LearningLanguage } from '@/domain/languages';
import type { CourseStore, Attempt } from '@/learning/course-store';
import type { LearningDatabase } from '@/learning/database';

export const cardsTables = [
  'enrolments',
  'ratings',
  'sessions',
  'session_cards',
  'review_state',
  'collections',
  'collection_members',
  'personal_entries',
];
export const courseTables = [
  'course_progress',
  'lesson_attempts',
  'course_submissions',
  'course_encounters',
  'course_completions',
];
export function inventory(db: LearningDatabase, tables: string[]) {
  return Object.fromEntries(
    tables.map((table) => [
      table,
      db.getAllSync('SELECT rowid,* FROM ' + table + ' ORDER BY rowid'),
    ]),
  );
}

// Exercise the same public transitions as the runner. The stop predicate observes committed cursors.
export function participate(
  course: CourseStore,
  language: LearningLanguage,
  stop: (a: Attempt) => boolean = () => false,
) {
  const { lesson } = openingUnit(language);
  let a = course.start(language);
  for (let transitions = 0; transitions < 64; transitions++) {
    if (a.status === 'completed' || stop(a)) return a;
    const cp = a.checkpoint;
    const ex = exerciseAt(lesson, cp.stepId, cp.child);
    const step = lesson.steps.find((s) => s.id === cp.stepId)!;
    course.act(
      a,
      ex && !cp.pending
        ? { type: 'submit', raw: null }
        : { type: step.required ? 'continue' : 'skip' },
    );
    a = course.current(language)!;
  }
  throw Error('Lesson did not complete.');
}

// Run an authored route through the same public actions used by the native controls.
export function walkLesson(
  course: CourseStore,
  a: Attempt,
  stop: (attempt: Attempt) => boolean = () => false,
  reveal = false,
) {
  const { lesson } = resolveLesson(a.languageId, a.lessonId);
  for (let i = 0; i < 300; i++) {
    if (a.status === 'completed' || stop(a)) return a;
    const cp = a.checkpoint,
      step = lesson.steps.find((s) => s.id === cp.stepId)!;
    const ex = exerciseAt(lesson, cp.stepId, cp.child, cp.variant);
    if (cp.pending || !ex) course.act(a, { type: step.required ? 'continue' : 'skip' });
    else if (reveal) course.act(a, { type: 'submit', raw: null });
    else if (ex.kind === 'matching') {
      const left = boardPage(ex, cp).left.find(
        (id) => !cp.board!.resolved.includes(ex.pairs.find((p) => p.left === id)!.id),
      )!;
      const pair = ex.pairs.find((p) => p.left === left)!;
      const side = cp.board!.selected ? 'left' : 'right';
      course.act(a, { type: 'endpoint', endpoint: { side, id: pair[side] } });
    } else if (
      ex.kind === 'token_build' &&
      JSON.stringify(cp.tokens) !== JSON.stringify(ex.sequences[0])
    ) {
      course.act(a, { type: 'tokens', tokens: ex.sequences[0] });
    } else
      course.act(a, {
        type: 'submit',
        raw: ex.kind === 'token_build' ? JSON.stringify(cp.tokens) : ex.accepted[0],
      });
    a = course.current(a.languageId, a.lessonId)!;
  }
  throw Error('Unfinished authored route');
}

// Localised packages may assign block identifiers without changing their manuscript content.
export function learningStepWithoutPresentationIds(step: { blocks?: { id?: string }[] }) {
  if (!step.blocks) return step;
  return { ...step, blocks: step.blocks.map(({ id: _presentationId, ...block }) => block) };
}
