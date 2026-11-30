import { unitLessons, unitCompletionCopy } from '@/domain/course';
import { practicalProgress } from '@/domain/course/progress';
import { reachedWords, referenceIndex } from '@/domain/course/references';
import { inspectCourse } from '@/backup/course-validation';
import { migrateLearning } from '@/learning/database';
import { LearningStore } from '@/learning/store';
import { testDatabase } from './learning-db';
import { bilingualInventory } from './backup-inventory';
import { walkLesson, inventory, cardsTables } from './course-fixture';

it.each([false, true])(
  'completes People & Things with bounded evidence and intact learner history (reveal %s)',
  (reveal) => {
    const db = testDatabase();
    migrateLearning(db);
    const store = new LearningStore(db, () => true),
      { course } = store;
    bilingualInventory(store);
    const before = inventory(db, cardsTables);
    const units = unitLessons('fi', 'unit.people-and-things');
    expect(() => course.begin('fi', units[0].lesson.id)).toThrow(/preceding/);
    for (const u of unitLessons('fi')) walkLesson(course, course.begin('fi', u.lesson.id));
    const helloWords = () => reachedWords('fi', 'unit.hello', course.encounters('fi'));
    const original = helloWords();
    const reached = () => reachedWords('fi', units[0].unitId, course.encounters('fi'));
    const refs = () => referenceIndex('fi', course.encounters('fi'), course.readSteps('fi'));
    expect(reached()).toEqual([]);
    expect(refs().find((r) => r.id === 'grammar.negative-en')).toMatchObject({
      met: false,
      sources: ['Questions and no', 'I know / I don’t know', 'Ask, answer, say'].map((title) => expect.objectContaining({ title })),
    });
    for (const [i, u] of units.entries()) {
      expect(course.recommended('fi')).toBe(u);
      const start = course.begin('fi', u.lesson.id);
      if (i === 2) {
        const mid = walkLesson(course, start, (a) =>
          a.checkpoint.stepId.endsWith('.language-names'),
        );
        const finnish = reached().find((w) => w.item.wordId === 'vocab.suomi')!;
        expect(finnish.forms.map((f) => f.title)).toEqual(['suomi', 'Suomi']);
        expect(refs().find((r) => r.id === 'phrase.puhutko-suomea')?.met).toBe(false);
        walkLesson(course, mid, undefined, reveal);
      } else walkLesson(course, start, undefined, reveal);
      inspectCourse(db);
      if (i === 2)
        expect(refs().find((r) => r.id === 'phrase.puhutko-suomea')).toMatchObject({
          role: 'recognition',
          met: true,
        });
      if (i === 3)
        expect(
          reached()
            .find((w) => w.item.wordId === 'vocab.suomi')
            ?.forms.map((f) => f.title),
        ).toEqual(['suomi', 'Suomi', 'suomea', 'Suomessa']);
    }
    expect(course.completed('fi').size).toBe(10);
    expect(reached()).toHaveLength(24);
    expect(helloWords()).toEqual(original);
    expect(refs().find((r) => r.id === 'phrase.puhutko-suomea')).toMatchObject({
      role: 'production',
      met: true,
    });
    const rows = course
      .responses('fi')
      .filter((r) => r.lessonId.startsWith('lesson.people-and-things.'));
    expect(rows).toHaveLength(73);
    expect(rows.filter((r) => r.outcome.pair)).toHaveLength(16);
    expect(rows.filter((r) => r.outcome.pair?.forced)).toHaveLength(5);
    const turns = rows.filter((r) => r.exerciseId.includes('.questions-and-no.checkpoint-'));
    expect(turns).toHaveLength(8);
    expect(turns.every((r) => r.outcome.assisted === reveal)).toBe(true);
    expect(turns[0].outcome).toMatchObject({
      capability: { turn: 'checkpoint-integrated-intro' },
      observations: [],
      modality: reveal ? 'supported_production' : 'guided_construction',
    });
    expect(
      rows.find((r) => r.exerciseId.endsWith('.two-fact-introduction'))?.outcome.observations,
    ).toEqual([]);
    const evidence = practicalProgress('fi', rows);
    expect(
      evidence.recent.find((r) => r.title === 'Arrange a four-sentence introduction')?.description,
    ).toContain(reveal ? 'revealed the example' : 'four supplied sentences');
    expect(unitCompletionCopy('fi', units[0].unitId).body).toMatch(/practised/);
    expect(inventory(db, cardsTables)).toEqual(before);
    db.closeSync();
  },
);
