import { openingUnit } from '@/domain/course';
import { unitSchema, validateUnit, type CourseUnit } from '@/domain/course/schema';

const inventories = {
  fi: {
    unit: 'hello',
    lesson: 'greetings',
    minutes: [5, 7],
    steps:
      'welcome greeting-words hei-meaning courtesy-words thank-someone apologise tiny-exchanges retrieve-hei retrieve-moi notice-welcome-goodbye recognise-welcome recognise-goodbye courtesy-check',
    exercises:
      'hei-meaning thank-someone apologise retrieve-hei retrieve-moi recognise-welcome recognise-goodbye check-thanks check-excuse-me',
    choice: 5,
    text: 4,
  },
  sv: {
    unit: 'first-meetings',
    lesson: 'greet-a-classmate',
    minutes: [4, 6],
    steps:
      'door-opens first-hello someone-leaves doorway-turns hold-the-door who-welcomes how-is-the-guest read-the-reply notice-length welcome-a-latecomer thank-the-organiser last-out-the-door',
    exercises:
      'first-hello doorway-turns who-welcomes read-the-reply welcome-a-latecomer thank-the-organiser last-out-the-door',
    choice: 5,
    text: 2,
  },
};

it.each(['fi', 'sv'] as const)(
  'resolves the complete authored %s package against the canonical registry',
  (language) => {
    const unit = openingUnit(language);
    validateUnit(unit);
    const expected = inventories[language];
    const prefix = language === 'fi' ? 'hello.greetings.' : 'first-meetings.';
    expect(unit).toMatchObject({
      language,
      courseId: 'course.' + language,
      unitId: 'unit.' + expected.unit,
      lesson: {
        id: 'lesson.' + expected.unit + '.' + expected.lesson,
        minutes: expected.minutes,
        availability: 'playable',
        prerequisites: [],
      },
      source: {
        contentRevision: 2,
        editorialStatus: 'needs_review',
        reviewedAt: null,
        reviewedBy: null,
      },
    });
    expect(unit.lesson.steps.map((s) => s.id)).toEqual(
      expected.steps.split(' ').map((s) => 'step.' + prefix + s),
    );
    expect(unit.lesson.exercises.map((e) => e.id)).toEqual(
      expected.exercises.split(' ').map((s) => 'ex.' + prefix + s),
    );
    expect(unit.lesson.exercises.filter((e) => e.kind === 'multiple_choice')).toHaveLength(
      expected.choice,
    );
    expect(unit.lesson.exercises.filter((e) => e.kind === 'text_input')).toHaveLength(
      expected.text,
    );
    const formal = unit.lesson.steps.flatMap((step) => 'encounters' in step ? step.encounters : []);
    const expectedFormal = [
      ...unit.vocabulary.filter((word) => word.role !== 'support').map((word) => word.wordId),
      ...unit.phrases.map((phrase) => phrase.id),
    ];
    expect([...formal].sort()).toEqual(expectedFormal.sort());
    expect(formal).toHaveLength(6);
    expect(unit.lesson.steps.filter((s) => !s.required).map((s) => s.kind)).toEqual(
      language === 'sv' ? ['spoken_note'] : [],
    );
  },
);

it('retains the two independently answered Finnish checkpoint children and the N1 spelling boundary', () => {
  const { lesson } = openingUnit('fi');
  expect(lesson.steps.at(-1)).toMatchObject({
    kind: 'checkpoint',
    children: lesson.exercises.slice(-2).map((e) => e.id),
  });
  expect(lesson.exercises.slice(-2)).toMatchObject([
    { accepted: ['kiitos'], feedback: { near: { kitos: 'Keep both i letters: kiitos.' } } },
    {
      accepted: ['anteeksi'],
      feedback: { near: { anteksi: 'Keep the two e letters: anteeksi.' } },
    },
  ]);
  expect(lesson.normalization).toMatchObject({
    profile: 'N1',
    punctuationAsBoundary: ['.', ',', '!', '?'],
    preserveLetters: true,
  });
});

it('introduces the Swedish wellbeing phrase without allocating each supported word', () => {
  const { vocabulary, lesson } = openingUnit('sv');
  const support = vocabulary.filter((w) => w.role === 'support');
  expect(support.map((w) => w.form)).toEqual(['hur', 'mår', 'du']);
  expect(lesson.steps[6]).toMatchObject({
    linked: expect.arrayContaining(support.map((w) => w.wordId)),
    encounters: ['sv-bra-99a1758c', 'phrase.ask-how-someone-feels'],
  });
  expect(lesson.exercises.filter((e) => e.kind === 'text_input').map((e) => e.accepted)).toEqual([
    ['Hej'],
    ['Tack'],
  ]);
});

const invalid: [string, (unit: CourseUnit) => void][] = [
  [
    'duplicate step',
    (u) => {
      u.lesson.steps[1].id = u.lesson.steps[0].id;
    },
  ],
  [
    'foreign vocabulary',
    (u) => {
      u.vocabulary[0].languageId = 'sv';
    },
  ],
  [
    'unknown vocabulary',
    (u) => {
      u.vocabulary[0].wordId = 'vocab.unknown';
    },
  ],
  [
    'wrong taught form',
    (u) => {
      u.vocabulary[0].form = 'heippa';
    },
  ],
  [
    'missing exercise',
    (u) => {
      u.lesson.exercises.splice(1, 1);
    },
  ],
  [
    'empty accepted set',
    (u) => {
      u.lesson.exercises[0].accepted = [];
    },
  ],
  [
    'invalid choice',
    (u) => {
      u.lesson.exercises[0].accepted = ['x'];
    },
  ],
  [
    'missing checkpoint child',
    (u) => {
      u.lesson.exercises.pop();
    },
  ],
  [
    'incorrect parent',
    (u) => {
      u.lesson.exercises[0].lessonId = 'lesson.hello.other';
    },
  ],
  [
    'dangling phrase',
    (u) => {
      u.lesson.exercises[0].linked.push('phrase.unknown');
    },
  ],
];
it.each(invalid)('rejects %s', (_label, corrupt) => {
  const unit = unitSchema.parse(openingUnit('fi'));
  corrupt(unit);
  expect(() => validateUnit(unitSchema.parse(unit))).toThrow();
});

it('rejects an unsupported release state', () => {
  const unit = openingUnit('sv');
  expect(
    unitSchema.safeParse({ ...unit, lesson: { ...unit.lesson, availability: 'scheduled' } }).success,
  ).toBe(false);
});
