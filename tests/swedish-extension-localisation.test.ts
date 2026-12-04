import { inspectCourse } from '@/backup/course-validation';
import { courseLessons, introductionForms, resolveLesson } from '@/domain/course';
import { extensionExit } from '@/domain/course/extension';
import { evaluate, exerciseAt } from '@/domain/course/interaction';
import { authoredFeedbackFor, authoredPresentation, extensionReportLabel } from '@/i18n/authored-course';
import { migrateLearning } from '@/learning/database';
import { LearningStore } from '@/learning/store';
import { walkLesson } from './course-fixture';
import { testDatabase } from './learning-db';

const extension = courseLessons('sv').filter((unit) => unit.stageId === 'stage.a1-everyday');

it('covers every Extension lesson and scoped form without translating Swedish learning material', () => {
  expect(extension).toHaveLength(34);
  expect(new Set(extension.map((unit) => unit.unitId)).size).toBe(7);
  for (const unit of extension) {
    for (const locale of ['sv', 'fi'] as const) {
      const copy = authoredPresentation(unit, locale, 'fi')!;
      expect(copy.title).toBeTruthy();
      expect(copy.objective).toBeTruthy();
      for (const step of unit.lesson.steps) {
        if ('blocks' in step) {
          const blocks = copy.blocks(step.id, step.blocks);
          step.blocks.forEach((block, index) => {
            if (block.kind !== 'example') return;
            expect(blocks[index].text).toBe(block.text);
            if (block.translation) expect(blocks[index]).toHaveProperty('translation', expect.any(String));
          });
        }
        for (const form of introductionForms(unit, step)) {
          expect(copy.sense(step.id, form.target, form.form, form.sense)).toBeTruthy();
        }
      }
      for (const exercise of unit.lesson.exercises) {
        const presentation = copy.exercise(exercise.id, 'fi')!;
        expect(presentation.instruction).toBeTruthy();
        if (presentation.cue) {
          expect(presentation.cue.locale).toBe('fi');
          expect(copy.exercise(exercise.id, 'sv')?.cue?.locale).toBe('en');
        }
      }
    }
  }
  expect(courseLessons('sv')).toHaveLength(124);
  expect(courseLessons('fi').filter(({ stageId }) => stageId === 'stage.a1-foundations')).toHaveLength(46);
});

it('keeps canonical grading and uses specific translated wrong-turn feedback', () => {
  const unit = resolveLesson('sv', extensionExit.lessonId);
  const exercise = unit.lesson.exercises.find((e) => e.id === 'ex.keeping-in-touch.exit-parallel-opener-reply')!;
  const wrong = evaluate(unit.lesson, exercise, 1, exercise.id, 'a', false);
  expect(wrong.classification).toBe('conflict');
  const copy = authoredFeedbackFor(unit, exercise, { raw: 'a', outcome: wrong }, 'fi');
  expect(copy).toBeTruthy();
  expect(copy).not.toEqual(wrong.feedback);
  expect(evaluate(unit.lesson, exercise, 1, exercise.id, 'b', false).classification).toBe('accepted');
});

it('freezes new Finnish cues and retains staged disclosure and original reports through recovery', () => {
  const db = testDatabase();
  try {
    migrateLearning(db);
    const { course } = new LearningStore(db, () => true);
    for (const { lesson } of courseLessons('sv')) {
      if (lesson.id === extensionExit.lessonId) break;
      walkLesson(course, course.begin('sv', lesson.id));
    }
    const unit = resolveLesson('sv', extensionExit.lessonId);
    const exerciseId = (attempt: ReturnType<typeof course.begin>) => {
      const cp = attempt.checkpoint;
      return exerciseAt(unit.lesson, cp.stepId, cp.child, cp.variant)?.id;
    };
    const question = 'ex.keeping-in-touch.exit-primary-meeting-question';
    const reply = 'ex.keeping-in-touch.exit-primary-meeting-read';
    const booking = 'ex.keeping-in-touch.exit-primary-booking-update';
    const attempt = walkLesson(course, course.begin('sv', unit.lesson.id, { counterpart: 'fi' }),
      (a) => exerciseId(a) === question);
    expect(attempt.checkpoint).toMatchObject({ variant: 'extension-primary', foundationsCounterpart: 'extension-fi-v1' });
    course.act(attempt, { type: 'submit', raw: 'Var ska vi ses?' });
    const recovered = new LearningStore(db, () => true).course;
    const pending = recovered.begin('sv', unit.lesson.id, { counterpart: 'en' });
    expect(pending.checkpoint.pending).toBeDefined();
    expect(pending.checkpoint.disclosed ?? []).not.toContain(question);
    expect(pending.checkpoint.foundationsCounterpart).toBe('extension-fi-v1');
    const station = authoredPresentation(unit, 'sv', 'fi')?.checkpoint(extensionExit.stations[1]);
    expect(station?.fact(question, 'fi')).toBe('Ystävä: Vänta vid hållplatsen.');
    inspectCourse(db);
    recovered.act(pending, { type: 'continue' });
    const disclosed = recovered.current('sv', unit.lesson.id)!;
    expect(exerciseId(disclosed)).toBe(reply);
    expect(disclosed.checkpoint.disclosed).toContain(question);
    expect(disclosed.checkpoint.disclosed).not.toContain(booking);
    const done = walkLesson(recovered, disclosed);
    expect(done.status).toBe('completed');
    const original = recovered.extensionReport('sv');
    expect(original).toHaveLength(10);
    for (const row of original) {
      expect(extensionReportLabel('fi', row).detail).not.toEqual(row.detail);
    }
    const practice = recovered.begin('sv', unit.lesson.id,
      { stationId: extensionExit.stations[1], counterpart: 'en' });
    expect(practice.checkpoint.variant).toBe('extension-parallel');
    expect(practice.checkpoint.foundationsCounterpart).toBeUndefined();
    walkLesson(recovered, practice, () => false, true);
    expect(recovered.extensionReport('sv')).toEqual(original);
    inspectCourse(db);
  } finally {
    db.closeSync();
  }
});
