import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { parse } from 'csv-parse/sync';
import { inspectCourse } from '@/backup/course-validation';
import { inspectDatabase, schemaObjects } from '@/backup/validation';
import verbs from '@/content/course/fi-ext-verbs.json';
import housing from '@/content/course/fi-ext-housing.json';
import { courseLessons, courseUnits, finalFoundationsLesson, introductionForms, resolveLesson } from '@/domain/course';
import { extensionStages } from '@/domain/course/extension';
import { counterpartCueSets, evaluate, exerciseAt, normalizeResponse } from '@/domain/course/interaction';
import { referenceIndex } from '@/domain/course/references';
import { validateUnit, type CourseUnit } from '@/domain/course/schema';
import { authoredEncounterSense, authoredPresentation, authoredReference } from '@/i18n/authored-course';
import { stageName } from '@/i18n/education';
import { appLocales, counterpart } from '@/i18n/locale';
import { translator } from '@/i18n/messages';
import { currentLearningDatabaseVersion, migrateLearning } from '@/learning/database';
import { LearningStore } from '@/learning/store';
import { cardsTables, inventory, walkLesson } from './course-fixture';
import { testDatabase } from './learning-db';

const fi = courseLessons('fi');
const lessons = fi.filter(({ unitId }) => unitId === verbs.unitId || unitId === housing.unitId);
const shipped = fi.filter(({ stageId }) => stageId === 'stage.a1-foundations');
const lexical = (unit: CourseUnit) => unit.lesson.steps.flatMap((step) =>
  introductionForms(unit, step).filter(({ target }) => target.startsWith('vocab.')));
const rowKey = (lesson: string, word: string, form: string, role: string, sense: string) =>
  [lesson, word, form, role, sense].join('|');

it('ships the ten lessons with exact prerequisites, 140 minutes and the reserved first encounters', () => {
  const sources = [verbs, housing];
  expect(lessons.map(({ lesson }) => lesson.id)).toEqual([
    'routine-endings', 'ask-and-negate', 'choose-an-infinitive', 'check-a-shared-routine', 'arrange-a-task',
    'home-details', 'say-where', 'say-from-and-to', 'use-the-meeting-place', 'check-the-key-collection',
  ].map((key, i) => `lesson.${i < 5 ? 'fi-ext-verbs' : 'fi-ext-housing'}.${key}`));
  expect(lessons.reduce((minutes, { lesson }) => minutes + lesson.minutes[0], 0)).toBe(140);
  expect(courseUnits('fi').slice(0, 10).at(-1)?.unitId).toBe(housing.unitId);
  expect(extensionStages.fi).toMatchObject({ title: 'A1 Extension — Everyday Finnish', units: 8, lessons: 40 });

  for (const [i, unit] of lessons.entries()) {
    validateUnit(unit);
    expect(unit.lesson.prerequisites).toEqual([i ? lessons[i - 1].lesson.id : finalFoundationsLesson('fi').lesson.id]);
    expect(unit.source.contentRevision).toBe(1);
    expect(unit.lesson.normalization.profile).toBe('N1');
  }
  expect(lexical(lessons[4])).toEqual([]);
  expect(lexical(lessons[9])).toEqual([]);
  const rows = parse(readFileSync('docs/curriculum/vocabulary/finnish_a1_extension_vocabulary_occurrences.csv'), { columns: true }) as {
    unitId: string; lessonId: string; wordId: string; forms: string; role: string; sense: string;
  }[];
  const reserved = rows.filter(({ unitId }) => sources.some((pkg) => pkg.unitId === unitId));
  expect(Object.fromEntries(['P','R','M','F','Q'].map((role) => [role, reserved.filter((row) => row.role === role).length])))
    .toEqual({ P: 19, R: 11, M: 3, F: 12, Q: 5 });
  expect(reserved.filter(({ role }) => role === 'M').map(({ wordId }) => wordId))
    .toEqual(['vocab.me', 'vocab.auttaa', 'vocab.ovi']);
  expect(lessons.flatMap((unit) => lexical(unit).map(({ target, form, role, sense }) =>
    rowKey(unit.lesson.id, target, form, role, sense))).sort()).toEqual(
      reserved.flatMap((row) => row.forms.split(' | ').map((form) =>
        rowKey(row.lessonId, row.wordId, form, row.role === 'R' ? 'recognition' : 'production', row.sense))).sort());

  const throughHousing = [...shipped, ...lessons];
  const targets = new Set(throughHousing.flatMap(lexical).map(({ target }) => target));
  const productive = new Set(throughHousing.flatMap(lexical).filter(({ role }) => role === 'production').map(({ target }) => target));
  expect([targets.size, productive.size, targets.size - productive.size]).toEqual([226, 164, 62]);

  for (const pkg of sources) {
    const manuscript = readFileSync(pkg.source.manuscript, 'utf8');
    const authoredKeys = Array.from(manuscript.matchAll(/^\*\*Accepted\*\* (.+)$/gm), ([, line]) =>
      Array.from(line.matchAll(/`([^`]+)`/g), ([, answer]) => answer));
    expect(authoredKeys).toEqual(pkg.lessons.flatMap((l) => l.exercises.map((e) => e.accepted)));
    const authoredSources = Array.from(manuscript.matchAll(/^\x60{3}text\n([\s\S]*?)\n\x60{3}$/gm), ([, lines]) => lines);
    expect(authoredSources).toEqual(pkg.lessons.flatMap((l) => l.exercises.flatMap((e) => e.stimulus ? [e.stimulus] : [])));
  }
});

it('keeps App Language, bilingual cues, target-language material and scoped references independent', () => {
  const namedStage = {
    en: 'A1 Extension — Everyday Finnish', sv: 'A1 Fortsättning – Vardagsfinska', fi: 'A1-jatko – Arjen suomi',
  };
  for (const unit of lessons) {
    for (const locale of appLocales) {
      expect(stageName(unit, translator(locale).t)).toBe(namedStage[locale]);
      expect(counterpart(locale, 'automatic', 'fi')).toBe(locale === 'sv' ? 'sv' : 'en');
      const presentation = authoredPresentation(unit, locale, 'sv')!;
      for (const step of unit.lesson.steps) {
        if ('blocks' in step) {
          for (const block of presentation.blocks(step.id, step.blocks)) {
            const original = step.blocks.find((b) => b.id === block.id)!;
            if (block.kind === 'example') expect(block.text).toBe(original.text);
            if (original.translation) expect(block.translationLocale).toBe('sv');
          }
        }
        for (const { target, sense, form } of introductionForms(unit, step)) {
          if (!target.startsWith('vocab.')) continue;
          expect(authoredEncounterSense(unit.unitId, unit.lesson.id, step.id, target, 'sv', form, sense)).toBeTruthy();
        }
      }
      for (const ex of unit.lesson.exercises) {
        const rendered = presentation.exercise(ex.id, 'sv')!;
        expect(rendered.stimulus).toBeUndefined();
        if (!ex.cue) continue;
        expect(rendered.cue).toMatchObject({ locale: 'sv', text: expect.any(String) });
        expect(presentation.exercise(ex.id, 'fi')?.cue).toEqual({ locale: 'en', text: ex.cue.text });
        if (locale === 'fi') {
          // A Finnish instruction surrounding an independently translated fact card must not supply a solution.
          const instruction = normalizeResponse(rendered.instruction!, unit.lesson.normalization);
          for (const answer of ex.accepted)
            expect(instruction).not.toContain(normalizeResponse(answer, unit.lesson.normalization));
        }
      }
    }
  }
  const ref = referenceIndex('fi', [], new Set(), lessons).find(({ id }) => id === 'grammar.fi-ext-housing.outer-triplets')!;
  expect(authoredReference(ref, 'sv', 'en').meaning).toContain('yttre lokalkasusformerna');
});

function evaluateTurn(unit: CourseUnit, route: 'primary' | 'parallel', turn: number, answer: string | null, assisted = false) {
  const last = unit.lesson.steps.at(-1)!;
  if (last.kind !== 'checkpoint') throw Error('Missing checkpoint');
  const ex = exerciseAt(unit.lesson, last.id, turn, last.routes![route].id)!;
  return evaluate(unit.lesson, ex, 1, ex.id, answer, assisted);
}

it.each([
  ['primary', '18', '16', 'auttaa', 'ovella', 'kaupasta', 'kauppaan', 'afternoon', 'living'],
  ['parallel', '17', '19', 'siivota', 'pihalla', 'kirjastosta', 'kirjastoon', 'afternoon', 'bed'],
] as const)('checks the %s scenario facts, natural equivalents and separate evidence', (route, time, freshTime, action, point, from, to, viable, room) => {
  const verbs = lessons[4], housing = lessons[9];
  expect(evaluateTurn(verbs, route, 0, viable)).toMatchObject({ classification: 'accepted', assisted: false });
  expect(evaluateTurn(verbs, route, 0, 'morning')).toMatchObject({ classification: 'conflict' });
  expect(evaluateTurn(verbs, route, 1, `Kello ${time}:00 voin ${action}.`)).toMatchObject({
    classification: 'accepted', dimensions: { Activity: 'demonstrated', Availability: 'demonstrated' },
  });
  expect(evaluateTurn(verbs, route, 2, `Tuletko klo ${freshTime}.00?`)).toMatchObject({
    dimensions: { 'Question intent': 'demonstrated', Person: 'demonstrated', 'Question marking': 'demonstrated', Time: 'demonstrated' },
  });
  expect(evaluateTurn(verbs, route, 2, `Tulet kello ${freshTime}.`)).toMatchObject({
    classification: 'near', dimensions: { Person: 'demonstrated', 'Question marking': 'difficulty' },
  });
  expect(evaluateTurn(verbs, route, 2, `Tuletko kello ${freshTime}?`, true)).toMatchObject({
    modality: 'supported_production', capability: { assisted: true },
  });
  expect(evaluateTurn(housing, route, 0, room)).toMatchObject({ classification: 'accepted' });
  const hour = route === 'primary' ? 16 : 17;
  expect(evaluateTurn(housing, route, 1, `Kello ${hour}:00 odotan ${point}.`)).toMatchObject({
    classification: 'accepted', dimensions: { 'Meeting place': 'demonstrated', 'Meeting time': 'demonstrated' },
  });
  expect(evaluateTurn(housing, route, 1, `Odotan ${point}.`)).toMatchObject({
    classification: 'near', dimensions: { 'Meeting place': 'demonstrated' },
  });
  expect(evaluateTurn(housing, route, 2, to)).toMatchObject({
    classification: 'near', dimensions: { Place: 'demonstrated', Source: 'difficulty' },
  });
  expect(evaluateTurn(housing, route, 2, from)).toMatchObject({
    classification: 'accepted', dimensions: { Place: 'demonstrated', Source: 'demonstrated' },
  });
  expect(evaluateTurn(housing, route, 2, null)).toMatchObject({ classification: 'not_sure', assisted: true });
});

it('recovers both alternate checkpoints, preserving original foundations and unit receipts and frozen cues', () => {
  const dir = mkdtempSync(join(tmpdir(), 'vokri-fi-extension-'));
  const file = join(dir, 'course.db');
  let db = testDatabase(file);
  const reopen = () => {
    db.closeSync();
    db = testDatabase(file);
    return new LearningStore(db, () => true).course;
  };
  try {
    migrateLearning(db);
    let { course } = new LearningStore(db, () => true);
    expect(() => course.begin('fi', lessons[0].lesson.id)).toThrow('Complete the preceding lesson first.');
    const cards = inventory(db, cardsTables);
    for (const unit of shipped) walkLesson(course, course.begin('fi', unit.lesson.id));
    const foundations = course.foundationsReport('fi');
    expect(foundations).toHaveLength(8);
    expect(course.recommended('fi').lesson.id).toBe(lessons[0].lesson.id);
    expect(course.extensionReport('fi')).toEqual([]);
    expect(course.extensionComplete('fi')).toBe(false);

    for (const [index, unit] of lessons.entries()) {
      expect(course.recommended('fi').lesson.id).toBe(unit.lesson.id);
      const attempt = course.begin('fi', unit.lesson.id, { counterpart: 'sv' });
      expect(attempt.checkpoint.foundationsCounterpart).toBe('finnish-extension-sv-v1');
      if (index !== 4 && index !== 9) {
        walkLesson(course, attempt);
        continue;
      }

      const atWriting = walkLesson(course, attempt, ({ checkpoint }) => checkpoint.variant !== undefined && checkpoint.child === 1);
      expect(atWriting.checkpoint.disclosed).toHaveLength(1);
      course.draft(atWriting, 'Jag övar');
      const drafted = course.current('fi', unit.lesson.id)!;
      course = reopen();
      expect(course.begin('fi', unit.lesson.id, { counterpart: 'en' })).toEqual(drafted);
      const cue = counterpartCueSets[drafted.checkpoint.foundationsCounterpart!].counterpart;
      const ex = exerciseAt(unit.lesson, drafted.checkpoint.stepId, drafted.checkpoint.child, drafted.checkpoint.variant)!;
      expect(authoredPresentation(unit, 'fi', 'en')!.exercise(ex.id, cue)?.cue?.locale).toBe('sv');

      course.act(drafted, { type: 'submit', raw: ex.accepted[0] });
      const pending = course.current('fi', unit.lesson.id)!;
      course = reopen();
      expect(course.current('fi', unit.lesson.id)).toEqual(pending);
      const original = walkLesson(course, pending);
      expect(course.freshCheckpoint(original)).toBe(true);
      const receipts = inventory(db, ['course_completions']);
      const alternate = course.begin('fi', unit.lesson.id, { practice: true });
      expect(alternate.checkpoint.variant).toBe(index === 4 ? 'fi-verbs-parallel' : 'fi-housing-parallel');
      expect(alternate.checkpoint.foundationsCounterpart).toBeUndefined();
      walkLesson(course, alternate, () => false, true);
      expect(inventory(db, ['course_completions'])).toEqual(receipts);
      expect(course.foundationsReport('fi')).toEqual(foundations);
    }
    expect(course.completed('fi').size).toBe(56);
    expect(course.extensionComplete('fi')).toBe(false);
    expect(course.extensionReport('fi')).toEqual([]);
    expect(inventory(db, cardsTables)).toEqual(cards);
    expect(db.getAllSync('PRAGMA user_version')).toEqual([{ user_version: currentLearningDatabaseVersion }]);
    expect(db.getAllSync('SELECT * FROM grammar_sessions')).toEqual([]);
    inspectDatabase(db, schemaObjects(db));
    inspectCourse(db);

    db.execSync('PRAGMA query_only=OFF');
    const latest = course.current('fi', lessons[9].lesson.id)!;
    db.runSync("UPDATE lesson_attempts SET checkpoint=json_set(checkpoint,'$.foundationsCounterpart','finnish-a1-sv-v1') WHERE id=?", latest.id);
    expect(() => inspectCourse(db)).toThrow();
    expect(resolveLesson('fi', 'lesson.fi-ext-shopping.find-a-size').lesson.prerequisites)
      .toEqual([lessons.at(-1)?.lesson.id]);
  } finally {
    db.closeSync();
    rmSync(dir, { recursive: true, force: true });
  }
});
