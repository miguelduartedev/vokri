import { inspectCourse } from '@/backup/course-validation';
import { courseLessons, introductionForms, resolveLesson } from '@/domain/course';
import { confidenceExit, confidenceSamples } from '@/domain/course/confidence';
import { evaluate, exerciseAt } from '@/domain/course/interaction';
import { authoredFeedbackFor, authoredPresentation } from '@/i18n/authored-course';
import { confidenceReportCopy } from '@/i18n/confidence-report';
import { migrateLearning } from '@/learning/database';
import { LearningStore } from '@/learning/store';
import { walkLesson } from './course-fixture';
import { testDatabase } from './learning-db';

const a2 = courseLessons('sv').filter((unit) => unit.stageId === 'stage.a2-confidence');

it('covers every implemented Swedish lesson and preserves assessed Swedish A2 materials', () => {
  expect(courseLessons('sv')).toHaveLength(124);
  expect(courseLessons('fi').filter(({ stageId }) => stageId === 'stage.a1-foundations')).toHaveLength(46);
  expect(a2).toHaveLength(44);
  expect(new Set(a2.map(({ unitId }) => unitId)).size).toBe(8);
  for (const unit of courseLessons('sv')) {
    for (const locale of ['sv', 'fi'] as const) {
      const copy = authoredPresentation(unit, locale, 'fi')!;
      expect(copy.title).toBeTruthy();
      expect(copy.objective).toBeTruthy();
      if (unit.stageId !== 'stage.a2-confidence') continue;
      for (const step of unit.lesson.steps) {
        for (const form of introductionForms(unit, step))
          expect(copy.sense(step.id, form.target, form.form, form.sense)).toBeTruthy();
        if (!('blocks' in step)) continue;
        const translated = copy.blocks(step.id, step.blocks);
        step.blocks.forEach((block, i) => {
          if (block.kind === 'example') expect(translated[i].text).toBe(block.text);
          if (block.translation) expect(translated[i].translation).toBeTruthy();
          if (block.id === 'listings') expect(translated[i].text).toBe(block.text);
        });
      }
      for (const exercise of unit.lesson.exercises) {
        const item = copy.exercise(exercise.id, 'fi')!;
        expect(item.instruction).toBeTruthy();
        if (exercise.cue?.language === 'en') {
          expect(item.cue?.locale).toBe('fi');
          expect(copy.exercise(exercise.id, 'sv')?.cue).toEqual({ locale: 'en', text: exercise.cue.text });
        }
        if (exercise.kind === 'text_input' && exercise.selfCheck)
          for (const line of exercise.selfCheck)
            expect(typeof line === 'string' ? undefined : item.checklist(line.id)).toBeTruthy();
      }
    }
  }
});

it('localises the original correction branch and keeps self-assessment outside grammar evidence', () => {
  const unit = resolveLesson('sv', 'lesson.food-preferences.agree-on-a-shopping-list');
  const ex = unit.lesson.exercises.find((e) => e.id === 'ex.food-preferences.meal-primary-select')!;
  const wrong = evaluate(unit.lesson, ex, 1, ex.id, 'b', false);
  const correction = authoredFeedbackFor(unit, ex, { raw: 'b', outcome: wrong }, 'fi');
  expect(wrong.classification).toBe('conflict');
  expect(correction).toBeTruthy();
  expect(correction).not.toEqual(wrong.feedback);

  const writing = resolveLesson('sv', 'lesson.working-day.give-the-purpose');
  const exDraft = writing.lesson.exercises.find((e) => e.id === 'ex.working-day.shift-own-message')!;
  const result = evaluate(writing.lesson, exDraft, 1, exDraft.id, 'Jag kan komma på eftermiddagen.', false);
  expect(result).toMatchObject({ classification: 'unresolved', observations: [], model: exDraft.accepted[0] });
  expect(result.capability).toBeUndefined();

  const invitation = resolveLesson('sv', 'lesson.invitation-replies.send-an-invitation-reply');
  const copy = authoredPresentation(invitation, 'fi', 'en')!;
  const choice = 'ex.invitation-replies.invite-primary-read';
  expect(copy.exercise(choice, 'en', true)?.choice('a')).toBe('Klo 17.00 on vahvistettu. Tuo leipää.');
  expect(copy.exercise(choice, 'en')?.choice('a')).toBeUndefined();
  expect(copy.exercise(choice, 'fi')?.choice('a')).toBe('Klo 17.00 on vahvistettu. Tuo leipää.');
});

it('preserves new cue sets, drafts, canonical replies and the original A2 report through recovery and alternate practice', () => {
  const db = testDatabase();
  try {
    migrateLearning(db);
    const { course } = new LearningStore(db, () => true);
    for (const { lesson } of courseLessons('sv')) {
      if (lesson.id === confidenceExit.lessonId) break;
      const attempt = course.begin('sv', lesson.id);
      if (lesson.id === 'lesson.working-day.give-the-purpose') {
        const unit = resolveLesson('sv', lesson.id);
        const writing = walkLesson(course, attempt, ({ checkpoint: c }) =>
          exerciseAt(unit.lesson, c.stepId, c.child, c.variant)?.id === 'ex.working-day.shift-own-message');
        course.draft(writing, 'Jag kan komma efter lunch.');
        const recovered = course.begin('sv', lesson.id, { counterpart: 'fi' });
        expect(recovered.checkpoint).toMatchObject({ draft: 'Jag kan komma efter lunch.', pending: false });
        expect(recovered.checkpoint.foundationsCounterpart).toBeUndefined();
        walkLesson(course, recovered);
      } else walkLesson(course, attempt);
    }
    const unit = resolveLesson('sv', confidenceExit.lessonId);
    const exerciseId = (a: ReturnType<typeof course.begin>) => {
      const cp = a.checkpoint;
      return exerciseAt(unit.lesson, cp.stepId, cp.child, cp.variant)?.id;
    };
    const inquiry = 'ex.study-and-work-plans.exit-primary-inquiry';
    const reply = 'ex.study-and-work-plans.exit-primary-reply';
    const query = walkLesson(course, course.begin('sv', unit.lesson.id, { counterpart: 'fi' }),
      (a) => exerciseId(a) === inquiry);
    expect(query.checkpoint).toMatchObject({ variant: 'a2-confidence-primary', foundationsCounterpart: 'confidence-fi-v1' });
    course.act(query, { type: 'submit', raw: 'Vet du när och var vi ses?' });
    const recovered = new LearningStore(db, () => true).course;
    const pending = recovered.begin('sv', unit.lesson.id, { counterpart: 'en' });
    expect(exerciseId(pending)).toBe(inquiry);
    expect(pending.checkpoint).toMatchObject({ pending: true, foundationsCounterpart: 'confidence-fi-v1' });
    inspectCourse(db);
    recovered.act(pending, { type: 'continue' });
    const disclosed = recovered.current('sv', unit.lesson.id)!;
    expect(exerciseId(disclosed)).toBe(reply);
    const actualReply = unit.lesson.exercises.find(({ id }) => id === reply)!;
    expect(actualReply.stimulus).toBe('Vi ses i rum 2 klockan 17.10, inte 15.45.');
    expect(authoredPresentation(unit, 'fi', 'fi')?.exercise(reply, 'fi')?.stimulus).toBeUndefined();
    expect(walkLesson(recovered, disclosed).status).toBe('completed');
    const original = recovered.confidenceEvidence('sv');
    expect(original.map(({ id }) => id)).toEqual(confidenceSamples.map(({ id }) => id));
    expect(original).toHaveLength(17);
    for (const { id, status } of original) {
      for (const locale of ['en', 'sv', 'fi'] as const)
        expect(confidenceReportCopy(locale, id, status)).toMatchObject({ label: expect.any(String), task: expect.any(String) });
    }
    const foundations = recovered.foundationsEvidence('sv');
    const extension = recovered.extensionEvidence('sv');
    const practice = recovered.begin('sv', unit.lesson.id, { stationId: confidenceExit.stations[1], counterpart: 'en' });
    expect(practice.checkpoint.variant).toBe('a2-confidence-parallel');
    expect(practice.checkpoint.foundationsCounterpart).toBe('confidence-en-v1');
    walkLesson(recovered, practice, () => false, true);
    expect(recovered.confidenceEvidence('sv')).toEqual(original);
    expect(recovered.foundationsEvidence('sv')).toEqual(foundations);
    expect(recovered.extensionEvidence('sv')).toEqual(extension);
    inspectCourse(db);
  } finally {
    db.closeSync();
  }
});

it('keeps the Unit 21 guest description independent when the app is in Swedish', () => {
  const unit = resolveLesson('sv', 'lesson.shared-occasions.describe-the-person');
  const id = 'ex.shared-occasions.new-guest';
  const exercise = unit.lesson.exercises.find((candidate) => candidate.id === id)!;
  const presentation = authoredPresentation(unit, 'sv', 'fi')?.exercise(id, 'fi');
  expect(presentation?.instruction).toContain('relativ bisats');
  expect(presentation?.cue).toEqual({ locale: 'fi', text: 'Ystävä etsii vierasta, joka asuu asemalla. Käytä ruotsin sanaa gästen.' });
  for (const answer of exercise.accepted) {
    expect(presentation?.instruction?.toLowerCase()).not.toContain(answer.toLowerCase());
    expect(presentation?.cue?.text.toLowerCase()).not.toContain(answer.toLowerCase());
  }
});
