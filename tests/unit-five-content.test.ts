import { readFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';
import { courseLessons, introductionForms, lessonNumber, reviewBank, unitLessons } from '@/domain/course';
import { evaluate } from '@/domain/course/interaction';
import { validateUnit } from '@/domain/course/schema';

const fi = unitLessons('fi', 'unit.food-and-quantities'),
  sv = unitLessons('sv', 'unit.cafe-and-market');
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
  'matches Finnish 5.%i steps, notes and checkpoint order',
  (i, u) => {
    validateUnit(u);
    const section = finnish.split(/^## Lesson 5\.\d — /m)[i];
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
      demand.split(' · difficulty ')[0].trim(),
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
      expect(e.accepted).toEqual(e.kind === 'token_build' ? quoted(a).slice(-1) : quoted(a));
      if (e.kind === 'token_build') {
        expect(a.replace(/\x60/g, '')).toContain(e.tokens.map((t) => t.text).join(' / '));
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
  'counter-order': 'phrase.place-a-counter-order',
  'want-frame': 'phrase.say-what-you-want',
  'polite-wish': 'phrase.make-a-polite-wish',
  'ask-price': 'phrase.ask-the-price',
  'pay-card': 'phrase.ask-to-pay-by-card',
  point: 'grammar.point-with-a-known-noun',
  plural: 'grammar.count-buns-and-eggs',
  'modal-want': 'grammar.vill-plus-infinitive',
  'modal-can': 'grammar.kan-plus-infinitive',
  'purchase-check': 'capability.buy-a-quantity-and-read-the-price',
  repeat: 'phrase.request-a-repeat',
  known: 'grammar.known-singular-reference',
  reference: 'grammar.follow-object-reference',
  'yes-no': 'grammar.direct-yes-no-question',
});
const resolve = (s: string) =>
  s
    .split(' ')
    .filter((k) => k !== '—')
    .map((k) => ids[k.split('=').at(-1)!]);
it.each(sv.map((u, i) => [i + 1, u] as const))(
  'matches all Swedish 5.%i activities, stimuli and feedback',
  (i, u) => {
    validateUnit(u);
    const chapter = swedish.split(/^## 5\.\d · /m)[i];
    expect(chapter).toContain('**Lesson complete** · “' + u.lesson.completion.body + '”');
    expect(chapter).toContain('**Next retrieval** · ' + u.lesson.completion.nextRetrieval);
    const records = chapter
      .split(/(?=^\*\*[\w-]+\*\* · \x60|^\x60ex\.cafe-and-market\.)/m)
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
          expect(f('Materials')).toContain(e.choices.map((c) => c.id + ' ' + c.text).join(' · '));
        if (e.kind === 'token_build')
          expect(e.tokens.map((t) => t.text).join(' · ')).toBe(f('Materials'));
        for (const raw of e.kind === 'token_build'
          ? e.sequences.map((s) => JSON.stringify(s))
          : e.accepted)
          expect(evaluate(u.lesson, e, 1, e.id, raw, false).classification).toBe('accepted');
      }
      for (const msg of messages)
        if (!e.capability || e.kind !== 'text_input') expect(feedback).toContain(msg);
      for (const part of feedback.split(' → ').slice(1))
        expect(
          [...messages].some((m) => m.split(' → ').some((fragment) => part.startsWith(fragment))),
        ).toBe(true);
    });
  },
);

it('reconciles every Swedish allocation event and the exact forms before and after promotions', () => {
  const ledger = csv('vocabulary_occurrences').filter((r) => r.unitId === 'unit.cafe-and-market');
  const byStep = courseLessons('sv').filter((u) => lessonNumber(u).unit <= 5)
    .flatMap((u) =>
      u.lesson.steps.flatMap((step) =>
        introductionForms(u, step).map((f) => ({ ...f, lesson: u.lesson.id, step: step.id })),
      ),
    )
    .filter((f) => f.target.startsWith('sv-'));
  const idsToRoles = new Map(byStep.map((f) => [f.target, f.role]));
  expect([
    idsToRoles.size,
    [...idsToRoles.values()].filter((r) => r === 'production').length,
  ]).toEqual([112, 74]);
  const current = byStep.filter((f) => f.lesson.startsWith('lesson.cafe-and-market'));
  expect(current.filter((f) => f.role === 'production')).toHaveLength(22);
  const earlier = new Set(
    byStep.filter((f) => !current.includes(f)).map((f) => f.target + '/' + f.form),
  );
  expect(
    current.filter(
      (f, i) =>
        !earlier.has(f.target + '/' + f.form) &&
        current.findIndex((g) => g.target === f.target && g.form === f.form) === i,
    ),
  ).toHaveLength(29);
  expect(ledger.filter((e) => e.event === 'introduction')).toHaveLength(22);
  expect(ledger.filter((e) => e.event === 'promotion').map((e) => e.lemma)).toEqual([
    'köpa',
    'kvitto',
  ]);
  expect(ledger).toHaveLength(78);
  for (const row of ledger) {
    const unit = sv.find((candidate) => candidate.lesson.id === row.lessonId)!;
    if (row.event !== 'supplied') {
      const sense = unit.vocabulary.find((word) => word.wordId === row.wordId)?.sense;
      if (row.lemma === 'vad') {
        expect(sense).toBe('what, in the name question');
        expect(row.sense).toBe('what, in a name or price question');
        expect(unit.lesson.exercises.some((exercise) => exercise.scored.includes(row.wordId))).toBe(
          false,
        );
      } else expect(sense).toBe(row.sense);
      for (const form of row.forms.split(' | '))
        expect(byStep.some((f) => f.target === row.wordId && f.form === form)).toBe(true);
    }
    const records = current.filter((f) => f.lesson === row.lessonId && f.target === row.wordId);
    const expected = (
      row.newlyTaughtForms || (row.event === 'promotion' ? row.newProductiveForms : '')
    )
      .split(' | ')
      .filter(Boolean);
    for (const form of expected)
      expect(records).toContainEqual(
        expect.objectContaining({ form, role: row.role, sense: row.sense }),
      );
    if (!expected.length) {
      for (const form of row.forms.split(' | '))
        expect(records.some((f) => f.form === form)).toBe(false);
    }
  }
  expect(current.find((f) => f.target === ids.den)?.step).toBe(
    'step.cafe-and-market.point-from-the-counter',
  );
  expect(current.find((f) => f.target === ids.ha)?.form).toBe('ha');
  expect(current.find((f) => f.target === ids.kort)?.form).toBe('kort');
  expect(byStep.filter((f) => f.target === ids.den && !current.includes(f))).toEqual([]);
});

const grade = (suffix: string, raw: string, previous = false) => {
  const { lesson } = sv.find((u) => u.lesson.exercises.some((e) => e.id.endsWith('.' + suffix)))!;
  const exercise = lesson.exercises.find((e) => e.id.endsWith('.' + suffix))!;
  return evaluate(lesson, exercise, 1, exercise.id, raw, previous);
};
it.each([
  ['community', 'Hej, jag vill ha 2 bullar, tack!', 'demonstrated', 'demonstrated', 'demonstrated'],
  ['community', 'Två bulle', 'demonstrated', 'demonstrated', 'unverified'],
  ['community', 'Tre bullar', 'demonstrated', 'difficulty', 'demonstrated'],
  ['farm', 'Tre äggar', 'demonstrated', 'demonstrated', 'difficulty'],
  ['farm', 'Tre bullar', 'difficulty', 'demonstrated', 'demonstrated'],
])(
  'keeps product, count and noun form for %s order %s',
  (counter, raw, product, quantity, form) => {
    expect(grade(counter + '-order-before-the-quote', raw)).toMatchObject({
      dimensions: { Product: product, Quantity: quantity, 'Noun form': form },
      capability: {
        result: product === quantity && quantity === 'demonstrated' ? 'demonstrated' : 'difficulty',
      },
      observations: [],
    });
  },
);
it('recognises a quoted amount despite currency morphology and keeps short orders practical', () => {
  expect(grade('community-read-the-total', 'tjugo krona')).toMatchObject({
    assisted: false,
    classification: 'alternative',
    dimensions: { 'Quoted amount': 'demonstrated', 'Currency form': 'difficulty' },
    capability: { result: 'demonstrated' },
  });
  expect(grade('farm-read-the-total', '9')).toMatchObject({
    classification: 'accepted',
    assisted: false,
    observations: [],
  });
  expect(grade('state-what-you-want-to-have', 'Tre ägg').classification).toBe('alternative');
  expect(grade('look-up-a-larger-quote', 'b')).toMatchObject({
    classification: 'accepted',
    modality: 'supported_recognition',
    observations: [],
  });
  expect(
    grade('ask-before-you-buy', 'Vad kostar det').observations.some((o) => o.target === ids.det),
  ).toBe(false);
});
it('scores the Finnish final four intact dialogue chunks only as guided capability', () => {
  const { lesson } = fi.at(-1)!;
  const checkpoint = lesson.steps.at(-1)!;
  expect(checkpoint.kind).toBe('checkpoint');
  if (checkpoint.kind !== 'checkpoint') throw Error('Missing checkpoint');
  expect(checkpoint.children).toHaveLength(10);
  const ex = lesson.exercises.find((e) => e.id.endsWith('final-dialogue'))!;
  if (ex.kind !== 'token_build') throw Error('Missing construction');
  expect(ex.tokens).toHaveLength(4);
  expect(evaluate(lesson, ex, 1, ex.id, JSON.stringify(ex.sequences[0]), false)).toMatchObject({
    classification: 'accepted',
    modality: 'guided_construction',
    observations: [],
  });
});
