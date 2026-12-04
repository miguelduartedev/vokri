import { readFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';
import content from '@/content/course/sv-who-are-you.json';
import { courseLessons, introductionForms, reviewBank, unitLessons } from '@/domain/course';
import { evaluate, normalizeResponse } from '@/domain/course/interaction';
import { validateUnit } from '@/domain/course/schema';

const units = unitLessons('sv', content.unitId);
const source = readFileSync(content.source.manuscript, 'utf8');
const chapters = source.split(/^## 2\.\d · /m).slice(1);
function csv(name: string): Record<string, string>[] {
  return parse(
    readFileSync('docs/curriculum/swedish/vocabulary/a1_foundations_' + name + '.csv', 'utf8'),
    { columns: true },
  );
}
const targets = csv('lexical_targets');
const occurrences = csv('vocabulary_occurrences').filter((r) => r.unitId === content.unitId);
const aliases: Record<string, string> = {
  ...Object.fromEntries(targets.map((r) => [r.lemma, r.wordId])),
  occupation: 'phrase.give-an-occupation',
  residence: 'phrase.give-a-home-town',
  origin: 'phrase.give-a-place-of-origin',
  'ask-language': 'phrase.ask-about-a-language',
  where: 'phrase.ask-where-someone-lives',
  'yes-no': 'grammar.direct-yes-no-question',
  negation: 'grammar.subject-first-negation',
  'profile-check': 'capability.ask-and-correct-a-profile',
  'give-name': 'phrase.give-your-name',
  'ask-name': 'phrase.ask-someones-name',
  wellbeing: 'phrase.ask-how-someone-feels',
  repeat: 'phrase.request-a-repeat',
};
const formalSteps: Record<string, string> = {
  'names-and-work': 'vara lärare hon han läkare',
  'plain-job-label': 'occupation',
  'read-the-group-note': 'vän de jobba',
  'label-a-profile': 'namn',
  'two-place-fields': 'bo i komma från residence origin',
  'place-of-speaking': 'här land stad',
  'new-speaker-same-verb': 'vi',
  'languages-at-the-table': 'tala svenska engelska språk prata ni',
  'two-direct-questions': 'var yes-no where ask-language',
  'check-a-fact': 'nej rätt fel',
  'place-inte': 'inte negation',
};
const resolve = (s: string) =>
  s
    .split(' ')
    .filter((v) => v && v !== '—')
    .map((v) => aliases[v.split('=').at(-1)!]);
function field(row: string, name: string) {
  return row.split('**' + name + '** · ')[1].split(/<br>|\n| · \*\*Scored/)[0];
}
function tiles(line: string) {
  return line.split(' · ').map((tile) => ({ id: tile[0], text: tile.slice(2) }));
}

it.each(units.map((u, i) => [i, u] as const))(
  'matches the ordered manuscript, complete teaching and all response contracts in lesson %i',
  (i, u) => {
    validateUnit(u);
    const { lesson } = u,
      chapter = chapters[i];
    expect(chapter.split('\n')[0]).toBe(lesson.title);
    expect(field(chapter, 'Your objective')).toBe(lesson.objective);
    expect(field(chapter, 'Lesson complete')).toBe('“' + lesson.completion.body + '”');
    const sections = chapter
      .split(/(?=^\*\*[\w-]+\*\* · \x60|^\x60ex\.personal-profiles\.)/m)
      .slice(1);
    const steps = sections.filter((r) => r.startsWith('**'));
    expect(steps.map((r) => 'step.personal-profiles.' + r.slice(2, r.indexOf('** ·')))).toEqual(
      lesson.steps.map((s) => s.id),
    );
    for (const [j, step] of lesson.steps.entries()) {
      const [header, , text] = steps[j].split('\n');
      expect(header).toContain('\x60' + step.kind + '\x60');
      expect(step.required).toBe(step.kind !== 'spoken_note');
      if ('blocks' in step) {
        const suffix = step.id.split('.').at(-1)!;
        expect(step.encounters).toEqual(resolve(formalSteps[suffix] ?? ''));
        expect(step.promotions ?? []).toEqual(suffix === 'label-a-profile' ? [aliases.namn] : []);
        expect(step.blocks.map(({ kind, text }) => ({ kind, text }))).toEqual([{ kind: 'text', text }]);
        expect(step.linked).toEqual(resolve(header.split(' · ').at(-1)!));
      } else if (step.kind === 'exercise')
        expect(header).toContain('\x60' + step.exerciseId + '\x60');
      else {
        const children = sections
          .filter((s) => s.startsWith('\x60'))
          .map((s) => s.split('\x60')[1]);
        expect(step.instruction).toBe(text);
        expect(step.children).toEqual(children.slice(0, 5));
        expect(step.parallel).toEqual(children.slice(5));
        expect(step.freshTurns).toEqual([
          'profile-ask',
          'profile-read',
          'profile-introduce',
          'profile-replace',
        ]);
        expect(step.facts).toEqual({
          'ex.personal-profiles.studio-ask': 'Liv (she) teaches and lives in Sala.',
          'ex.personal-profiles.studio-read':
            'Liv’s reply: Ja, jag talar svenska. Jag kommer från Lund.',
          'ex.personal-profiles.library-ask': 'Amir (he) teaches and comes from Falun.',
          'ex.personal-profiles.library-read': 'Amir’s reply: Jag bor i Skara. Jag talar engelska.',
        });
      }
    }
    const exercises = sections.filter((r) => r.includes('**Accept**'));
    expect(exercises.map((r) => r.match(/\x60(ex\.[^\x60]+)\x60/)![1])).toEqual(
      lesson.exercises.map((e) => e.id),
    );
    for (const [j, ex] of lesson.exercises.entries()) {
      const r = exercises[j],
        [header, , prompt] = r.split('\n');
      expect(header.endsWith('\x60' + ex.kind + '\x60')).toBe(true);
      expect(ex.prompt).toBe(prompt);
      expect(ex.lessonId).toBe(lesson.id);
      expect([ex.hint, ex.stimulus]).toEqual([null, null]);
      expect(ex.linked).toEqual(resolve(field(r, 'Linked')));
      expect(ex.scored).toEqual(resolve(field(r, 'Scored')));
      expect(ex.feedback.correct).toBe(field(r, 'Confirm'));
      const answer = field(r, 'Accept'),
        checks: Record<string, string> = {};
      for (const m of field(r, 'Feedback').matchAll(
        /(?:^|(?<=\.) )([^→.]+?) → (.*?)(?=(?<=\.) [^→.]+? → |$)/g,
      ))
        checks[m[1]] = m[2];
      if (ex.kind === 'matching') {
        const [left, right] = field(r, 'Materials').split(' ↔ ').map(tiles);
        expect(ex.pairs.map((p) => p.left + '–' + p.right).join(', ')).toBe(answer);
        expect(ex.pairs.map((p) => ({ id: p.left, text: p.leftText }))).toEqual(left);
        expect(
          ex.pairs
            .map((p) => ({ id: p.right, text: p.rightText }))
            .sort((a, b) => a.id.localeCompare(b.id)),
        ).toEqual(right);
        expect(ex.pairs.map((p) => p.target)).toEqual(ex.scored);
        expect(Object.fromEntries(ex.pairs.map((p) => [p.left, p.feedback]))).toEqual(checks);
        expect(ex.accepted).toEqual(ex.pairs.map((p) => p.id));
      } else {
        expect(ex.accepted).toEqual(answer.split(' / '));
        if (ex.kind === 'multiple_choice') expect(ex.choices).toEqual(tiles(field(r, 'Materials')));
        if (ex.kind === 'token_build') {
          expect(ex.tokens.map((t) => t.text)).toEqual(field(r, 'Materials').split(' · '));
          expect(
            ex.sequences.map((seq) =>
              seq.map((id) => ex.tokens.find((t) => t.id === id)!.text).join(' '),
            ),
          ).toEqual(ex.accepted);
          expect(new Set(ex.sequences[0])).toEqual(new Set(ex.tokens.map((t) => t.id)));
        }
        const actual = {
          ...ex.feedback.specific,
          ...ex.feedback.near,
          ...ex.feedback.otherValidForm,
          ...(ex.feedback.other
            ? { [ex.kind === 'token_build' ? 'Other order' : 'Other']: ex.feedback.other }
            : {}),
        };
        expect(actual).toEqual(checks);
        for (const raw of ex.kind === 'token_build'
          ? ex.sequences.map((s) => JSON.stringify(s))
          : ex.accepted) {
          const result = evaluate(lesson, ex, 1, ex.id, raw, false);
          expect(result.classification).toBe('accepted');
          expect(result.observations.map((o) => o.target)).toEqual(ex.scored);
        }
      }
      if (ex.kind === 'transform') {
        const constraints: Record<string, [string, string[]]> = {
          'their-home-line': ['Keep bor and Ystad.', ['third-person subject', 'unchanged home']],
          'turn-a-statement': [
            'Keep du, talar and svenska.',
            ['question order', 'same verb and language'],
          ],
          'deny-the-job': [
            'Keep jag, är and lärare.',
            ['negation placement', 'same speaker and job'],
          ],
        };
        expect([ex.preserve, ex.dimensions]).toEqual(constraints[ex.id.split('.').at(-1)!]);
        expect(ex.scored.some((id) => id.startsWith('sv-'))).toBe(false);
      }
      if (ex.capability) {
        expect(ex.scored).toEqual([]);
        expect(ex.reviewCandidate).toBe(false);
      }
    }
  },
);

it('joins every lexical occurrence to its lesson and separates formal encounters from reinforcement', () => {
  const vocabulary = content.vocabulary;
  expect(vocabulary).toHaveLength(27);
  const allForms = courseLessons('sv').slice(0, 10).flatMap((u) =>
    u.lesson.steps.flatMap((s) =>
      introductionForms(u, s)
        .filter((f) => f.target.startsWith('sv-'))
        .map((f) => ({ ...f, lessonId: u.lesson.id })),
    ),
  );
  const final = new Map(allForms.map((f) => [f.target, f.role]));
  expect([
    final.size,
    [...final.values()].filter((r) => r === 'production').length,
    [...final.values()].filter((r) => r === 'recognition').length,
  ]).toEqual([44, 26, 18]);
  const poolOnly: string[] = [];
  const counts = { introduction: 0, promotion: 0, reinforcement: 0 };
  for (const u of units) {
    const events = occurrences.filter((r) => r.lessonId === u.lesson.id);
    const actual = allForms.filter((f) => f.lessonId === u.lesson.id);
    expect(actual.map((f) => f.target).sort()).toEqual(
      events
        .filter((r) => r.event !== 'reinforcement')
        .map((r) => r.wordId)
        .sort(),
    );
    const links = u.lesson.exercises
      .flatMap((e) => e.linked)
      .concat(u.lesson.steps.flatMap((s) => ('linked' in s ? s.linked : [])));
    for (const r of events) {
      const target = targets.find((t) => t.wordId === r.wordId)!;
      counts[r.event as keyof typeof counts]++;
      if (!links.includes(r.wordId)) {
        expect(r.event).toBe('reinforcement');
        poolOnly.push(r.lemma);
      }
      expect(u.vocabulary.find((w) => w.wordId === r.wordId)).toMatchObject({
        languageId: 'sv',
        wordId: r.wordId,
        sense: r.sense,
        form: r.forms,
      });
      const through = allForms.filter(
        (f) =>
          f.target === r.wordId &&
          courseLessons('sv').findIndex((c) => c.lesson.id === f.lessonId) <=
            courseLessons('sv').indexOf(u),
      );
      expect(through.at(-1)?.role).toBe(r.role);
      if (r.event === 'promotion') {
        expect(through.map((f) => f.lessonId)).toEqual([
          r.recognitionOriginLessonId,
          target.promotionLessonId,
        ]);
        expect(content.reuseVocabulary).toContain(target.wordId);
        expect(vocabulary.some((w) => w.wordId === target.wordId)).toBe(false);
      } else if (r.event === 'introduction') expect(target.firstFormalLessonId).toBe(u.lesson.id);
    }
  }
  // The allocation document explicitly describes a reinforcement pool. The manuscript
  // selects the targets linked to each record, including courtesy turns from Hello.
  expect(poolOnly).toEqual([
    'jag',
    'vara',
    'ja',
    'du',
    'jag',
    'komma',
    'i',
    'från',
    'land',
    'stad',
    'tala',
    'svenska',
    'jag',
    'heta',
    'vara',
    'fel',
  ]);
  expect(counts.introduction).toBe(27);
  expect(counts.promotion).toBe(1);
  expect(counts.reinforcement).toBe(49);
  expect(vocabulary.filter((w) => w.role === 'production')).toHaveLength(16);
  expect(
    units.at(-1)!.lesson.steps.flatMap((s) => ('encounters' in s ? s.encounters : [])),
  ).toEqual([]);
});

it('recomputes the playable route, bank and bilingual inventory', () => {
  const lessons = units.map((u) => u.lesson),
    exercises = lessons.flatMap((l) => l.exercises);
  function measures(l: (typeof lessons)[number]) {
    const ids = l.steps.flatMap((s) =>
      s.kind === 'exercise' ? [s.exerciseId] : s.kind === 'checkpoint' ? s.children : [],
    );
    return [
      l.steps.length,
      ids.length,
      ids.reduce((n, id) => {
        const e = l.exercises.find((e) => e.id === id)!;
        return n + (e.kind === 'matching' ? e.pairs.length : 1);
      }, 0),
    ];
  }
  expect(lessons.map(measures)).toEqual([
    [13, 9, 11],
    [11, 8, 10],
    [12, 8, 10],
    [9, 5, 5],
    [7, 10, 10],
  ]);
  expect(
    ['text_input', 'multiple_choice', 'token_build', 'transform', 'matching'].map(
      (k) => exercises.filter((e) => e.kind === k).length,
    ),
  ).toEqual([25, 10, 4, 3, 3]);
  expect(lessons.reduce(([a, b], l) => [a + l.minutes[0], b + l.minutes[1]], [0, 0])).toEqual([
    33, 47,
  ]);
  expect(
    exercises.filter((e) => e.reviewCandidate).map((e) => [e.id.split('.').at(-1), e.eligibility]),
  ).toEqual(
    ['make-a-fresh-label', 'confirm-the-edit'].map((id) => [
      id,
      [
        'originating_encounter',
        'source_lesson_attempted',
        'approved_editorial_state',
        'selected_due_target',
      ],
    ]),
  );
  const all = [...courseLessons('fi').filter(({ stageId }) => stageId === 'stage.a1-foundations'), ...courseLessons('sv')].map((u) => u.lesson);
  expect(
    all.reduce(([s, e, r], l) => measures(l).map((v, i) => v + [s, e, r][i]), [0, 0, 0]),
  ).toEqual([1902, 1546, 1750]);
  expect([
    all.length,
    all.flatMap((l) => l.exercises).length,
    reviewBank('fi').length,
    reviewBank('sv').length,
  ]).toEqual([170, 1671, 67, 0]);
});

it.each([
  ['their-home-line', 'Hon bor i Ystad', 'accepted'],
  ['their-home-line', 'Jag bor i Ystad', 'conflict'],
  ['give-our-origin', 'Vi kommer fran Sala', 'near'],
  ['confirm-the-edit', 'Ratt', 'near'],
  ['turn-a-statement', 'Du talar svenska?', 'conflict'],
  ['turn-a-statement', 'Pratar du svenska?', 'alternative'],
  ['turn-a-statement', ' TALAR  DU SVENSKA ?', 'accepted'],
  ['find-a-swedish-speaker', 'Pratar du svenska?', 'accepted'],
  ['deny-the-job', 'Jag inte är lärare', 'conflict'],
  ['deny-the-job', 'Jag är inte lärare', 'accepted'],
  ['library-ask', 'Var kommer du från?', 'conflict'],
  ['library-ask', 'I vilken stad bor du?', 'accepted'],
  ['make-a-fresh-label', 'namnet', 'unresolved'],
  ['introduce-the-volunteer', 'Han heter Mio och är lärare', 'accepted'],
])('evaluates %s with %s as %s', (suffix, raw, classification) => {
  const { lesson } = units.find((u) =>
    u.lesson.exercises.some((e) => e.id.endsWith('.' + suffix)),
  )!;
  const ex = lesson.exercises.find((e) => e.id.endsWith('.' + suffix))!;
  expect(evaluate(lesson, ex, 1, ex.id, raw.normalize('NFD'), false).classification).toBe(
    classification,
  );
  expect(normalizeResponse('Ann-Marie', lesson.normalization)).toBe('ann-marie');
});
