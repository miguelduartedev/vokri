import { readFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';
import { courseLessons, introductionForms, lessonNumber, reviewBank, unitLessons } from '@/domain/course';
import { evaluate } from '@/domain/course/interaction';
import { validateUnit } from '@/domain/course/schema';

const fi = unitLessons('fi', 'unit.everyday-actions'),
  sv = unitLessons('sv', 'unit.belongings');
const manuscript = (path: string) => readFileSync(path, 'utf8');
const finnish = manuscript(fi[0].source.manuscript),
  swedish = manuscript(sv[0].source.manuscript);
const quoted = (s: string) => Array.from(s.matchAll(/\x60([^\x60]+)\x60/g), (m) => m[1]);
const finnishRows = [
  ...finnish.matchAll(
    /^\*\*([A-FR]\d\d) — \x60([^\x60]+)\x60\*\* · \x60(\w+)\x60 · ([^\n]+)\n([\s\S]*?)(?=\n\s*\n)/gm,
  ),
];
const fiExercises = [...fi.flatMap((u) => u.lesson.exercises), ...reviewBank('fi', fi[0].unitId)];
const svExercises = sv.flatMap((u) => u.lesson.exercises);
it.each(fi.map((u, i) => [i, u] as const))(
  'matches Finnish 3.%i steps, notes and checkpoint order',
  (i, u) => {
    validateUnit(u);
    const section = finnish.split(/^## Lesson 3\.\d — /m)[i + 1];
    const rows = [
      ...section.matchAll(/^\| \d+ \| \x60([^\x60]+)\x60 \| \x60(\w+)\x60 \| (.*?) \| (.*?) \|$/gm),
    ];
    const required = u.lesson.steps.filter((s) => s.required);
    expect(required).toHaveLength(rows.length);
    rows.forEach(([, id, kind, copy, targets], j) => {
      const step = required[j];
      expect(step.id).toBe(u.lesson.id.replace('lesson.', 'step.') + '.' + id);
      expect(step.kind).toBe(kind);
      if ('blocks' in step) {
        expect(step.blocks[0].text).toBe(copy);
        expect(step.encounters).toEqual(quoted(targets));
      } else {
        const children = (copy.match(/[A-F]\d\d/g) ?? []).map(
          (t) => finnishRows.find((r) => r[1] === t)![2],
        );
        expect(step.kind === 'exercise' ? [step.exerciseId] : step.children).toEqual(children);
      }
    });
    for (const [j, step] of u.lesson.steps.entries())
      if (step.kind === 'spoken_note') {
        const prev = u.lesson.steps[j - 1];
        const tag =
          prev.kind === 'exercise' && finnishRows.find((r) => r[2] === prev.exerciseId)?.[1];
        const note = section.split('\n').find((line) => line.startsWith('**Optional'))!;
        expect(note).toContain(step.id);
        expect(note).toContain('after ' + tag);
        expect(note).toContain(step.blocks[0].text);
      }
  },
);
it.each(finnishRows.map((r, i) => [r[1], r, i] as const))(
  'matches Finnish %s prompt, feedback, targets and answers',
  (_, r, i) => {
    const [, tag, id, kind, demand, body] = r,
      e = fiExercises[i];
    const field = (n: string) =>
      body
        .split('**' + n + ':** ')[1]
        .split(/\n| \*\*(?:Scored|Review eligible|Editorial):/)[0]
        .trim();
    expect([e.id, e.kind, e.demand, e.prompt, e.stimulus]).toEqual([
      id,
      kind,
      demand.trim(),
      field('Prompt'),
      field('Stimulus'),
    ]);
    expect(e.feedback.correct).toBe(field('Correct feedback'));
    expect(e.feedback.notSure).toBe(field('Not sure'));
    expect(e.linked).toEqual(quoted(field('Linked')));
    expect(e.scored).toEqual(
      quoted(field('Scored')).filter((k) => /^(vocab|phrase|grammar)\./.test(k)),
    );
    expect(e.reviewCandidate).toBe(field('Review eligible').startsWith('true'));
    const wrong = field('Incorrect feedback');
    if (wrong.startsWith('\x60'))
      for (const m of wrong.matchAll(/\x60([^\x60]+)\x60: (.*?)(?= \x60[^\x60]+\x60:|$)/g))
        expect(e.feedback.specific[m[1]]).toBe(m[2]);
    else expect(e.feedback.other).toBe(wrong);
    for (const m of field('Near feedback').matchAll(/\x60([^\x60]+)\x60 → (.+)/g))
      expect(e.feedback.near?.[m[1]]).toBe(m[2]);
    const a = field('Answer');
    if (e.kind === 'multiple_choice') {
      expect(e.accepted).toEqual(quoted(a).slice(-1));
      expect(a).toContain(e.choices.map((c) => '\x60' + c.id + '\x60 ' + c.text).join(' · '));
    } else if (e.kind === 'matching') {
      expect(e.pairs.map((p) => [p.leftText, p.rightText, p.target])).toEqual(
        [
          ...a
            .replace(/\*\*/g, '')
            .split(': ')[1]
            .matchAll(/(?:^|; )([^;]+?) ↔ ([^;]+?) \(\x60([^\x60]+)\x60\)/g),
        ].map((m) => m.slice(1)),
      );
      expect(e.capacity).toBe(e.pairs.length);
    } else {
      expect(e.accepted).toEqual(quoted(a));
      if (e.kind === 'token_build') {
        expect(a).toContain(e.tokens.map((t) => t.text).join(' / '));
        expect(
          e.sequences[0]
            .map((k) => e.tokens.find((t) => t.id === k)!.text)
            .join(' ')
            .replace(/[.?]$/, ''),
        ).toBe(e.accepted[0].replace(/[.?]$/, ''));
      }
    }
    if (tag.startsWith('R')) expect(e.eligibility).toHaveLength(4);
  },
);
const csv = (name: string): Record<string, string>[] =>
  parse(manuscript('docs/curriculum/swedish/vocabulary/a1_foundations_' + name + '.csv'), {
    columns: true,
  });
const ids: Record<string, string> = Object.fromEntries(
  csv('lexical_targets').map((r) => [r.lemma, r.wordId]),
);
Object.assign(ids, {
  identify: 'phrase.identify-an-item',
  possess: 'phrase.report-possession',
  contrast: 'phrase.contrast-held-and-missing',
  article: 'grammar.singular-article-pair',
  known: 'grammar.known-singular-reference',
  reference: 'grammar.follow-object-reference',
  'return-check': 'capability.introduce-and-reidentify-a-belonging',
  'ask-name': 'phrase.ask-someones-name',
  'yes-no': 'grammar.direct-yes-no-question',
  negation: 'grammar.subject-first-negation',
});
const resolve = (s: string) =>
  s
    .split(' ')
    .filter((k) => k !== '—')
    .map((k) => ids[k.split('=').at(-1)!]);
it.each(sv.map((u, i) => [i, u] as const))(
  'matches all Swedish 3.%i activities, stimuli and feedback',
  (i, u) => {
    validateUnit(u);
    const chapter = swedish.split(/^## 3\.\d · /m)[i + 1];
    const records = chapter.split(/(?=^\*\*[\w-]+\*\* · \x60|^\x60ex\.belongings\.)/m).slice(1);
    const steps = records.filter((r) => r.startsWith('**'));
    expect(steps).toHaveLength(u.lesson.steps.length);
    steps.forEach((r, j) => {
      const [h, , copy] = r.split('\n');
      const step = u.lesson.steps[j];
      expect(h).toContain('**' + step.id.split('.').at(-1) + '** · \x60' + step.kind + '\x60');
      expect(step.required).toBe(step.kind !== 'spoken_note');
      if ('blocks' in step) {
        expect(step.blocks[0].text).toBe(copy);
        expect(step.linked).toEqual(resolve(h.split(' · ').at(-1)!));
      } else if (step.kind === 'exercise') expect(h).toContain('\x60' + step.exerciseId + '\x60');
      else {
        expect(step.instruction).toBe(copy);
        expect([...step.children, ...step.parallel!]).toEqual(
          records.filter((r) => r.startsWith('\x60')).map((r) => quoted(r)[0]),
        );
      }
    });
    const exes = records.filter((r) => r.includes('**Accept**'));
    expect(exes).toHaveLength(u.lesson.exercises.length);
    exes.forEach((r, j) => {
      const e = u.lesson.exercises[j],
        [h, , prompt] = r.split('\n');
      const f = (key: string) => r.split('**' + key + '** · ')[1].split(/<br>|\n| · \*\*Scored/)[0];
      expect(h).toContain('\x60' + e.id + '\x60 · \x60' + e.kind + '\x60');
      expect(e.prompt).toBe(prompt);
      expect(e.linked).toEqual(resolve(f('Linked')));
      expect(e.scored).toEqual(resolve(f('Scored')));
      expect(e.feedback.correct).toBe(f('Confirm'));
      const feedback = f('Feedback');
      const messages = new Set(
        Object.values({ ...e.feedback.specific, ...e.feedback.near, ...e.feedback.otherValidForm }),
      );
      if (e.feedback.other) messages.add(e.feedback.other);
      if (e.kind === 'matching') {
        expect(e.pairs.map((p) => p.left + '–' + p.right).join(', ')).toBe(f('Accept'));
        for (const p of e.pairs) {
          expect(f('Materials')).toContain(p.left + ' ' + p.leftText);
          expect(f('Materials')).toContain(p.right + ' ' + p.rightText);
          messages.add(p.feedback);
        }
      } else {
        expect(e.accepted).toEqual(f('Accept').split(' / '));
        if (e.kind === 'multiple_choice')
          expect(e.choices.map((c) => c.id + ' ' + c.text).join(' · ')).toBe(f('Materials'));
        if (e.kind === 'token_build')
          expect(e.tokens.map((t) => t.text).join(' · ')).toBe(f('Materials'));
        for (const raw of e.kind === 'token_build'
          ? e.sequences.map((s) => JSON.stringify(s))
          : e.accepted)
          expect(evaluate(u.lesson, e, 1, e.id, raw, false).classification).toBe('accepted');
      }
      for (const msg of messages) expect(feedback).toContain(msg);
      for (const part of feedback.split(' → ').slice(1))
        expect([...messages].some((m) => part.startsWith(m))).toBe(true);
    });
  },
);
it('joins every allocated Swedish occurrence and tracks formal teaching under one identity', () => {
  const ledger = csv('vocabulary_occurrences').filter((r) => r.unitId === 'unit.belongings');
  expect(
    ['introduction', 'promotion', 'reinforcement', 'supplied'].map(
      (k) => ledger.filter((r) => r.event === k).length,
    ),
  ).toEqual([19, 2, 39, 1]);
  const forms = courseLessons('sv').filter((u) => lessonNumber(u).unit <= 3).flatMap((u) =>
    u.lesson.steps.flatMap((s) =>
      introductionForms(u, s).map((f) => ({ ...f, lesson: u.lesson.id })),
    ),
  );
  const roles = new Map(
    forms.filter((f) => f.target.startsWith('sv-')).map((f) => [f.target, f.role]),
  );
  expect([roles.size, [...roles.values()].filter((r) => r === 'production').length]).toEqual([
    63, 39,
  ]);
  const availableOnly: string[] = [];
  for (const r of ledger) {
    const u = sv.find((u) => u.lesson.id === r.lessonId)!;
    expect(u.vocabulary.find((w) => w.wordId === r.wordId)?.sense).toBe(r.sense);
    const linked = [
      ...u.lesson.exercises.flatMap((e) => e.linked),
      ...u.lesson.steps.flatMap((s) => ('linked' in s ? s.linked : [])),
    ];
    if (!linked.includes(r.wordId)) {
      expect(r.event).toBe('reinforcement');
      availableOnly.push(r.lemma);
    }
    const actual = forms.filter((f) => f.lesson === r.lessonId && f.target === r.wordId);
    if (r.event === 'introduction' || r.event === 'promotion' || r.newlyTaughtForms)
      expect(actual).toEqual(
        expect.arrayContaining([expect.objectContaining({ form: r.forms, role: r.role })]),
      );
    else expect(actual).toEqual([]);
  }
  expect(availableOnly).toEqual([
    'en',
    'ett',
    'här',
    'du',
    'jag',
    'ja',
    'nyckel',
    'nej',
    'här',
    'där',
  ]);
  const defs = forms.filter((f) => ['nyckeln', 'kortet', 'boken', 'rummet'].includes(f.form));
  expect(defs.map((f) => f.form)).toEqual(['nyckeln', 'kortet', 'boken', 'rummet']);
  expect(defs.every((f) => f.lesson === sv[2].lesson.id)).toBe(true);
  expect(svExercises.filter((e) => e.reviewCandidate).map((e) => e.id.split('.').at(-1))).toEqual([
    'offer-at-the-door',
    'what-you-lack',
  ]);
});
it.each([
  ['Kortet.\nRummet', 'accepted', 'demonstrated', 'demonstrated'],
  ['Kortet. Rumet', 'conflict', 'demonstrated', 'unverified'],
  ['Ett kort\nRummet', 'conflict', 'unverified', 'demonstrated'],
  ['Kortet', 'conflict', 'demonstrated', 'unverified'],
  ['kortet rummet', 'conflict', 'unverified', 'unverified'],
])('retains individual label evidence for %s', (raw, status, card, room) => {
  const u = sv[2],
    e = u.lesson.exercises.find((e) => e.id.endsWith('label-two-known-entries'))!;
  const o = evaluate(u.lesson, e, 1, e.id, raw, false);
  expect(o.classification).toBe(status);
  expect(o.dimensions).toEqual({ kortet: card, rummet: room });
  expect(o.observations.slice(1).map((o) => [o.form, o.evidence])).toEqual([
    ['kortet', card],
    ['rummet', room],
  ]);
});

it('teaches each Finnish I-form at its introduction, including the later formal use of earlier support', () => {
  const all = courseLessons('fi').filter(({ stageId }) => stageId === 'stage.a1-foundations').flatMap((u) =>
    u.lesson.steps.flatMap((s) => introductionForms(u, s).map((f) => ({ ...f, step: s.id }))),
  );
  const expected: Record<string, string> = {
    haluta: 'haluan',
    tarvita: 'tarvitsen',
    tietaa: 'tiedän',
    ymmartaa: 'ymmärrän',
    voida: 'voin',
    tehda: 'teen',
    menna: 'menen',
    tulla: 'tulen',
    lukea: 'luen',
    kirjoittaa: 'kirjoitan',
    opiskella: 'opiskelen',
    kysya: 'kysyn',
    vastata: 'vastaan',
    sanoa: 'sanon',
  };
  for (const [lemma, form] of Object.entries(expected)) {
    const rows = all.filter((f) => f.target === 'vocab.' + lemma);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toMatchObject({ form, step: rows[0].step, role: 'production' });
  }
  for (const [id, form] of [
    ['nyt', 'nyt'],
    ['ehka', 'ehkä'],
  ]) {
    expect(all.filter((f) => f.target === 'vocab.' + id)).toEqual([
      expect.objectContaining({
        form,
        role: 'production',
        step: 'step.everyday-actions.going-coming.now-maybe',
      }),
    ]);
  }
  for (const id of ['saada', 'pitaa', 'nahda', 'kuulla', 'auttaa']) {
    expect(all.filter((f) => f.target === 'vocab.' + id).map((f) => f.role)).toEqual([
      'recognition',
    ]);
    expect(
      fiExercises
        .filter((e) => e.scored.includes('vocab.' + id))
        .every((e) => e.kind === 'matching' || e.kind === 'multiple_choice'),
    ).toBe(true);
  }
});
it('counts supplied decisions, each normal route, and both complete packages', () => {
  for (const [units, counts] of [
    [fi, [6, 114, 81, 81, 91, 4, 55, 77]],
    [sv, [5, 56, 48, 43, 45, 1, 34, 49]],
  ] as const) {
    const lessons = units.map((u) => u.lesson),
      steps = lessons.flatMap((l) => l.steps),
      bank = lessons.flatMap((l) => l.exercises);
    const parallel = steps.flatMap((s) => (s.kind === 'checkpoint' ? (s.parallel ?? []) : []));
    const normal = bank.filter((e) => !parallel.includes(e.id));
    expect([
      units.length,
      steps.length,
      bank.length,
      normal.length,
      normal.reduce((n, e) => n + (e.kind === 'matching' ? e.pairs.length : 1), 0),
      steps.filter((s) => !s.required).length,
      ...[0, 1].map((i) => lessons.reduce((n, l) => n + l.minutes[i], 0)),
    ]).toEqual(counts);
  }
  expect(
    ['multiple_choice', 'text_input', 'token_build', 'transform', 'matching'].map((k) => [
      fiExercises.slice(0, 81).filter((e) => e.kind === k).length,
      svExercises.filter((e) => e.kind === k).length,
    ]),
  ).toEqual([
    [27, 16],
    [32, 23],
    [10, 4],
    [4, 4],
    [8, 1],
  ]);
});
it.each([
  ['hall-log', 'Det är ett nyckel', 'Object', 'demonstrated'],
  ['pool-log', 'Det är en kort', 'Indefinite article', 'unverified'],
  ['hall-locate', 'En nyckel är här', 'Location', 'demonstrated'],
  ['hall-locate', 'Nyckeln är där', 'Known noun form', 'demonstrated'],
  ['hall-locate', 'Nyckeln är där', 'Location', 'difficulty'],
  ['pool-locate', 'Här står det', 'Location', undefined],
  ['hall-availability', 'Jag har nyckeln. Jag saknar kortet', 'Used conjunction', 'unverified'],
  ['pool-availability', 'Jag har kortet men saknar boken', 'Missing item', 'demonstrated'],
] as const)('records bounded evidence for %s / %s / %s', (id, raw, axis, evidence) => {
  const { lesson } = sv[4],
    e = lesson.exercises.find((e) => e.id.endsWith('.' + id))!;
  const result = evaluate(lesson, e, 1, e.id, raw, false);
  expect(result.dimensions?.[axis]).toBe(evidence);
  expect(result.observations).toEqual([]);
});
