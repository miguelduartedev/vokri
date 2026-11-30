import { readFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';
import { courseLessons, introductionForms, lessonNumber, reviewBank, unitLessons } from '@/domain/course';
import { evaluate } from '@/domain/course/interaction';
import { validateUnit } from '@/domain/course/schema';

const fi = unitLessons('fi', 'unit.where-are-you'),
  sv = unitLessons('sv', 'unit.daily-timetable');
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
it.each(fi.map((u, i) => [i + 1, u] as const))(
  'matches Finnish 4.%i steps, notes and checkpoint order',
  (i, u) => {
    validateUnit(u);
    const section = finnish.split(/^## Lesson 4\.\d — /m)[i];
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
        expect(step.encounters).toEqual([
          ...quoted(targets),
          ...introductionForms(u, step)
            .filter((f) => f.target.startsWith('vocab.') && !quoted(targets).includes(f.target))
            .map((f) => f.target),
        ]);
      } else {
        const children = (copy.match(/[A-F]\d\d/g) ?? []).map(
          (t) => finnishRows.find((r) => r[1] === t)![2],
        );
        expect(step.kind === 'exercise' ? [step.exerciseId] : step.children).toEqual(children);
        if (step.kind === 'checkpoint') {
          expect(copy).toContain('**' + step.heading + '**');
          expect(copy).toContain('“' + step.instruction + '”');
        }
      }
    });
    expect(section).toContain('**Headline:** “' + u.lesson.completion.heading + '”');
    expect(section).toContain('**Copy:** “' + u.lesson.completion.body + '”');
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
    const near = [...field('Near feedback').matchAll(/\x60([^\x60]+)\x60 → (.*?)(?=; \x60|$)/g)];
    expect(e.feedback.near ?? {}).toEqual(Object.fromEntries(near.map((m) => [m[1], m[2]])));
    const a = field('Answer');
    if (e.kind === 'multiple_choice') {
      expect(e.accepted).toEqual(quoted(a).slice(-1));
      expect(a).toContain(e.choices.map((c) => '\x60' + c.id + '\x60 ' + c.text).join(' · '));
      for (const option of e.choices) expect(option.text).not.toMatch(/[.]\.$/);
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
  'ask-start': 'phrase.ask-when-someone-starts',
  'whole-hour': 'phrase.give-a-whole-hour',
  wait: 'phrase.tell-someone-where-to-wait',
  routine: 'grammar.subject-first-routine',
  'time-first': 'grammar.time-first-main-clause',
  'arrival-check': 'capability.confirm-a-meeting-and-routine',
  'give-name': 'phrase.give-your-name',
  repeat: 'phrase.request-a-repeat',
  where: 'phrase.ask-where-someone-lives',
  negation: 'grammar.subject-first-negation',
  possess: 'phrase.report-possession',
  known: 'grammar.known-singular-reference',
  reference: 'grammar.follow-object-reference',
});
const resolve = (s: string) =>
  s
    .split(' ')
    .filter((k) => k !== '—')
    .map((k) => ids[k.split('=').at(-1)!]);
it.each(sv.map((u, i) => [i + 1, u] as const))(
  'matches all Swedish 4.%i activities, stimuli and feedback',
  (i, u) => {
    validateUnit(u);
    const chapter = swedish.split(/^## 4\.\d · /m)[i];
    expect(chapter).toContain('**Lesson complete** · “' + u.lesson.completion.body + '”');
    expect(chapter).toContain('**Next retrieval** · ' + u.lesson.completion.nextRetrieval);
    const records = chapter
      .split(/(?=^\*\*[\w-]+\*\* · \x60|^\x60ex\.daily-timetable\.)/m)
      .slice(1);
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
      if (e.kind === 'transform') expect(e.stimulus).toBe(f('Materials'));
      const feedback = f('Feedback');
      const messages = new Set(
        Object.values({
          ...e.feedback.specific,
          ...e.feedback.near,
          ...e.feedback.otherValidForm,
        }),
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

it('reconciles the Swedish Unit 4 ledger, exact introductions and both promotions', () => {
  const ledger = csv('vocabulary_occurrences').filter((r) => r.unitId === 'unit.daily-timetable');
  const forms = courseLessons('sv').filter((u) => lessonNumber(u).unit <= 4).flatMap((u) =>
    u.lesson.steps.flatMap((s) =>
      introductionForms(u, s).map((f) => ({
        ...f,
        lesson: u.lesson.id,
        step: s.id,
      })),
    ),
  );
  const unitForms = forms.filter(
    (f) => f.lesson.startsWith('lesson.daily-timetable') && f.target.startsWith('sv-'),
  );
  expect(unitForms.filter((f) => f.role === 'production')).toHaveLength(20);
  expect(unitForms).toHaveLength(29);
  expect(new Set(unitForms.map((f) => f.target + '/' + f.form)).size).toBe(28);
  const distinct = new Map(
    forms.filter((f) => f.target.startsWith('sv-')).map((f) => [f.target, f.role]),
  );
  expect([
    distinct.size,
    [...distinct.values()].filter((role) => role === 'production').length,
  ]).toEqual([90, 59]);
  const old = new Set(
    forms
      .filter((f) => !f.lesson.startsWith('lesson.daily-timetable'))
      .map((f) => f.target + '/' + f.form),
  );
  expect(
    new Set(unitForms.map((f) => f.target + '/' + f.form).filter((key) => !old.has(key))).size,
  ).toBe(27);
  for (const r of ledger) {
    const u = sv.find((u) => u.lesson.id === r.lessonId)!;
    const reference = u.vocabulary.find((w) => w.wordId === r.wordId);
    if (r.event !== 'supplied' || reference) expect(reference?.sense).toBe(r.sense);
    const matches = unitForms.filter(
      (f) => f.target === r.wordId && f.lesson === r.lessonId && f.form === r.forms,
    );
    if (r.event === 'introduction' || r.event === 'promotion')
      expect(matches).toEqual([expect.objectContaining({ form: r.forms, role: r.role })]);
    else expect(matches).toEqual([]);
    if (r.event === 'reinforcement')
      expect(forms.some((f) => f.target === r.wordId && f.form === r.forms)).toBe(true);
  }
  expect(
    unitForms.filter((f) => f.target === ids.sju).map((f) => [f.role, f.step.split('.').at(-1)]),
  ).toEqual([
    ['recognition', 'two-more-entrances'],
    ['production', 'give-the-whole-hour'],
  ]);
  expect(unitForms.filter((f) => f.target === ids.jobba).map((f) => f.role)).toEqual([
    'production',
  ]);
  expect(unitForms.every((f) => !f.lesson.endsWith('confirm-an-arrival'))).toBe(true);
});

it('preserves the Finnish forms, exact checkpoint size and assessment boundaries', () => {
  const forms = fi.flatMap((u) => u.lesson.steps.flatMap((s) => introductionForms(u, s)));
  for (const [form, target] of [
    ['talossa', 'talo'],
    ['huoneessa', 'huone'],
    ['kaupassa', 'kauppa'],
    ['asunnossa', 'asunto'],
    ['kotiin', 'koti'],
    ['kotona', 'koti'],
    ['kauppaan', 'kauppa'],
    ['kouluun', 'koulu'],
  ])
    expect(forms).toContainEqual(expect.objectContaining({ form, target: 'vocab.' + target }));
  expect(forms.some((f) => f.target === 'vocab.kyla')).toBe(false);
  expect(
    fi[0].vocabulary.filter(
      (w) => w.role === 'recognition' && forms.some((f) => f.target === w.wordId),
    ),
  ).toHaveLength(5);
  const final = fi.at(-1)!.lesson.steps.at(-1)!;
  expect(final.kind).toBe('checkpoint');
  if (final.kind === 'checkpoint') expect(final.children).toHaveLength(10);
  const arrangement = fiExercises.find((e) => e.id.endsWith('final-integrated'))!;
  expect(arrangement.kind).toBe('token_build');
  if (arrangement.kind !== 'token_build') throw Error('Missing final sentence arrangement');
  expect(
    evaluate(
      fi.at(-1)!.lesson,
      arrangement,
      1,
      arrangement.id,
      JSON.stringify(arrangement.sequences[0]),
      false,
    ),
  ).toMatchObject({
    classification: 'accepted',
    modality: 'guided_construction',
    observations: [],
  });
});

const grade = (suffix: string, raw: string, support = false) => {
  const { lesson } = sv.find((u) => u.lesson.exercises.some((e) => e.id.endsWith('.' + suffix)))!;
  const e = lesson.exercises.find((e) => e.id.endsWith('.' + suffix))!;
  return evaluate(lesson, e, 1, e.id, raw, false, support);
};
it.each([
  ['rehearsal-pass-it-on', '19:00\nLindgatan tre', 'accepted', 'demonstrated', 'demonstrated'],
  ['rehearsal-pass-it-on', 'Lindgatan 3 7', 'accepted', 'demonstrated', 'demonstrated'],
  ['rehearsal-pass-it-on', 'Lindgatan 3, 07.00', 'conflict', 'demonstrated', 'difficulty'],
  ['rehearsal-pass-it-on', 'Lindgatan 7, 19.00', 'conflict', 'difficulty', 'demonstrated'],
  ['studio-pass-it-on', 'Bergsgatan 4', 'conflict', 'demonstrated', 'unverified'],
  ['studio-pass-it-on', 'kl. 8', 'conflict', 'unverified', 'demonstrated'],
  ['studio-pass-it-on', '08:00 Bergsgatan fyra', 'accepted', 'demonstrated', 'demonstrated'],
])('grades the authored %s handover %s', (exercise, raw, classification, place, hour) => {
  expect(grade(exercise, raw)).toMatchObject({
    classification,
    dimensions: { Place: place, Hour: hour },
    observations: [],
  });
});
it('keeps work, place, reference, and time-first dimensions distinct', () => {
  expect(
    grade('give-the-work-location', 'Jag arbetar hemma').observations.map((o) => o.evidence),
  ).toEqual(['unverified', 'demonstrated']);
  expect(grade('refer-across-the-room', 'Den ligger där').observations).toEqual([
    expect.objectContaining({
      target: 'grammar.follow-object-reference',
      evidence: 'demonstrated',
    }),
  ]);
  expect(grade('refer-across-the-room', 'Det är där').dimensions).toEqual({
    'Known-object reference': 'difficulty',
    Location: 'demonstrated',
  });
  expect(grade('studio-pass-it-on', 'Bergsgatan 4, kl. 8', true)).toMatchObject({
    assisted: false,
    assistedDimensions: ['Place'],
  });
  expect(grade('rehearsal-pass-it-on', 'Lindgatan 3, 07.00').feedback).toBe(
    'This rehearsal is in the evening.',
  );
  expect(grade('rehearsal-pass-it-on', 'Lindgatan 7, 19:00').feedback).toBe(
    'Seven belongs to the clock.',
  );
  expect(grade('rehearsal-rota-entry', 'Klockan åtta hon börjar').dimensions).toMatchObject({
    Event: 'demonstrated',
    Person: 'demonstrated',
    Hour: 'demonstrated',
    'Time-first order': 'difficulty',
  });
  expect(grade('pass-the-new-address', 'Bergsgatan 3').classification).toBe('alternative');
  expect(grade('give-an-open-start', 'Klockan nio börjar jag').observations).toEqual([]);
});

it('requires the Finnish stem, spelling and spatial meaning requested by the exercise', () => {
  const fixtures = [
    ['checkpoint-in-house', 'olen talo', 'near', /talossa/],
    ['final-in-shop', 'Olen kauppassa', 'near', /kaupassa/],
    ['final-in-shop', '  OLEN  KAUPASSA! ', 'accepted', /kaupassa/],
    ['final-toilet-question', 'missä vesa on', 'near', /vessa/],
    ['final-destination', 'Menen koulussa', 'near', /kouluun/],
  ] as const;
  for (const [suffix, raw, classification, feedback] of fixtures) {
    const { lesson } = fi.find((u) => u.lesson.exercises.some((e) => e.id.endsWith('.' + suffix)))!;
    const e = lesson.exercises.find((e) => e.id.endsWith('.' + suffix))!;
    expect(evaluate(lesson, e, 1, e.id, raw, false)).toMatchObject({
      classification,
      feedback: expect.stringMatching(feedback),
    });
  }
});
