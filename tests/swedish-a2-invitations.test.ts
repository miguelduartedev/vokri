import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse } from 'csv-parse/sync';
import { courseLessons, courseUnits, introductionForms, unitLessons } from '@/domain/course';
import { evaluate, exerciseAt } from '@/domain/course/interaction';
import { referenceIndex } from '@/domain/course/references';
import { validateUnit } from '@/domain/course/schema';
import { authoredReference, authoredUnits, unitTitle } from '@/i18n/authored-course';
import { coursePresentation, vocabularyPresentation } from '@/i18n/education';
import { appLocales, counterpart } from '@/i18n/locale';
import { getVocabulary, getVocabularyItem } from '@/domain/vocabulary/registry';
import { LearningStore } from '@/learning/store';
import { migrateLearning } from '@/learning/database';
import { inspectDatabase, schemaObjects } from '@/backup/validation';
import { bilingualInventory } from './backup-inventory';
import { cardsTables, inventory, walkLesson } from './course-fixture';
import { testDatabase } from './learning-db';

const first = 'lesson.shared-occasions.read-an-invitation';
const last = 'lesson.invitation-replies.send-an-invitation-reply';
const units = [
  ['shared-occasions', 'holidays-and-traditions', 21, 5, 75, { P: 9, R: 5, M: 1 }],
  ['invitation-replies', 'invitations-and-etiquette', 22, 6, 91, { P: 10, R: 2, M: 1, N: 1 }],
] as const;
const root = 'docs/curriculum/swedish/';
const load = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const records = (file: string) => Array.from(readFileSync(file, 'utf8').matchAll(/^~~~json\n(.*)\n~~~$/gm),
  ([, record]) => JSON.parse(record));
const ledger = parse(readFileSync(root + 'vocabulary/a2_foundations_vocabulary_occurrences.csv'), { columns: true }) as {
  unitId: string; lessonId: string; role: string; wordId: string; forms: string; sense: string;
}[];

it.each(units)('encodes Unit %s from its complete manuscript and exact occurrence ledger',
  (key, filename, number, length, minutes, counts) => {
    const unitId = 'unit.' + key;
    const pkg = load('src/content/course/sv-' + filename + '.json');
    const overlay = load('src/i18n/course/sv-' + filename + '.json');
    const manuscript = records(pkg.source.manuscript);
    const { lessons, ...metadata } = pkg;
    expect(manuscript.shift()).toEqual(metadata);
    const all = courseLessons('sv');
    const newLessons = unitLessons('sv', unitId);
    expect(newLessons).toHaveLength(length);
    expect(newLessons.reduce((total, { lesson }) => total + lesson.minutes[0], 0)).toBe(minutes);
    const observed: string[] = [];
    for (const [i, unit] of newLessons.entries()) {
      validateUnit(unit);
      const { lesson } = unit;
      expect(lesson.prerequisites).toEqual([all[all.indexOf(unit) - 1].lesson.id]);
      const { steps, exercises, ...heading } = lessons[i];
      expect(manuscript.shift()).toEqual(heading);
      for (const step of steps) {
        expect(manuscript.shift()).toEqual(step);
        const ids = step.exerciseId ? [step.exerciseId] : [...step.children ?? [], ...step.parallel ?? []];
        for (const id of ids) {
          expect(manuscript.shift()).toEqual(exercises.find((e: { id: string }) => e.id === id));
        }
      }
      for (const step of lesson.steps) {
        for (const { target, role, form, sense } of introductionForms(unit, step)) {
          if (target.startsWith('sv-')) observed.push([lesson.id, target, role, form, sense].join('|'));
        }
      }
    }
    const originalOverlay = manuscript.shift();
    if (key === 'shared-occasions') {
      const id = 'ex.shared-occasions.new-guest';
      for (const lesson of Object.values(originalOverlay.lessons)) {
        const { exercises } = lesson as { exercises: Record<string, { instruction?: unknown }> };
        if (exercises[id]) delete exercises[id].instruction;
      }
    }
    expect(overlay).toMatchObject(originalOverlay);
    expect(manuscript).toEqual([]);
    const formal = ledger.filter((row) => row.unitId === unitId && row.wordId && row.role !== 'U');
    const roles = Object.fromEntries([...new Set(formal.map((row) => row.role))]
      .map((role) => [role, formal.filter((row) => row.role === role).length]));
    expect(roles).toEqual(counts);
    expect(observed.sort()).toEqual(formal.flatMap(({ lessonId, forms, role, wordId, sense }) =>
      forms.split(' | ').map((form) => [lessonId, wordId, role === 'R' ? 'recognition' : 'production', form, sense].join('|'))).sort());

    const fixtures = records(root + `authoring/unit-${number}-${filename}-coverage-and-qa.md`);
    for (const { exercise, raw, classification, dimensions } of fixtures) {
      const unit = newLessons.find(({ lesson }) => lesson.exercises.some(({ id }) => id === exercise))!;
      const ex = unit.lesson.exercises.find(({ id }) => id === exercise)!;
      const result = evaluate(unit.lesson, ex, 1, ex.id, raw, false);
      expect([exercise, raw, result.classification]).toEqual([exercise, raw, classification]);
      if (Object.keys(dimensions).length) expect(result.dimensions).toMatchObject(dimensions);
    }
  });

it('keeps canonical Swedish learning material and has a complete stable presentation overlay for every lesson', () => {
  const materials: string[] = [];
  for (const { unitId, lesson, ...rest } of courseLessons('sv').slice(101, 112)) {
    const unit = { unitId, lesson, ...rest };
    const source = authoredUnits[unitId]!;
    const translations = source.lessons[lesson.id];
    expect(Object.keys(translations.exercises).sort()).toEqual(lesson.exercises.map(({ id }) => id).sort());
    expect(Object.keys(translations.blocks).sort()).toEqual(lesson.steps.flatMap((step) =>
      'blocks' in step ? [step.id] : []).sort());
    expect(Object.keys(translations.checkpoints).sort()).toEqual(lesson.steps.flatMap((step) =>
      step.kind === 'checkpoint' ? [step.id] : []));
    for (const locale of appLocales) {
      const counterpartLocale = counterpart(locale, 'automatic', 'sv');
      const p = coursePresentation(unit, locale, counterpartLocale);
      expect(p.title).toBe(locale === 'en' ? lesson.title : translations.title[locale]);
      expect(p.objective).toBe(locale === 'en' ? lesson.objective : translations.objective[locale]);
      expect(unitTitle(unit, locale)).toBe(locale === 'en' ? unit.unitTitle : source.unitTitle[locale]);
      for (const step of lesson.steps) {
        if (!('blocks' in step)) continue;
        const localBlocks = p.authored?.blocks(step.id, step.blocks)!;
        expect(localBlocks.map(({ id }) => id)).toEqual(step.blocks.map(({ id }) => id));
        expect(Object.keys(translations.blocks[step.id]).sort()).toEqual(step.blocks.map(({ id }) => id).sort());
        for (const [i, block] of step.blocks.entries()) {
          if (!translations.blocks[step.id][block.id!].text) expect(localBlocks[i].text).toBe(block.text);
          if (block.kind === 'example') expect(localBlocks[i].translation)
            .toBe(counterpartLocale === 'fi' ? translations.blocks[step.id][block.id!].translation?.fi : block.translation);
        }
      }
      for (const exercise of lesson.exercises) {
        const copy = p.authored?.exercise(exercise.id)!;
        const authored = translations.exercises[exercise.id];
        const instruction = locale === 'en' ? authored.cue?.instructionEnglish ?? exercise.prompt : authored.instruction[locale];
        expect(copy.instruction ?? exercise.prompt).toBe(instruction);
        if (authored.cue) expect(copy.cue?.text).toBe(authored.cue.english);
        if (exercise.cue) expect(exercise.cue.language).toBe('en');
        if (exercise.kind === 'text_input' && exercise.selfCheck)
          for (const item of exercise.selfCheck) {
            if (typeof item === 'string') throw Error('A new checklist requires stable IDs');
            expect(copy.checklist(item.id) ?? item.text).toBe(locale === 'en' ? item.text : translations.exercises[exercise.id].checklist?.[item.id]?.[locale]);
          }
      }
    }
    materials.push(...lesson.exercises.flatMap(({ stimulus }) => stimulus ? [stimulus] : []));
  }
  expect(materials.filter((material) => material.split(/\s+/).length >= 70)).toHaveLength(12);
  const cumulative = new Map<string, 'production' | 'recognition'>();
  for (const unit of courseLessons('sv').slice(0, 112)) {
    for (const step of unit.lesson.steps) {
      for (const form of introductionForms(unit, step)) {
        if (form.target.startsWith('sv-') && form.role !== 'support' && cumulative.get(form.target) !== 'production')
          cumulative.set(form.target, form.role);
      }
    }
  }
  expect(cumulative.size).toBe(365);
  expect([...cumulative.values()].filter((role) => role === 'production')).toHaveLength(254);
  expect([...cumulative.values()].filter((role) => role === 'recognition')).toHaveLength(111);
  expect(getVocabulary('sv')).toHaveLength(2000);
  expect(getVocabulary('fi')).toHaveLength(2000);
  const event = getVocabularyItem({ languageId: 'sv', wordId: 'sv-fest-e6885d4f' })!;
  expect(vocabularyPresentation(event, counterpart('sv', 'fi', 'sv'), 'sv').meaning).toBe('juhla');
  expect(vocabularyPresentation(event, counterpart('sv', 'sv', 'sv'), 'sv').meaningLocale).toBe('en');
});

it('localises new Library reference titles, example meanings and source trails', () => {
  const reference = referenceIndex('sv', [], new Set()).find(({ id }) => id === 'grammar.invitation-replies.embedded-time')!;
  const finnish = authoredReference(reference, 'fi', 'fi');
  expect(finnish.title).toBe('Epäsuorat aikaa koskevat kysymykset');
  expect(finnish.blocks[0]).toMatchObject({ text: 'När börjar festen?', translation: 'Milloin juhla alkaa?' });
  expect(finnish.sources[0]).toMatchObject({ unit: 'Kutsut ja kohtelias viestintä', title: 'Kysy ajankohtaa epäsuorasti' });
});

it('completes both routes and preserves drafts, checkpoints, receipts, and unrelated learner data', () => {
  const directory = mkdtempSync(join(tmpdir(), 'vokri-invitation-'));
  const file = join(directory, 'learning.db');
  let db = testDatabase(file);
  migrateLearning(db);
  let store = new LearningStore(db, () => true);
  try {
    bilingualInventory(store);
    const all = courseLessons('sv');
    const unrelated = [...cardsTables, 'contextual_review', 'word_match', 'study_time'];
    const baseline = inventory(db, unrelated);
    for (const { lesson } of all.slice(0, 101)) walkLesson(store.course, store.course.begin('sv', lesson.id));
    const a1 = store.course.extensionEvidence('sv');
    expect(store.course.recommended('sv').lesson.id).toBe(first);
    for (const { lesson } of all.slice(101, 112)) {
      expect(store.course.recommended('sv').lesson.id).toBe(lesson.id);
      const isInvitation = lesson.id === last;
      const isOccasion = lesson.id.endsWith('relay-a-celebration-plan');
      let attempt = store.course.begin('sv', lesson.id);
      if (isInvitation || isOccasion) {
        attempt = walkLesson(store.course, attempt, ({ checkpoint }) => checkpoint.stepId.endsWith(
          isInvitation ? 'invitation-free-writing' : 'host-message-practice'));
        const draft = 'Vi ses på lördag. Jag har hämtat nyckeln.';
        store.course.draft(attempt, draft);
        const saved = store.course.current('sv', lesson.id)!;
        db.closeSync();
        db = testDatabase(file);
        store = new LearningStore(db, () => true);
        expect(store.course.current('sv', lesson.id)).toEqual(saved);
        attempt = walkLesson(store.course, saved, ({ checkpoint }) => !!checkpoint.variant);
        const exercise = exerciseAt(lesson, attempt.checkpoint.stepId, 0, attempt.checkpoint.variant)!;
        expect(exercise.stimulus).not.toContain('Ja, 17.00 passar');
        const raw = isInvitation && exercise.kind === 'text_input'
          ? exercise.lineKeys!.map((keys) => keys[0]).join('\n')
          : exercise.accepted[0];
        store.course.act(attempt, { type: 'submit', raw });
        const pending = store.course.current('sv', lesson.id)!;
        db.closeSync();
        db = testDatabase(file);
        store = new LearningStore(db, () => true);
        expect(store.course.current('sv', lesson.id)).toEqual(pending);
        expect(pending.checkpoint.child).toBe(0);
        const next = walkLesson(store.course, pending, ({ checkpoint }) => checkpoint.child === 1);
        if (isInvitation) expect(exerciseAt(lesson, next.checkpoint.stepId, 1, next.checkpoint.variant)?.stimulus)
          .toBe('Ja, 17.00 passar. Kan du ta med bröd?');
        attempt = next;
        if (isInvitation) {
          store.course.act(next, { type: 'submit', raw: 'b' });
          let turn = store.course.current('sv', lesson.id)!;
          store.course.act(turn, { type: 'continue' });
          turn = store.course.current('sv', lesson.id)!;
          const follow = exerciseAt(lesson, turn.checkpoint.stepId, 2, turn.checkpoint.variant)!;
          const receipt = store.course.act(turn, { type: 'submit', raw: follow.accepted[0] });
          expect(receipt).toMatchObject({
            dimensions: { 'Plan status': 'demonstrated', 'Next action': 'demonstrated' },
            assistedDimensions: ['Plan status', 'Next action'],
          });
          attempt = store.course.current('sv', lesson.id)!;
        }
      }
      const main = walkLesson(store.course, attempt);
      expect(main.status).toBe('completed');
      if (isInvitation || isOccasion) {
        const receipts = inventory(db, ['course_completions']);
        const alt = store.course.begin('sv', lesson.id, { practice: true });
        expect(alt.checkpoint.variant).toBe(isInvitation ? 'invite-parallel' : 'occasion-parallel');
        // One supported response must allow progress and preserve the original completion.
        store.course.act(alt, { type: 'submit', raw: null });
        walkLesson(store.course, store.course.current('sv', lesson.id)!);
        expect(inventory(db, ['course_completions'])).toEqual(receipts);
      }
    }
    expect(courseUnits('sv').slice(0, 22).at(-1)?.unitId).toBe('unit.invitation-replies');
    expect(store.course.completed('sv').size).toBe(112);
    expect(courseLessons('fi').filter(({ stageId }) => stageId === 'stage.a1-foundations')).toHaveLength(46);
    expect(store.course.recommended('sv').lesson.id).toBe('lesson.small-talk.open-a-conversation');
    expect(store.course.extensionEvidence('sv')).toEqual(a1);
    expect(inventory(db, unrelated)).toEqual(baseline);
    expect(() => inspectDatabase(db, schemaObjects(db))).not.toThrow();
  } finally { db.closeSync(); rmSync(directory, { recursive: true, force: true }); }
}, 30_000);
