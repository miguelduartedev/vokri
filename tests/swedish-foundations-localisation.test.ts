import { evaluate, exerciseAt } from '@/domain/course/interaction';
import { courseLessons, introductionForms, resolveLesson } from '@/domain/course';
import { referenceIndex } from '@/domain/course/references';
import { authoredEncounterSense, authoredFeedbackFor, authoredReference, foundationsReportLabel, unitTitle } from '@/i18n/authored-course';
import { coursePresentation } from '@/i18n/education';
import { migrateLearning } from '@/learning/database';
import { LearningStore } from '@/learning/store';
import { testDatabase } from './learning-db';
import { cardsTables, inventory, walkLesson } from './course-fixture';

const foundations = courseLessons('sv').filter((unit) => unit.stageId === 'stage.a1-foundations');
const exerciseId = 'ex.belongings.book-in-your-hands';

test.each(['sv', 'fi'] as const)('presents all Swedish Foundations lessons in %s', (locale) => {
  expect(foundations).toHaveLength(46);
  expect(new Set(foundations.map(({ unitId }) => unitId)).size).toBe(9);
  for (const unit of foundations) {
    const presentation = coursePresentation(unit, locale, 'fi');
    expect(unitTitle(unit, locale)).toBeTruthy();
    expect(presentation.objective).toBeTruthy();
    for (const step of unit.lesson.steps) {
      if ('blocks' in step) {
        expect(presentation.blocks(step.id)?.map(({ id }) => id)).toEqual(step.blocks.map(({ id }) => id));
        for (const { target, form, sense } of introductionForms(unit, step)) {
          expect(presentation.authored?.sense(step.id, target, form, sense)).toBeTruthy();
        }
      }
      if (step.kind === 'checkpoint') expect(presentation.authored?.checkpoint(step.id)?.instruction).toBeTruthy();
    }
  }
});

test('labels the frozen counterpart and leaves the authored Swedish answer and feedback contract intact', () => {
  const unit = resolveLesson('sv', 'lesson.belongings.declare-an-item');
  const ex = unit.lesson.exercises.find(({ id }) => id === exerciseId)!;
  const before = JSON.stringify(ex);
  for (const app of ['en', 'sv', 'fi'] as const) {
    const copy = coursePresentation(unit, app).authored!;
    expect(copy.exercise(exerciseId, 'fi')?.cue).toEqual({ locale: 'fi', text: 'Minulla on kirja.' });
    expect(copy.exercise(exerciseId, 'sv')?.cue).toEqual({ locale: 'en', text: 'I have a book' });
  }
  expect(JSON.stringify(ex)).toBe(before);
  const wrong = Object.keys(ex.feedback.specific)[0];
  const outcome = evaluate(unit.lesson, ex, unit.source.contentRevision, ex.id, wrong, false, false, []);
  expect(authoredFeedbackFor(unit, ex, { outcome, raw: wrong }, 'fi')).toBeTruthy();
  expect(outcome).toEqual(evaluate(unit.lesson, ex, unit.source.contentRevision, ex.id, wrong, false, false, []));
});

test('resumes the saved attempt counterpart, draft and pending outcome while conserving learner schedules', () => {
  const db = testDatabase();
  migrateLearning(db);
  try {
    let course = new LearningStore(db, () => true).course;
    const target = foundations[1];
    walkLesson(course, course.begin('sv', foundations[0].lesson.id));
    const a = walkLesson(course, course.begin('sv', target.lesson.id, { counterpart: 'fi' }), (a) =>
      exerciseAt(target.lesson, a.checkpoint.stepId, a.checkpoint.child)?.kind === 'text_input');
    const before = inventory(db, cardsTables);
    course.draft(a, 'Hej');
    course = new LearningStore(db, () => true).course;
    const reopened = course.begin('sv', target.lesson.id, { counterpart: 'en' });
    expect(reopened).toMatchObject({ id: a.id, checkpoint: { foundationsCounterpart: 'fi-v1', draft: 'Hej' } });
    course.act(reopened, { type: 'submit', raw: null });
    expect(course.current('sv', target.lesson.id)?.checkpoint).toMatchObject({ pending: true, foundationsCounterpart: 'fi-v1' });
    expect(inventory(db, cardsTables)).toEqual(before);
  } finally { db.closeSync(); }
});

test('preserves the Foundation report identity and scoped Course vocabulary', () => {
  const words = referenceIndex('sv', [], new Set(), foundations);
  const grammar = words.find((entry) => entry.id === 'grammar.direct-yes-no-question')!;
  expect(authoredReference(grammar, 'fi', 'en').title).not.toBe(grammar.title);
  const unit = resolveLesson('sv', 'lesson.belongings.declare-an-item');
  for (const step of unit.lesson.steps) {
    if (!('blocks' in step)) continue;
    for (const { target, form, sense } of introductionForms(unit, step)) {
      expect(authoredEncounterSense(unit.unitId, unit.lesson.id, step.id, target, 'fi', form, sense)).toBeTruthy();
    }
  }
  expect(authoredEncounterSense(unit.unitId, unit.lesson.id, 'step.belongings.declare-possession',
    'sv-ha-bc2d586d', 'fi', 'har', 'to have an item')).toBe('jollakulla on jotakin');
  expect(foundationsReportLabel('sv', { turn: 'visitor-question', label: 'Worth revisiting', detail: 'Ask for the visitor’s missing detail', modelOpened: false }))
    .toMatchObject({ label: 'Värt att öva igen', revisit: true });
});

test('keeps canonical matching slots and Swedish tiles when setting Finnish labels', () => {
  const unit = resolveLesson('sv', 'lesson.belongings.declare-an-item');
  const ex = unit.lesson.exercises.find((e) => e.kind === 'matching')!;
  if (ex.kind !== 'matching') throw new Error('Expected matching');
  const copy = coursePresentation(unit, 'sv').authored!.exercise(ex.id, 'fi');
  for (const pair of ex.pairs) {
    expect(copy?.pair(pair.id, 'leftText')).toBeUndefined();
    expect(copy?.pair(pair.id, 'rightText')).toBeTruthy();
  }
});
