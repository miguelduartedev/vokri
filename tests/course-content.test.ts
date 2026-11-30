import { readFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';
import { unitLessons, reviewBank, introductionForms, openingUnit } from '@/domain/course';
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
    const formal = unit.lesson.steps.flatMap((step) =>
      'encounters' in step ? step.encounters : [],
    );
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
    unitSchema.safeParse({ ...unit, lesson: { ...unit.lesson, availability: 'scheduled' } })
      .success,
  ).toBe(false);
});

it.each(['fi', 'sv'] as const)(
  'validates every %s unit lesson, encounter and independent review record',
  (language) => {
    const units = unitLessons(language),
      ids = new Set<string>(),
      bank = reviewBank(language, units[0].unitId);
    const counts =
      language === 'fi'
        ? [
            [13, 9],
            [14, 8],
            [12, 7],
            [17, 11],
            [9, 12],
          ]
        : [
            [12, 7],
            [11, 6],
            [14, 10],
            [15, 10],
            [7, 18],
          ];
    expect(units.map((u) => [u.lesson.steps.length, u.lesson.exercises.length])).toEqual(counts);
    units.forEach((u, i) => {
      validateUnit(u);
      expect(u.lesson.prerequisites).toEqual(i ? [units[i - 1].lesson.id] : []);
      for (const record of [u.lesson, ...u.lesson.steps, ...u.lesson.exercises]) {
        expect(ids.has(record.id)).toBe(false);
        ids.add(record.id);
      }
      const encounters = u.lesson.steps.flatMap((s) => introductionForms(u, s));
      expect(encounters.every((f) => f.role !== 'support' && f.form && f.sense)).toBe(true);
    });
    const optional = units.flatMap((u) =>
      u.lesson.steps.filter((s) => !s.required).map((s) => s.id.split('.').at(-1)),
    );
    expect(optional).toEqual(
      language === 'fi'
        ? ['spoken-recognition']
        : [
            'notice-length',
            'stress-in-heter',
            'personal-turn',
            'two-question-melodies',
            'letters-on-a-badge',
          ],
    );
    expect(bank).toHaveLength(language === 'fi' ? 6 : 0);
    for (const e of bank) {
      expect(ids.has(e.id)).toBe(false);
      expect(units.some((u) => u.lesson.id === e.lessonId)).toBe(true);
      expect(e.reviewCandidate && e.scored.length === 1).toBe(true);
    }
    const ex = units.flatMap((u) => u.lesson.exercises);
    expect(ex.flatMap((e) => (e.kind === 'matching' ? [e.pairs.length] : []))).toEqual(
      language === 'fi' ? [2, 5, 5, 8] : [3, 3, 3, 3],
    );
    expect(ex.reduce((n, e) => n + (e.kind === 'matching' ? e.pairs.length : 1), 0)).toBe(
      language === 'fi' ? 63 : 59,
    );
  },
);

it('cross-checks Sweden-Swedish teaching forms and promotion timing against the allocation ledger', () => {
  const records = parse(
    readFileSync('docs/curriculum/swedish/vocabulary/a1_foundations_lexical_targets.csv', 'utf8'),
    { columns: true },
  ) as Record<string, string>[];
  for (const u of unitLessons('sv')) {
    for (const word of u.vocabulary) {
      const row = records.find((row) => row.wordId === word.wordId)!;
      const allowed = row.requiredTeachingForms.split(/\s*[|;]\s*/);
      for (const form of [word.form, ...(word.teachingForms ?? []).map((f) => f.form)])
        expect(allowed).toContain(form);
    }
    for (const st of u.lesson.steps)
      for (const f of introductionForms(u, st).filter((f) => f.target.startsWith('sv-'))) {
        const row = records.find((row) => row.wordId === f.target)!;
        expect(row.requiredTeachingForms.split(/\s*[|;]\s*/)).toContain(f.form);
        expect([row.firstFormalLessonId, row.promotionLessonId]).toContain(u.lesson.id);
        expect(f.role).toBe(row.promotionLessonId === u.lesson.id ? 'production' : row.introRole);
      }
  }
  const unit = unitLessons('fi')[1],
    forms = unit.lesson.steps
      .flatMap((s) => introductionForms(unit, s))
      .filter((f) => f.target === 'vocab.olla')
      .map((f) => f.form);
  expect(forms).toEqual(['olen', 'olet']);
  const manuscript = readFileSync(
    'docs/curriculum/authoring/unit-01-hello-complete-specification.md',
    'utf8',
  );
  expect(manuscript).toContain('produce **olen**, **olet**');
});

it.each(['fi', 'sv'] as const)(
  'keeps every ordered %s step and exercise identity from the manuscript',
  (language) => {
    const file =
      language === 'fi'
        ? 'docs/curriculum/authoring/unit-01-hello-complete-specification.md'
        : 'docs/curriculum/swedish/authoring/unit-01-hello-complete-specification.md';
    const source = readFileSync(file, 'utf8');
    const sections = source
      .split(language === 'fi' ? /^## Lesson 1\.\d+ .*$/m : /^## 1\.\d+ · .*$/m)
      .slice(1);
    unitLessons(language).forEach(({ lesson }, i) => {
      const section = sections[i].split(/^## (?:Part III|Reading the unit checkpoint)/m)[0];
      const suffix =
        language === 'fi'
          ? /^\| \d+ \| \x60([^\x60]+)\x60 \/ /gm
          : /^\*\*([\w-]+)\*\* · \x60(?:explanation|exercise|checkpoint|grammar_explanation|example_set|vocabulary_intro|phrase_intro|spoken_note)\x60/gm;
      const prefix =
        language === 'fi' ? lesson.id.replace('lesson.', 'step.') + '.' : 'step.first-meetings.';
      expect(lesson.steps.map((s) => s.id)).toEqual(
        [...section.matchAll(suffix)].map((m) => prefix + m[1]),
      );
      const exercise =
        language === 'fi'
          ? /^\*\*[GINYC]\d+ — \x60(ex\.[^\x60]+)\x60/gm
          : /(?:→ |^)(?:\x60)(ex\.first-meetings\.[^\x60]+)\x60 · \x60/gm;
      expect(lesson.exercises.map((e) => e.id)).toEqual(
        [...section.matchAll(exercise)].map((m) => m[1]),
      );
    });
  },
);
