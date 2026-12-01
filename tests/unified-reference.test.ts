import { introductionForms, courseLessons, lessonNumber, unitLessons } from '@/domain/course';
import { referenceIndex, reachedWords, searchReferences } from '@/domain/course/references';
import { practicalProgress } from '@/domain/course/progress';
import { evaluate } from '@/domain/course/interaction';
import { getVocabulary } from '@/domain/vocabulary/registry';
import { LearningStore } from '@/learning/store';
import { migrateLearning } from '@/learning/database';
import { testDatabase } from './learning-db';
import { cardsTables, inventory, walkLesson } from './course-fixture';

function fixture() {
  const db = testDatabase();
  migrateLearning(db);
  return { db, store: new LearningStore(db, () => true) };
}
it.each(['fi', 'sv'] as const)(
  'indexes actual teaching in all five %s lessons and admits exact encounters only',
  (language) => {
    const { db, store } = fixture(),
      units = unitLessons(language),
      first = units[0];
    const throughUnitSeven = courseLessons(language).filter((u) => lessonNumber(u).unit <= 7);
    const live = () =>
      referenceIndex(language, store.course.encounters(language), store.course.readSteps(language), throughUnitSeven);
    const fresh = live();
    expect(fresh.every((r) => !r.met && r.category !== 'vocabulary')).toBe(true);
    expect(
      ['grammar', 'expressions', 'spoken'].map((c) => fresh.filter((r) => r.category === c).length),
    ).toEqual(language === 'fi' ? [30, 39, 14] : [18, 27, 10]);
    for (const unit of units)
      walkLesson(store.course, store.course.begin(language, unit.lesson.id));
    const encounters = store.course.encounters(language),
      reached = reachedWords(language, first.unitId, encounters),
      refs = live();
    const expected = units
      .flatMap((u) => u.lesson.steps.flatMap((step) => introductionForms(u, step)))
      .filter((e) =>
        first.language === 'fi' ? e.target.startsWith('vocab.') : e.target.startsWith('sv-'),
      );
    expect(new Set(reached.map((r) => r.item.wordId))).toEqual(
      new Set(expected.map((r) => r.target)),
    );
    expect(reached).toHaveLength(language === 'fi' ? 24 : 17);
    const sources = new Set(refs.flatMap((r) => r.sources.map((s) => s.lessonId)));
    const withoutReadAhead = throughUnitSeven.map((u) => u.lesson.id).filter((id) => !sources.has(id));
    expect(withoutReadAhead).toEqual(language === 'fi' ? ['lesson.people-and-descriptions.your-family'] : []);
    expect(new Set(refs.map((r) => r.id)).size).toBe(refs.length);
    const subset = refs.filter((r) => r.category === 'vocabulary');
    expect(subset.every((r) => r.met)).toBe(true);
    expect(refs.filter((r) => r.category === 'spoken').every((r) => !r.met)).toBe(true); // walkLesson skips optional notes
    const words = reached.find(
      (r) => r.item.wordId === (language === 'fi' ? 'vocab.olla' : 'sv-heta-4e28a655'),
    )!;
    expect(words.forms.map((f) => f.title)).toEqual(
      language === 'fi' ? ['olen', 'olet'] : ['heter'],
    );
    expect(words.forms[0].meaning).toBe(language === 'fi' ? 'I am' : 'to be called (a name)');
    expect(
      reachedWords(language, first.unitId, [
        { ...encounters[0], sense: 'another sense' },
        { ...encounters[0], lessonId: 'foreign' },
      ]),
    ).toHaveLength(0);
    expect(reachedWords(language === 'fi' ? 'sv' : 'fi', first.unitId, encounters)).toHaveLength(0);
    expect(inventory(db, cardsTables).ratings).toHaveLength(0);
    expect(store.enrol(language, [words.item.wordId])).toBe(1);
    expect(store.enrol(language, [words.item.wordId])).toBe(0);
    expect(db.getAllSync('SELECT * FROM review_state')).toEqual([]);
    if (language === 'sv') {
      expect(searchReferences(refs, 'MA\u030AR', 'vocabulary').some((r) => r.title === 'mår')).toBe(
        true,
      );
      expect(searchReferences(refs, 'mar', 'vocabulary').some((r) => r.title === 'mår')).toBe(
        false,
      );
    }
    db.closeSync();
  },
);
it('describes authored response demands, assisted pairs, capabilities and dimensions from receipts', () => {
  const { store, db } = fixture();
  for (const u of unitLessons('fi'))
    walkLesson(store.course, store.course.begin('fi', u.lesson.id));
  const rows = store.course.responses('fi'),
    { recent } = practicalProgress('fi', rows);
  for (const fragment of [
    'in a written exercise',
    'without a hint',
    'with a cue',
    'using supplied words',
    'adapted the supplied sentence',
    'last available pair',
    'noticed a pattern',
  ])
    expect(recent.some((r) => r.description.includes(fragment))).toBe(true);
  expect(recent.some((r) => r.title === 'Thank someone')).toBe(true);
  const source = rows.find((r) => r.outcome.modality === 'independent_retrieval')!,
    unit = unitLessons('fi').find((u) => u.lesson.id === source.lessonId)!,
    ex = unit.lesson.exercises.find((e) => e.id === source.exerciseId)!;
  const retry = { ...source, outcome: evaluate(unit.lesson, ex, 1, ex.id, source.raw, true) };
  const unverified = {
    ...source,
    raw: 'different natural reply',
    outcome: evaluate(unit.lesson, ex, 1, ex.id, 'different natural reply', false),
  };
  expect(
    practicalProgress('fi', [retry, unverified, source]).recent.map((r) => r.description),
  ).toEqual([
    expect.stringContaining('after feedback'),
    expect.stringContaining('unverified'),
    expect.stringContaining('without a hint'),
  ]);
  expect(practicalProgress('fi', [retry, source]).revisit).toHaveLength(1);
  expect(practicalProgress('fi', [source, retry]).revisit).toHaveLength(0);
  expect(practicalProgress('sv', rows).recent).toHaveLength(0);
  db.closeSync();
});
it('all-reveal completion describes participation and the model', () => {
  const { store, db } = fixture(),
    u = unitLessons('sv')[0];
  walkLesson(store.course, store.course.begin('sv', u.lesson.id), () => false, true);
  const { recent, revisit } = practicalProgress('sv', store.course.responses('sv'));
  expect(recent.length).toBeGreaterThan(0);
  expect(recent.every((r) => r.description.includes('revealed'))).toBe(true);
  expect(revisit).toHaveLength(recent.length);
  db.closeSync();
});
it('atomically continues a held review summary with thirteen newly due words', () => {
  const db = testDatabase();
  migrateLearning(db);
  let now = 1000000;
  const store = new LearningStore(
    db,
    () => true,
    () => now,
  );
  const words = getVocabulary('fi')
    .slice(0, 16)
    .map((w) => w.wordId);
  const finish = () => {
    const id = store.current('fi')!.id;
    for (const card of store.cards(id)) {
      store.present('fi', id, card);
      store.reveal('fi', id, card);
      store.rate('fi', id, card, 'Knew It');
      store.next('fi', id, card);
    }
    return id;
  };
  for (const group of [words.slice(0, 3), words.slice(3, 8), words.slice(8, 13), words.slice(13)]) {
    store.enrol('fi', group);
    store.start('fi', { kind: 'today' }, 'recognition', group);
    store.dismiss('fi', finish());
    now += 1000;
  }
  now = 1000000 + 86400000;
  store.startReview('fi');
  const id = store.current('fi')!.id;
  expect(store.cards(id)).toHaveLength(6);
  now += 4000;
  expect(store.today('fi').dueWords).toBe(16);
  expect(store.today('fi').due).toHaveLength(32);
  finish();
  expect(store.today('fi').dueWords).toBe(13);
  store.startReview('fi');
  expect(store.current('fi')!.id).toBe(id);
  db.execSync(
    "CREATE TRIGGER fail_next BEFORE INSERT ON sessions BEGIN SELECT RAISE(ABORT,'fixture'); END;",
  );
  expect(() => store.continueReview('fi', id)).toThrow('fixture');
  expect(store.current('fi')!.id).toBe(id);
  db.execSync('DROP TRIGGER fail_next');
  store.continueReview('fi', id);
  const next = store.current('fi')!;
  expect(next.id).not.toBe(id);
  expect(store.cards(next.id)).toHaveLength(10);
  store.continueReview('fi', id);
  expect(store.current('fi')!.id).toBe(next.id);
  db.closeSync();
});

it('distinguishes known spelling, open responses and partial transformation evidence', () => {
  const lesson = unitLessons('fi')[4].lesson,
    ex = lesson.exercises.find((e) => e.id.endsWith('.change-person'))!;
  const responses = ['sina olet leo', 'olet leo', 'another formulation'].map((raw) => ({
    lessonId: lesson.id,
    exerciseId: ex.id,
    raw,
    createdAt: 1,
    outcome: evaluate(lesson, ex, 1, ex.id, raw, false),
  }));
  const { recent } = practicalProgress('fi', responses);
  expect(recent[0].dimensions).toEqual([
    'second-person pronoun · difficulty',
    'second-person verb · demonstrated',
  ]);
  expect(recent[1].dimensions).toEqual([
    'second-person pronoun · unverified',
    'second-person verb · demonstrated',
  ]);
  expect(recent[2].description).toContain('was unverified');
  const sv = unitLessons('sv')[4].lesson,
    badge = sv.exercises.find((e) => e.capability === 'your-badge')!,
    raw = badge.accepted[0];
  expect(
    practicalProgress('sv', [
      {
        lessonId: sv.id,
        exerciseId: badge.id,
        raw,
        createdAt: 1,
        outcome: evaluate(sv, badge, 1, badge.id, raw, false),
      },
    ]).recent[0].description,
  ).toContain('name supplied on your badge');
});
