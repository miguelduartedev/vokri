import { inspectCourse } from '@/backup/course-validation';
import { inspectDatabase, schemaObjects } from '@/backup/validation';
import { courseLessons, introductionForms, resolveLesson } from '@/domain/course';
import { foundationsSamples } from '@/domain/course/foundations';
import { evaluate, exerciseAt } from '@/domain/course/interaction';
import { referenceIndex } from '@/domain/course/references';
import { contextualDisplayCue, currentContextualPrompt } from '@/domain/learning/contextual-review';
import { hour } from '@/domain/learning/review';
import { authoredFeedbackFor, authoredPresentation, authoredReference, foundationsReportLabel, unitTitle } from '@/i18n/authored-course';
import { appLocales, counterpart } from '@/i18n/locale';
import { migrateLearning } from '@/learning/database';
import { recordExposure } from '@/learning/review-state';
import { LearningStore } from '@/learning/store';
import { courseTables, inventory, walkLesson } from './course-fixture';
import { testDatabase } from './learning-db';

const lessons = courseLessons('fi').filter(({ stageId }) => stageId === 'stage.a1-foundations');
const intro = resolveLesson('fi', 'lesson.hello.i-am-you-are');
const cueId = 'ex.hello.i-am-you-are.introduce-aino';

it('registers the original eight units, 46 lessons and scoped Finnish teaching throughout', () => {
  expect(lessons).toHaveLength(46);
  expect(new Set(lessons.map(({ unitId }) => unitId)).size).toBe(8);
  expect(courseLessons('sv')).toHaveLength(124);
  for (const unit of lessons) {
    for (const locale of appLocales) {
      const expected = locale === 'sv' ? 'sv' : 'en';
      expect(counterpart(locale, 'automatic', 'fi')).toBe(expected);
      expect(counterpart(locale, 'sv', 'fi')).toBe('sv');
      expect(counterpart(locale, 'fi', 'fi')).toBe('en');
      const view = authoredPresentation(unit, locale, 'sv')!;
      expect(unitTitle(unit, locale)).toBeTruthy();
      if (locale !== 'en') {
        expect(view.title).toBeTruthy();
        expect(view.objective).toBeTruthy();
        expect(view.completion).toBeTruthy();
      }
      for (const step of unit.lesson.steps) {
        for (const { target, form, sense } of introductionForms(unit, step))
          expect(view.sense(step.id, target, form, sense)).toBeTruthy();
        if (step.kind === 'checkpoint' && locale !== 'en') expect(view.checkpoint(step.id)?.instruction).toBeTruthy();
      }
      for (const exercise of unit.lesson.exercises) {
        expect(view.exercise(exercise.id)).toBeTruthy();
        if (view.exercise(exercise.id, 'sv')?.cue)
          expect(view.exercise(exercise.id, 'fi')?.cue?.locale).toBe('en');
      }
    }
  }
});

it('uses App Language for a Finnish grammar label even when the exercise counterpart is English', () => {
  const unit = resolveLesson('fi', 'lesson.where-are-you.going-to');
  const step = unit.lesson.steps.find(({ id }) => id.endsWith('.location-versus-destination'))!;
  const entry = introductionForms(unit, step).find(({ target }) => target === 'grammar.location-vs-destination')!;
  expect(authoredPresentation(unit, 'fi', 'en')?.sense(step.id, entry.target, entry.form, entry.sense))
    .toBe('Sijainnista ja määränpäästä kysyminen');
  expect(authoredPresentation(unit, 'en', 'sv')?.sense(step.id, entry.target, entry.form, entry.sense))
    .toBe(entry.sense);
});

it('preserves the pilot cue, Finnish model and counterpart-specific example glosses', () => {
  const view = authoredPresentation(intro, 'fi', 'sv')!;
  expect(view.exercise(cueId, 'sv')?.cue).toEqual({ locale: 'sv', text: 'Jag är Aino' });
  expect(view.exercise(cueId, 'fi')?.cue).toEqual({ locale: 'en', text: 'I am Aino' });
  const step = intro.lesson.steps.find(({ id }) => id.endsWith('.introduction-chunks'))!;
  if (!('blocks' in step)) throw Error('Expected the pilot introduction.');
  const blocks = view.blocks(step.id, step.blocks);
  expect(blocks.find(({ text }) => text.includes('Olen Aino.'))?.text).toBe('Olen Aino. — “Jag är Aino.”');
  const english = authoredPresentation(intro, 'fi', 'fi')!.blocks(step.id, step.blocks);
  expect(english.find(({ text }) => text.includes('Olen Aino.'))?.text).toBe('Olen Aino. — “I am Aino.”');

  const reference = referenceIndex('fi', [], new Set()).find(({ id }) => id === 'grammar.personal-pronouns-mina-sina')!;
  const translated = authoredReference(reference, 'sv', 'sv');
  expect(translated.title).toBe('Personliga pronomen');
  expect(translated.blocks.some(({ text }) => text === 'minä — “jag”')).toBe(true);
});

it('preserves scenario order and targeted corrections in both counterpart languages', () => {
  const unit = resolveLesson('fi', 'lesson.getting-around.simple-directions');
  const id = 'ex.getting-around.simple-directions.route-sequence';
  const route = unit.lesson.exercises.find((e) => e.id === id)!;
  const copy = authoredPresentation(unit, 'fi', 'sv')!;
  expect(copy.exercise(id, 'sv')?.stimulus).toBeUndefined();
  expect(copy.exercise(id, 'sv')?.choice('a')).toBe('rakt fram → vänster → höger');
  expect(copy.exercise(id, 'en')?.choice('a')).toBeUndefined();
  expect(authoredPresentation(unit, 'en', 'sv')?.exercise(id, 'sv')?.instruction).toContain('Which route');
  expect(authoredPresentation(unit, 'en', 'en')?.exercise(id, 'en')?.instruction).toBeUndefined();

  const outcome = evaluate(unit.lesson, route, 1, id, 'b', false);
  expect(outcome.classification).toBe('conflict');
  expect(authoredFeedbackFor(unit, route, { raw: 'b', outcome }, 'sv')).toContain('vasemmalle');

  const finalId = 'ex.getting-around.simple-directions.a1-integrated-three-lines';
  const final = copy.exercise(finalId, 'sv')!;
  expect(final.cue?.text).toContain('(1) Hej! Jag är Aino. (2) I dag dricker jag kaffe. (3) Jag är på väg till centrum.');
  expect(final.cue?.text).not.toContain('Tänään juon kahvia');
});

it('resumes historical English attempts and new Swedish cues through drafts and pending feedback', () => {
  const db = testDatabase();
  try {
    migrateLearning(db);
    const store = new LearningStore(db, () => true);
    for (const [index, unit] of lessons.slice(0, 3).entries()) {
      const attempt = store.course.begin('fi', unit.lesson.id, { counterpart: index === 1 ? 'en' : 'sv' });
      const marker = index === 1 ? undefined : 'finnish-a1-sv-v1';
      expect(attempt.checkpoint.foundationsCounterpart).toBe(marker);
      const active = walkLesson(store.course, attempt, ({ checkpoint }) => {
        const exercise = exerciseAt(unit.lesson, checkpoint.stepId, checkpoint.child, checkpoint.variant);
        return (index === 1 ? exercise?.id === cueId : exercise?.kind === 'text_input') && !checkpoint.pending;
      });
      store.course.draft(active, 'Olen');
      const reloaded = new LearningStore(db, () => true).course;
      const resumed = reloaded.begin('fi', unit.lesson.id, { counterpart: index === 1 ? 'sv' : 'en' });
      expect(resumed.checkpoint).toMatchObject({ draft: 'Olen', pending: false });
      expect(resumed.checkpoint.foundationsCounterpart).toBe(marker);
      reloaded.act(resumed, { type: 'submit', raw: null });
      expect(reloaded.current('fi', unit.lesson.id)?.checkpoint).toMatchObject({ pending: true });
      inspectCourse(db);
      expect(walkLesson(reloaded, reloaded.current('fi', unit.lesson.id)!).status).toBe('completed');
    }
  } finally { db.closeSync(); }
});

it('preserves the original Finnish completion evidence and localises the eight written observations', () => {
  const db = testDatabase();
  try {
    migrateLearning(db);
    const { course } = new LearningStore(db, () => true);
    for (const unit of lessons) {
      expect(course.foundationsComplete('fi')).toBe(false);
      walkLesson(course, course.begin('fi', unit.lesson.id, { counterpart: 'sv' }));
    }
    expect(course.foundationsComplete('fi')).toBe(true);
    expect(course.foundationsComplete('sv')).toBe(false);
    const rows = course.foundationsReport('fi');
    expect(rows.map(({ turn }) => turn)).toEqual(foundationsSamples.fi.map(({ turn }) => turn));
    const before = inventory(db, courseTables);
    for (const locale of ['sv', 'fi'] as const) {
      for (const row of rows) {
        const copy = foundationsReportLabel(locale, row, 'fi');
        expect(copy.detail).not.toBe(row.detail);
        expect(copy.label).not.toBe(row.label);
      }
    }
    expect(inventory(db, courseTables)).toEqual(before);
  } finally { db.closeSync(); }
});

it('freezes the narrow Swedish contextual cue and validates it in the current backup reader', () => {
  const db = testDatabase();
  try {
    migrateLearning(db);
    const now = Date.UTC(2026, 11, 3, 10);
    const store = new LearningStore(db, () => true, () => now);
    const ref = { languageId: 'fi', wordId: 'vocab.maanantai', direction: 'production' } as const;
    const prompt = currentContextualPrompt(ref.languageId, ref.wordId, ref.direction)!;
    for (const unit of lessons) {
      const attempt = store.course.begin('fi', unit.lesson.id);
      if (unit.lesson.id === prompt.exercise.lessonId) {
        walkLesson(store.course, attempt, ({ checkpoint }) => checkpoint.stepId === prompt.stepId);
        break;
      }
      walkLesson(store.course, attempt);
    }
    store.enrol('fi', [ref.wordId]);
    recordExposure(db, ref, now - 8 * hour);
    store.startReview('fi', undefined, 'sv');
    const session = store.current('fi')!;
    const [card] = store.cards(session.id);
    expect(store.contextualReview(session.id)).toHaveLength(1);
    const snapshot = store.flashcardSnapshot(session.id, card);
    expect(contextualDisplayCue(prompt, snapshot)).toEqual({ locale: 'sv', text: 'måndag' });
    const recovered = new LearningStore(db, () => true, () => now);
    recovered.startReview('fi', undefined, 'en');
    expect(recovered.flashcardSnapshot(session.id, card)).toEqual(snapshot);
    expect(() => inspectDatabase(db, schemaObjects(db))).not.toThrow();
  } finally { db.closeSync(); }
});

it('uses the reached occurrence sense for Swedish Word Match without rewriting its English meaning', () => {
  const db = testDatabase();
  try {
    migrateLearning(db);
    const store = new LearningStore(db, () => true);
    for (const unit of lessons.slice(0, 5))
      walkLesson(store.course, store.course.begin('fi', unit.lesson.id));
    const config = { source: 'unit', unitId: 'unit.hello' } as const;
    const english = store.wordMatch.pool('fi', config).find(({ wordId }) => wordId === 'vocab.hei');
    const swedish = store.wordMatch.pool('fi', config, 'sv').find(({ wordId }) => wordId === 'vocab.hei');
    expect(english).toMatchObject({ target: 'hei', english: 'hi or hello on arrival' });
    expect(swedish).toMatchObject({ target: 'hei', english: 'hi or hello on arrival', translation: { locale: 'sv', text: 'hej när du hälsar' } });
  } finally { db.closeSync(); }
});
