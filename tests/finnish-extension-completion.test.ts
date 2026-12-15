import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inspectCourse } from '@/backup/course-validation';
import { courseLessons, resolveLesson } from '@/domain/course';
import { finnishExtensionExit, finnishReport } from '@/domain/course/extension';
import { enterStep, exerciseAt } from '@/domain/course/interaction';
import { authoredPresentation, extensionReportLabel } from '@/i18n/authored-course';
import { currentLearningDatabaseVersion, migrateLearning } from '@/learning/database';
import { LearningStore } from '@/learning/store';
import { type Attempt } from '@/learning/course-store';
import { inventory, walkLesson } from './course-fixture';
import { testDatabase } from './learning-db';

const fi = courseLessons('fi');
const exitUnit = resolveLesson('fi', finnishExtensionExit.lessonId);

function activeExercise(a: Attempt) {
  const { stepId, child, variant } = a.checkpoint;
  return exerciseAt(resolveLesson('fi', a.lessonId).lesson, stepId, child, variant);
}

it.each(['primary', 'parallel'] as const)('restores the complete %s sitting, freezes cues and keeps its report after alternate practice', (route) => {
  const dir = mkdtempSync(join(tmpdir(), 'fi-extension-exit-'));
  const file = join(dir, 'learner.db');
  let db = testDatabase(file);
  let { course } = new LearningStore(db, () => true);
  const recover = (expected: Attempt) => {
    db.closeSync();
    db = testDatabase(file);
    course = new LearningStore(db, () => true).course;
    expect(course.current('fi', expected.lessonId)).toEqual(expected);
    inspectCourse(db);
    return expected;
  };
  try {
    migrateLearning(db);
    for (const { lesson } of fi.slice(0, -1)) {
      expect(course.recommended('fi').lesson.id).toBe(lesson.id);
      const a = course.begin('fi', lesson.id);
      walkLesson(course, a);
      if (lesson.id === 'lesson.fi-ext-work.settle-a-shift-change' && route === 'primary') {
        const original = inventory(db, ['course_completions']);
        const alt = course.begin('fi', lesson.id, { practice: true, counterpart: 'sv' });
        expect(alt.checkpoint.variant).toBe('fi-work-parallel');
        const request = walkLesson(course, alt, (attempt) => attempt.checkpoint.child === 1);
        course.act(request, { type: 'submit', raw: null });
        const pending = course.current('fi', lesson.id)!;
        expect(activeExercise(pending)?.stimulus).toBeNull();
        course.act(pending, { type: 'continue' });
        const reply = course.current('fi', lesson.id)!;
        expect(activeExercise(reply)?.stimulus).toBe('Sopii. Annan avaimen hänelle.');
        expect(course.act(reply, { type: 'submit', raw: 'right' })).toMatchObject({ assisted: false });
        walkLesson(course, course.current('fi', lesson.id)!);
        expect(inventory(db, ['course_completions'])).toEqual(original);
      }
    }
    const foundation = course.foundationsReport('fi');
    expect(foundation).toHaveLength(8);
    expect(course.extensionComplete('fi')).toBe(false);
    expect(course.extensionReport('fi')).toEqual([]);

    let a = course.begin('fi', exitUnit.lesson.id, { counterpart: 'sv' });
    expect(a.checkpoint.variant).toBe('fi-extension-primary');
    const variant = route === 'primary' ? 'fi-extension-primary' : 'fi-extension-parallel';
    if (route === 'parallel') {
      // Use the reserved parallel version as a full disposable first sitting.
      // Production starts primary and offers parallel in station practice.
      const checkpoint = enterStep(exitUnit.lesson, finnishExtensionExit.opener, 0, [], [], variant,
        undefined, 'finnish-extension-sv-v1');
      db.runSync('UPDATE lesson_attempts SET checkpoint=? WHERE id=?', JSON.stringify(checkpoint), a.id);
      a = course.current('fi', exitUnit.lesson.id)!;
    }
    const find = (turn: string) => walkLesson(course, a, (at) => activeExercise(at)?.capability === turn && !at.checkpoint.pending);
    a = find('ask-place');
    expect(a.checkpoint.acknowledged).toEqual([finnishExtensionExit.opener, finnishExtensionExit.stations[0]]);
    expect(a.checkpoint.variant).toBe(variant);
    expect(activeExercise(a)?.stimulus).toBeNull();
    course.draft(a, 'Missä');
    a = recover(course.current('fi', exitUnit.lesson.id)!);
    expect(course.begin('fi', exitUnit.lesson.id, { counterpart: 'en' })).toEqual(a);
    expect(a.checkpoint.foundationsCounterpart).toBe('finnish-extension-sv-v1');
    const cue = authoredPresentation(exitUnit, 'fi', 'en')!.exercise(activeExercise(a)!.id, 'sv')!.cue;
    expect(cue?.locale).toBe('sv');

    course.act(a, { type: 'submit', raw: null });
    a = recover(course.current('fi', exitUnit.lesson.id)!);
    expect(a.checkpoint.pending).toBe(true);
    expect(activeExercise(a)?.stimulus).toBeNull();
    course.act(a, { type: 'continue' });
    a = recover(course.current('fi', exitUnit.lesson.id)!);
    expect(activeExercise(a)?.stimulus).toBe(route === 'primary' ? 'Odotan oven vieressä.' : 'Odotan pöydän edessä.');
    expect(activeExercise(a)?.cue).toBeUndefined();
    expect(course.act(a, { type: 'submit', raw: 'correct' })).toMatchObject({ assisted: false, modality: 'written_recognition' });
    a = course.current('fi', exitUnit.lesson.id)!;
    expect(activeExercise(a)?.capability).toBe('read-place');
    expect(a.checkpoint.pending).toBe(true);
    course.act(a, { type: 'continue' });
    a = course.current('fi', exitUnit.lesson.id)!;
    expect(activeExercise(a)?.cue?.text).toContain(route === 'primary' ? '15.45' : '13.45');
    course.act(a, { type: 'submit', raw: route === 'primary' ? 'Tapaamme oven vieressä kello 16.' : 'Tapaamme pöydän edessä kello 14.' });
    a = find('probe-source');
    a = recover(a);
    expect(a.checkpoint.variant).toBe(variant);
    expect(activeExercise(a)?.stimulus).toBe('Myöhemmin tulen ___.');
    a = find('probe-object');
    a = recover(a);
    expect(activeExercise(a)?.stimulus).toBe('Luen ___ kokonaan illalla.');
    course.act(a, { type: 'submit', raw: route === 'primary' ? 'kirjan' : 'viestin' });
    a = recover(course.current('fi', exitUnit.lesson.id)!);
    expect(a.checkpoint.pending).toBe(true);
    expect(course.completed('fi').size).toBe(85);
    expect(course.extensionComplete('fi')).toBe(false);
    expect(course.extensionReport('fi')).toEqual([]);
    course.act(a, { type: 'continue' });
    const first = recover(course.current('fi', exitUnit.lesson.id)!);
    expect(first.checkpoint.acknowledged).toEqual([finnishExtensionExit.opener, ...finnishExtensionExit.stations]);
    expect(course.completed('fi').size).toBe(86);
    expect(course.extensionComplete('fi')).toBe(true);
    const report = course.extensionReport('fi');
    expect(report.map(({ id }) => id)).toEqual(finnishReport.samples.map(({ id }) => id));
    expect(report).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'missing-place', label: 'With support' }),
      expect.objectContaining({ id: 'reply-place', label: 'Understood in writing' }),
      expect.objectContaining({ id: 'confirm-place', label: 'Communicated independently in writing' }),
      expect.objectContaining({ id: 'confirm-time', label: 'Worth revisiting' }),
    ]));
    expect(extensionReportLabel('sv', report.find(({ id }) => id === 'confirm-time')!, 'fi')).toMatchObject({
      detail: 'Bekräfta det ändrade klockslaget',
      revisitLessonId: 'lesson.fi-ext-visits.offer-another-plan',
    });
    expect(() => course.begin('fi', first.lessonId, { stationId: finnishExtensionExit.opener })).toThrow();
    expect(() => course.begin('fi', first.lessonId, { practice: true })).toThrow();
    const receipts = inventory(db, ['course_completions']);
    for (const stationId of finnishExtensionExit.stations) {
      const practice = course.begin('fi', first.lessonId, { stationId, counterpart: 'sv' });
      expect(practice.checkpoint.variant).toBe(route === 'primary' ? 'fi-extension-parallel' : 'fi-extension-primary');
      expect(walkLesson(course, practice).checkpoint.acknowledged).toEqual([stationId]);
      expect(course.extensionReport('fi')).toEqual(report);
    }
    expect(inventory(db, ['course_completions'])).toEqual(receipts);
    expect(course.foundationsReport('fi')).toEqual(foundation);
    expect(course.extensionReport('sv')).toEqual([]);
    expect(db.getAllSync('PRAGMA user_version')).toEqual([{ user_version: currentLearningDatabaseVersion }]);
    expect(db.getAllSync('SELECT * FROM grammar_sessions')).toEqual([]);
    inspectCourse(db);
  } finally {
    db.closeSync();
    rmSync(dir, { recursive: true, force: true });
  }
}, 45_000);
