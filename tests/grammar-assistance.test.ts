import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { courseLessons } from '@/domain/course';
import { exerciseAt } from '@/domain/course/interaction';
import { grammarAssistance } from '@/domain/course/grammar-enrichment';
import { migrateLearning } from '@/learning/database';
import { LearningStore } from '@/learning/store';
import { inspectCourse } from '@/backup/course-validation';
import { testDatabase } from './learning-db';
import { walkLesson } from './course-fixture';

const fixtures = [
  ['fi', 'lesson.fi-ext-housing.say-from-and-to', 'ex.fi-ext-housing.say-from-and-to.write-a-source'],
  ['fi', 'lesson.where-are-you.location-review', 'ex.where-are-you.location-review.final-in-shop'],
  ['sv', 'lesson.daily-timetable.lead-with-the-time', 'ex.daily-timetable.type-a-new-time-led-entry'],
] as const;

it.each(fixtures)('%s records scoped assistance durably and replays its explicit receipt', (language, lessonId, exerciseId) => {
  const dir = mkdtempSync(join(tmpdir(), 'vokri-grammar-'));
  const file = join(dir, 'study.db');
  let db = testDatabase(file);
  try {
    migrateLearning(db);
    let { course } = new LearningStore(db, () => true);
    const lessons = courseLessons(language);
    const target = lessons.findIndex((u) => u.lesson.id === lessonId);
    expect(target).toBeGreaterThan(0);
    for (const { lesson } of lessons.slice(0, target)) walkLesson(course, course.begin(language, lesson.id));
    const lesson = lessons[target].lesson;
    const exercise = lesson.exercises.find((e) => e.id === exerciseId)!;
    const current = () => course.current(language, lessonId)!;
    const start = walkLesson(course, course.begin(language, lessonId), ({ checkpoint }) =>
      exerciseAt(lesson, checkpoint.stepId, checkpoint.child, checkpoint.variant)?.id === exerciseId);
    expect(start.checkpoint.pending).toBe(false);
    expect(start.checkpoint.grammarHelp).toBeUndefined();
    const before = JSON.stringify(exercise);
    const guidance = JSON.stringify(grammarAssistance(language, exerciseId)).toLowerCase();
    for (const answer of exercise.accepted) expect(guidance).not.toContain(answer.toLowerCase().replace(/\.$/u, ''));
    course.draft(start, 'partial');
    course.act(current(), { type: 'grammar_help', source: 'hint' });
    expect(current().checkpoint).toMatchObject({ draft: 'partial', grammarHelp: 'hint', pending: false });
    expect(current().sequence).toBe(start.sequence);
    const first = current();
    course.act(first, { type: 'grammar_help', source: 'hint' });
    expect(current()).toEqual(first);
    inspectCourse(db);
    db.closeSync();
    db = testDatabase(file);
    ({ course } = new LearningStore(db, () => true));
    expect(current().id).toBe(start.id);
    expect(current().checkpoint).toMatchObject({ draft: 'partial', grammarHelp: 'hint' });
    course.act(current(), { type: 'grammar_help', source: 'reference' });
    course.act(current(), { type: 'grammar_help', source: 'hint' });
    expect(current().checkpoint.grammarHelp).toBe('reference');
    const result = course.act(current(), { type: 'submit', raw: exercise.accepted[0] });
    expect(result).toMatchObject({ classification: 'accepted', assisted: true, modality: 'supported_production' });
    expect(result!.observations.map((o) => o.target)).toEqual(exercise.scored);
    expect(JSON.stringify(exercise)).toBe(before);
    inspectCourse(db);
    const receipt = db.getAllSync<{ presented: string }>(
      'SELECT presented FROM course_submissions WHERE attemptId=? AND exerciseId=?', start.id, exerciseId)[0];
    expect(JSON.parse(receipt.presented)).toEqual({ choices: [], grammarHelp: 'reference' });
    // The marker is replay input, not a mutable inference from the current hint catalogue.
    db.runSync('UPDATE course_submissions SET presented=? WHERE attemptId=? AND exerciseId=?', '[]', start.id, exerciseId);
    expect(() => inspectCourse(db)).toThrow();
    db.runSync('UPDATE course_submissions SET presented=? WHERE attemptId=? AND exerciseId=?', receipt.presented, start.id, exerciseId);
    course.act(current(), { type: 'continue' });
    // Completed attempts retain their final checkpoint for historical replay.
    if (current().status === 'completed') {
      expect(current().checkpoint.grammarHelp).toBe('reference');
    } else {
      expect(current().checkpoint.grammarHelp).toBeUndefined();
      expect(exerciseAt(lesson, current().checkpoint.stepId, current().checkpoint.child, current().checkpoint.variant)?.id).not.toBe(exerciseId);
    }
    inspectCourse(db);
  } finally {
    db.closeSync();
    rmSync(dir, { recursive: true, force: true });
  }
});
