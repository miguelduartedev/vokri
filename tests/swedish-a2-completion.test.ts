import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse } from 'csv-parse/sync';
import { courseLessons, courseUnits, introductionForms, unitLessons } from '@/domain/course';
import { enterStep, evaluate, exerciseAt, isCheckpointStation } from '@/domain/course/interaction';
import { confidenceExit } from '@/domain/course/confidence';
import { confidenceReportCopy } from '@/i18n/confidence-report';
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

const first = 'lesson.small-talk.open-a-conversation';
const last = confidenceExit.lessonId;
const units = [
  ['small-talk', 'small-talk-and-personal-belongings', 23, 5, 77, { P: 6, R: 3, M: 4, N: 2, F: 2 }],
  ['study-and-work-plans', 'study-and-work-plans', 24, 7, 114, { P: 11, R: 6, M: 2 }],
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
  for (const { unitId, lesson, ...rest } of courseLessons('sv').slice(112)) {
    const unit = { unitId, lesson, ...rest };
    const source = authoredUnits[unitId]!;
    const translations = source.lessons[lesson.id];
    expect(Object.keys(translations.exercises).sort()).toEqual(lesson.exercises.map(({ id }) => id).sort());
    expect(Object.keys(translations.blocks).sort()).toEqual(lesson.steps.flatMap((step) =>
      'blocks' in step ? [step.id] : []).sort());
    expect(Object.keys(translations.checkpoints).sort()).toEqual(lesson.steps.flatMap((step) =>
      step.kind === 'checkpoint' ? [step.id] : []).sort());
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
        expect(copy.instruction ?? exercise.prompt).toBe(locale === 'en' ? exercise.prompt : translations.exercises[exercise.id].instruction[locale]);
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
  expect(materials.filter((material) => material.split(/\s+/).length >= 70).length).toBeGreaterThanOrEqual(3);
  const cumulative = new Map<string, 'production' | 'recognition'>();
  for (const unit of courseLessons('sv').slice(0)) {
    for (const step of unit.lesson.steps) {
      for (const form of introductionForms(unit, step)) {
        if (form.target.startsWith('sv-') && form.role !== 'support' && cumulative.get(form.target) !== 'production')
          cumulative.set(form.target, form.role);
      }
    }
  }
  expect(cumulative.size).toBe(391);
  expect([...cumulative.values()].filter((role) => role === 'production')).toHaveLength(277);
  expect([...cumulative.values()].filter((role) => role === 'recognition')).toHaveLength(114);
  expect(getVocabulary('sv')).toHaveLength(2000);
  expect(getVocabulary('fi')).toHaveLength(2000);
  const course = getVocabularyItem({ languageId: 'sv', wordId: 'sv-kurs-c742d2d8' })!;
  expect(vocabularyPresentation(course, counterpart('sv', 'fi', 'sv'), 'sv').meaning).toBe('kurssi');
  expect(vocabularyPresentation(course, counterpart('sv', 'sv', 'sv'), 'sv').meaningLocale).toBe('en');
  const learn = getVocabularyItem({ languageId: 'sv', wordId: 'sv-lara-d60b4d0f' })!;
  expect(vocabularyPresentation(learn, 'fi', 'fi').meaning).toBe('opettaa; oppia (lära sig)');
  const skill = unitLessons('sv', 'unit.study-and-work-plans')[1];
  expect(coursePresentation(skill, 'fi', 'fi').authored?.sense(
    'step.study-and-work-plans.skills-profiles', learn.wordId,
  )).toBe('oppia');
});

it('localises new Library explanations without changing Swedish examples', () => {
  const relative = referenceIndex('sv', [], new Set())
    .find(({ id }) => id === 'grammar.study-and-work-plans.relative-adverbs')!;
  expect(authoredReference(relative, 'fi', 'fi')).toMatchObject({
    title: 'Kielto relatiivilauseessa',
    blocks: [{ text: 'Jag söker en kurs som inte börjar så tidigt.', translation: 'Etsin kurssia, joka ei ala niin aikaisin.' },
      { text: 'Det är en grupp som redan har börjat.', translation: 'Se on ryhmä, joka on jo aloittanut.' }],
  });
});

it.each(['primary', 'parallel'] as const)('runs the %s exit route through disclosure, backup replay and independent reporting', (route) => {
  const dir = mkdtempSync(join(tmpdir(), 'vokri-confidence-'));
  const file = join(dir, 'learning.db');
  let db = testDatabase(file);
  migrateLearning(db);
  let store = new LearningStore(db, () => true);
  try {
    bilingualInventory(store);
    const unrelated = [...cardsTables, 'contextual_review', 'word_match', 'study_time'];
    const all = courseLessons('sv');
    expect(all).toHaveLength(124);
    expect(courseUnits('sv')).toHaveLength(24);
    expect(courseLessons('fi').filter(({ stageId }) => stageId === 'stage.a1-foundations')).toHaveLength(46);
    expect(courseUnits('fi').filter(({ stageId }) => stageId === 'stage.a1-foundations')).toHaveLength(8);
    expect(courseUnits('sv').filter((u) => u.stageId === confidenceExit.stageId)).toHaveLength(8);
    for (const { lesson } of all.slice(0, 112)) walkLesson(store.course, store.course.begin('sv', lesson.id));
    expect(store.wordMatch.start('sv', { source: 'learned', size: 10 })).toBeDefined();
    const untouched = inventory(db, unrelated);
    const a1 = [store.course.foundationsEvidence('sv'), store.course.extensionEvidence('sv')];
    expect(a1.every((report) => report.length > 0)).toBe(true);
    expect(store.course.recommended('sv').lesson.id).toBe(first);
    for (const { lesson } of all.slice(112, -1)) {
      expect(store.course.recommended('sv').lesson.id).toBe(lesson.id);
      if (lesson.id.endsWith('return-a-misplaced-object')) {
        const original = walkLesson(store.course, store.course.begin('sv', lesson.id),
          ({ checkpoint }) => checkpoint.variant === 'belongings-primary');
        const ask = walkLesson(store.course, original, ({ checkpoint }) => checkpoint.child === 1);
        store.course.draft(ask, 'Var hämtar du din kopp?');
        const saved = store.course.current('sv', lesson.id)!;
        db.closeSync();
        db = testDatabase(file);
        store = new LearningStore(db, () => true);
        expect(store.course.current('sv', lesson.id)).toEqual(saved);
        expect(walkLesson(store.course, saved).checkpoint.variant).toBe('belongings-primary');
        const alt = store.course.begin('sv', lesson.id, { practice: true });
        expect(alt.checkpoint.variant).toBe('belongings-parallel');
        expect(walkLesson(store.course, alt).status).toBe('completed');
      } else {
        expect(walkLesson(store.course, store.course.begin('sv', lesson.id)).status).toBe('completed');
      }
    }
    expect(store.course.confidenceComplete('sv')).toBe(false);
    expect(store.course.confidenceEvidence('sv')).toEqual([]);
    expect(store.course.encountered('sv')).toContain('sv-kurs-c742d2d8');
    const words = store.wordMatch.pool('sv', { source: 'unit', unitId: 'unit.study-and-work-plans' });
    expect(words.map(({ wordId }) => wordId)).toContain('sv-kurs-c742d2d8');
    const references = referenceIndex('sv', store.course.encounters('sv'), store.course.readSteps('sv'));
    expect(references.find(({ id }) => id === 'grammar.study-and-work-plans.relative-adverbs')?.met).toBe(true);
    const { lesson } = all.at(-1)!;
    expect(lesson.id).toBe(last);
    expect(store.course.recommended('sv').lesson.id).toBe(last);
    const initial = walkLesson(store.course, store.course.begin('sv', last),
      ({ checkpoint }) => checkpoint.stepId === confidenceExit.opener);
    const variant = route === 'primary' ? 'a2-confidence-primary' : 'a2-confidence-parallel';
    if (initial.checkpoint.variant !== variant) {
      // The public entry starts the primary route. Seed the parallel opener on this
      // disposable connection to exercise every continuation and restore path.
      const cp = enterStep(lesson, confidenceExit.opener, 0, initial.checkpoint.acknowledged, [], variant);
      db.runSync('UPDATE lesson_attempts SET checkpoint=? WHERE id=?', JSON.stringify(cp), initial.id);
    }
    const stations = lesson.steps.filter(isCheckpointStation);
    expect(stations.map((station) => station.id)).toEqual([confidenceExit.opener, ...confidenceExit.stations]);
    expect(stations.map((station) => [station.children.length, station.parallel?.length])).toEqual([[2, 2], [3, 3], [3, 3], [2, 2]]);
    const current = () => store.course.current('sv', last)!;
    const turn = () => exerciseAt(lesson, current().checkpoint.stepId, current().checkpoint.child, current().checkpoint.variant)!;
    const stop = (station: string, child: number) => walkLesson(store.course, current(),
      ({ checkpoint }) => checkpoint.stepId === station && checkpoint.child === child && !checkpoint.pending);
    const act = (raw: string | null) => store.course.act(current(), { type: 'submit', raw });
    const advance = () => store.course.act(current(), { type: 'continue' });
    stop(confidenceExit.stations[0], 0);
    expect(current().checkpoint.variant).toBe(variant);
    const wrongChoice = act('b')!;
    expect(wrongChoice).toMatchObject({ classification: 'conflict', dimensions: { Feasibility: 'difficulty' } });
    advance();
    stop(confidenceExit.stations[0], 2);
    expect(act(turn().accepted[0])).toMatchObject({ assistedDimensions: ['Preference', 'Reason'],
      dimensions: { Intention: 'demonstrated' } });
    advance();
    stop(confidenceExit.stations[1], 1);
    expect(current().checkpoint.variant).toBe(variant);
    expect(turn().stimulus).toBeNull();
    expect(turn().cue?.text).not.toContain('17.10');
    store.course.draft(current(), 'När ses vi?');
    expect(act('När ses vi?')).toMatchObject({ classification: 'conflict',
      dimensions: { 'Time question': 'demonstrated', 'Place question': 'difficulty' } });
    let pending = current();
    expect(pending.checkpoint.disclosed).not.toContainEqual(expect.stringContaining('-reply'));
    db.closeSync();
    db = testDatabase(file);
    store = new LearningStore(db, () => true);
    expect(current()).toEqual(pending);
    expect(store.course.latest(pending, turn().id)?.raw).toBe('När ses vi?');
    expect(() => inspectDatabase(db, schemaObjects(db))).not.toThrow();
    db.execSync('PRAGMA query_only=OFF');
    advance();
    expect(turn().stimulus).toBe(route === 'primary'
      ? 'Vi ses i rum 2 klockan 17.10, inte 15.45.' : 'Vi ses i rum 4 klockan 16.05, inte 15.15.');
    expect(act('b')).toMatchObject({ dimensions: { Place: 'demonstrated', Time: 'difficulty' } });
    expect(current().checkpoint.stepId).toBe(confidenceExit.stations[1]);
    advance();
    expect(current().checkpoint.stepId).toBe(confidenceExit.stations[2]);
    expect(current().checkpoint.variant).toBe(variant);
    const lines = turn().accepted[0];
    store.course.draft(current(), lines);
    pending = current();
    db.closeSync();
    db = testDatabase(file);
    store = new LearningStore(db, () => true);
    expect(current()).toEqual(pending);
    expect(act(lines)).toMatchObject({
      dimensions: { Action: 'demonstrated', Place: 'demonstrated', Time: 'demonstrated' },
      assistedDimensions: ['Place', 'Time'],
    });
    advance();
    expect(turn().accepted[0]).toBe(route === 'primary' ? 'Vet du när mötet börjar?' : 'Vet du när filmen börjar?');
    expect(act(null)).toMatchObject({ classification: 'not_sure' });
    expect(store.course.confidenceComplete('sv')).toBe(false);
    expect(() => inspectDatabase(db, schemaObjects(db))).not.toThrow();
    db.execSync('PRAGMA query_only=OFF');
    advance();
    expect(current().checkpoint.acknowledged).toEqual(lesson.steps.map(({ id }) => id));
    expect(store.course.confidenceComplete('sv')).toBe(true);
    expect(store.course.confidenceComplete('fi')).toBe(false);
    const report = store.course.confidenceEvidence('sv');
    expect(report.map(({ id }) => id)).not.toContain('confidence-opener-deadline');
    expect(Object.fromEntries(report.map(({ id, status }) => [id, status]))).toMatchObject({
      selection: 'Worth revisiting', preference: 'With support', reason: 'With support',
      askTime: 'Communicated independently in writing', askPlace: 'Worth revisiting',
      readRoom: 'Understood in writing', readTime: 'Worth revisiting',
      action: 'Communicated independently in writing', confirmTime: 'With support', grammar: 'With support',
    });
    for (const locale of appLocales)
      expect(report.map(({ id, status }) => confidenceReportCopy(locale, id, status).task).every(Boolean)).toBe(true);
    const receipts = inventory(db, ['course_completions']);
    for (const stationId of confidenceExit.stations) {
      const practice = store.course.begin('sv', last, { stationId });
      expect(practice.checkpoint.variant).toBe(route === 'primary' ? 'a2-confidence-parallel' : 'a2-confidence-primary');
      expect(walkLesson(store.course, practice).status).toBe('completed');
    }
    expect(inventory(db, ['course_completions'])).toEqual(receipts);
    expect(store.course.confidenceEvidence('sv')).toEqual(report);
    expect([store.course.foundationsEvidence('sv'), store.course.extensionEvidence('sv')]).toEqual(a1);
    expect(inventory(db, unrelated)).toEqual(untouched);
    expect(() => inspectDatabase(db, schemaObjects(db))).not.toThrow();
  } finally { db.closeSync(); rmSync(dir, { recursive: true, force: true }); }
}, 30_000);
