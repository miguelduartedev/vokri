import { openingUnit } from '@/domain/course';
import { exerciseAt } from '@/domain/course/interaction';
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
