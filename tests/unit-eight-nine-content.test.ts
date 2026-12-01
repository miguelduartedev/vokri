import { readFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';
import { courseLessons, introductionForms, lessonNumber, unitLessons, reviewBank } from '@/domain/course';
import { evaluate, updateAnswerLine } from '@/domain/course/interaction';
import { validateUnit } from '@/domain/course/schema';

describe('Finnish Getting Around', () => {
  const units = unitLessons('fi', 'unit.getting-around');
  it('preserves both four-turn containers and the separate Review bank', () => {
    units.forEach(validateUnit);
    expect(units.at(-1)!.lesson.steps.flatMap((s) => s.kind === 'checkpoint' ? [s.children.length] : [])).toEqual([4, 4]);
    expect(reviewBank('fi', 'unit.getting-around')).toHaveLength(16);
  });
  it('independently checks each fixed line without claiming lexical recall', () => {
    const lesson = units.at(-1)!.lesson;
    const ex = lesson.exercises.find((e) => e.id.endsWith('integrated-three-lines'))!;
    const score = (answer: string) => evaluate(lesson, ex, 1, ex.id, answer, false);
    const partial = updateAnswerLine('', 3, 0, 'Hei! Olen Aino.');
    expect(partial).toBe('Hei! Olen Aino.\n\n');
    const withCoffee = updateAnswerLine(partial, 3, 1, 'Tänään juon kahvia.');
    expect(updateAnswerLine(withCoffee, 3, 2, 'Menen keskustaan.')).toBe(ex.accepted[0]);
    expect(score('Moi! Olen Aino.\r\nTänään minä juon kahvia.\r\nMinä menen keskustaan.'))
      .toMatchObject({ classification: 'accepted', modality: 'independent_retrieval', observations: [] });
    expect(score('Moi! Olen Aino. Tänään minä juon kahvia. Minä menen keskustaan.').classification).not.toBe('accepted');
    expect(score('Moi! Olen Aino.\nTänään minä juon kahvi.\nMinä menen keskustaan.').classification).not.toBe('accepted');
  });
});

describe('Swedish Family and relationships', () => {
  const units = unitLessons('sv', 'unit.people-close-to-me');
  function score(suffix: string, answer: string) {
    const lesson = units.find((u) => u.lesson.exercises.some((e) => e.id.endsWith('.' + suffix)))!.lesson;
    const ex = lesson.exercises.find((e) => e.id.endsWith('.' + suffix))!;
    return evaluate(lesson, ex, 1, ex.id, answer, false);
  }
  it('validates the exact fixture and distinguishes nouns, articles and agreement', () => {
    units.forEach(validateUnit);
    expect(score('write-the-family-headings', 'syster. en familj. en bror').dimensions)
      .toMatchObject({ 'Sister noun': 'demonstrated', 'Sister article': 'difficulty', 'Brother label': 'demonstrated' });
    expect(score('write-happy-captions', 'glada glada').dimensions)
      .toMatchObject({ Singular: 'difficulty', Plural: 'demonstrated' });
    expect(score('write-to-the-parent', 'Ditt barn är pigg').dimensions)
      .toEqual({ Possessive: 'demonstrated', Adjective: 'difficulty' });
  });
  it('keeps named helpers distinct from pronoun production and preserves informal communication', () => {
    expect(score('directory-report-the-help', 'Liv Ek hjälper mig').dimensions)
      .toMatchObject({ 'Help event': 'demonstrated', 'Subject pronoun': 'unverified', 'Object pronoun': 'demonstrated' });
    expect(score('workshop-report-the-help', 'Jag hjälper dej')).toMatchObject({
      classification: 'alternative',
      dimensions: { 'Help event': 'demonstrated', 'Object pronoun': 'unverified' },
    });
    expect(score('directory-read-the-clue', 'b').assisted).toBe(true);
  });
});

describe('Swedish People, then and now', () => {
  const units = unitLessons('sv', 'unit.then-and-now');
  function score(suffix: string, answer: string) {
    const lesson = units.find((u) => u.lesson.exercises.some((e) => e.id.endsWith('.' + suffix)))!.lesson;
    const ex = lesson.exercises.find((e) => e.id.endsWith('.' + suffix))!;
    return evaluate(lesson, ex, 1, ex.id, answer, false);
  }
  it('validates all four paired station containers', () => {
    units.forEach(validateUnit);
    expect(units.at(-1)!.lesson.steps.flatMap((s) =>
      s.kind === 'checkpoint' ? [[s.children.length, s.parallel?.length]] : [],
    )).toEqual([[4, 4], [3, 3], [3, 3], [1, 1]]);
  });
  it('keeps a completed event, currently true facts, verb forms and naming separate', () => {
    expect(score('change-send-astas-update', 'Hon jobbade hemma igår. Hon bor i Mora').dimensions)
      .toMatchObject({ 'Completed event': 'demonstrated', 'Current home': 'difficulty', 'Named person': 'unverified' });
    expect(score('change-send-veras-update', 'Nu arbetar hon hemma. Vera flyttade till Mora')).toMatchObject({
      classification: 'accepted',
      dimensions: { 'Completed event': 'demonstrated', 'Current routine': 'demonstrated', 'Past form': 'demonstrated', 'Present form': 'unverified' },
    });
  });
  it('rejects conflicting time cues while keeping event, actor and verb evidence', () => {
    for (const [suffix, answer] of [
      ['change-send-astas-update', 'I går jobbade Asta i förrgår hemma. Nu bor hon i Falun.'],
      ['change-send-astas-update', 'Asta jobbade i går hemma i förrgår. Hon bor i Falun.'],
      ['change-send-veras-update', 'Då flyttade Vera i går till Mora. Nu jobbar hon hemma.'],
    ]) {
      expect(score(suffix, answer)).toMatchObject({
        scorer: 2,
        classification: 'conflict',
        dimensions: {
          Actor: 'demonstrated', 'Completed event': 'demonstrated', 'Past form': 'demonstrated',
          'Event time frame': 'difficulty', 'Usable update': 'difficulty',
        },
      });
    }
    expect(score('change-send-veras-update', 'Idag jobbar hon hemma. Då flyttade Vera till Mora.').classification).toBe('accepted');
    expect(score('change-send-veras-update', 'Då flyttade Vera till Mora. Nu jobbar Asta hemma.').classification).toBe('conflict');
    expect(score('change-send-astas-update', 'Igår arbetade hon hemma och bor nu i Falun.').dimensions)
      .toMatchObject({ 'Usable update': 'demonstrated', 'Named person': 'unverified', 'Past form': 'unverified' });
  });
  it('marks the film borrowed from the supplied message without discounting the planned day and hour', () => {
    expect(score('break-plan-the-screening', 'Vill du se film kl. 19 på lördag?')).toMatchObject({
      classification: 'accepted', assisted: false, assistedDimensions: ['Activity'],
      dimensions: { Activity: 'demonstrated', Day: 'demonstrated', Hour: 'demonstrated' },
    });
  });
  it('separates reply support, travel details, commerce, and planning grammar', () => {
    expect(score('visitor-introduce-vera', 'Vera är min vän. Hon bor i Mora')).toMatchObject({
      assisted: false, assistedDimensions: ['Home'],
    });
    expect(score('class-send-the-evening-details', 'Vi börjar klockan sju på Bokgatan tre')).toMatchObject({
      classification: 'accepted', dimensions: { Street: 'demonstrated', Hour: 'demonstrated', 'Written number word': 'demonstrated' },
    });
    expect(score('class-send-the-evening-details', 'Bokgatan 3 07.00').dimensions).toMatchObject({ Place: 'demonstrated', Hour: 'difficulty' });
    expect(score('break-order-eggs', '3 äggar').dimensions).toMatchObject({ 'Noun form': 'difficulty', 'Usable order': 'demonstrated' });
    expect(score('break-plan-the-screening', 'Film på lördag').dimensions).toMatchObject({ Hour: 'unverified', 'Feasible suggestion': 'demonstrated' });
    expect(score('break-choose-the-later-game', 'Vill du spela på fredag klockan sex').dimensions).toMatchObject({
      Day: 'demonstrated', Hour: 'difficulty', 'Plan construction': 'demonstrated',
    });
  });
});

const layouts = [
  ['fi', 'unit.getting-around', [6, 133, 101, 101, 116, 16]],
  ['sv', 'unit.people-close-to-me', [5, 53, 44, 40, 50, 0]],
  ['sv', 'unit.then-and-now', [5, 46, 53, 42, 46, 0]],
] as const;
const quoted = (text: string) => [...text.matchAll(/\x60([^\x60]+)\x60/g)].map((m) => m[1]);
const lexical = (text: string) => quoted(text).filter((value) => /^(vocab|phrase|grammar)\./.test(value));
const ledger = (name: string) =>
  parse(readFileSync('docs/curriculum/swedish/vocabulary/a1_foundations_' + name + '.csv', 'utf8'), {
    columns: true,
  }) as Record<string, string>[];
const svIds = new Map(ledger('lexical_targets').map((row) => [row.lemma, row.wordId]));
for (const [k, v] of Object.entries({
  introduce: 'phrase.introduce-a-person',
  'my-circle': 'phrase.identify-a-person-in-my-circle',
  know: 'phrase.say-who-knows-whom',
  owner: 'grammar.possessive-agreement',
  roles: 'grammar.subject-and-object-in-an-exchange',
  'after-be': 'grammar.adjective-after-vara',
  'circle-check': 'capability.introduce-people-and-explain-connections',
  'identify-by-fact': 'phrase.identify-with-a-subject-relative',
  join: 'grammar.guided-subject-relative',
  pairs: 'grammar.notice-familiar-present-and-past-pairs',
  'change-check': 'capability.introduce-a-person-and-describe-a-change',
  'time-first': 'grammar.time-first-main-clause',
  where: 'phrase.ask-where-someone-lives',
  'ask-language': 'phrase.ask-about-a-language',
  'yes-no': 'grammar.direct-yes-no-question',
  negation: 'grammar.subject-first-negation',
  frequency: 'grammar.describe-activity-frequency',
  like: 'phrase.share-an-interest',
  'plan-frame': 'phrase.state-a-shared-plan',
  future: 'grammar.ska-plus-infinitive',
  'profile-check': 'capability.ask-and-correct-a-profile',
  'arrival-check': 'capability.confirm-a-meeting-and-routine',
  'purchase-check': 'capability.buy-a-quantity-and-read-the-price',
  'leisure-check': 'capability.agree-on-an-activity-and-time',
  'update-check': 'capability.report-a-finished-event-and-routine',
  'whole-hour': 'phrase.give-a-whole-hour',
  wait: 'phrase.tell-someone-where-to-wait',
  known: 'grammar.known-singular-reference',
  'counter-order': 'phrase.place-a-counter-order',
  plural: 'grammar.count-buns-and-eggs',
  point: 'grammar.point-with-a-known-noun',
  repeat: 'phrase.request-a-repeat',
  'before-now': 'phrase.contrast-an-earlier-and-current-situation',
})) svIds.set(k, v);

const svTargets = (line: string) => line.split(/\s+/).filter((k) => k !== '—').map((k) => {
  const id = svIds.get(k);
  if (!id) throw Error('Unresolved authored target ' + k);
  return id;
});

describe.each(layouts)('%s %s authoring parity', (language, id, totals) => {
  const units = unitLessons(language, id);
  const number = lessonNumber(units[0]).unit;
  const bank = reviewBank(language, id);
  const source = readFileSync(units[0].source.manuscript, 'utf8');
  const sections = source.split(new RegExp(language === 'fi'
    ? '^## Lesson ' + number + '\\.\\d — '
    : '^## ' + number + '\\.\\d · ', 'm')).slice(1);

  it('recomputes authored delivery and per-route workload', () => {
    const lessons = units.map(({ lesson }) => lesson);
    const normal = lessons.flatMap((lesson) => lesson.steps.flatMap((step) => {
      const exerciseIds = step.kind === 'checkpoint' ? step.children :
        step.kind === 'exercise' ? [step.exerciseId] : [];
      return exerciseIds.map((eid) => lesson.exercises.find((e) => e.id === eid)!);
    }));
    expect([
      lessons.length,
      lessons.reduce((n, l) => n + l.steps.length, 0),
      lessons.reduce((n, l) => n + l.exercises.length, 0),
      normal.length,
      normal.reduce((n, e) => n + (e.kind === 'matching' ? e.pairs.length : 1), 0),
      bank.length,
    ]).toEqual(totals);
    expect(sections).toHaveLength(units.length);
    expect(units.every((u) => u.source.editorialStatus === 'needs_review')).toBe(true);
  });

  if (language === 'fi') {
    const authored = [...source.matchAll(
      /^\*\*([A-FR]\d\d) — \x60([^\x60]+)\x60\*\* · \x60(\w+)\x60 · [^\n]+\n([\s\S]*?)(?=\n\s*\n)/gm,
    )];
    const tags = new Map(authored.map((row) => [row[1], row[2]]));
    it('matches each teaching step, optional note and checkpoint child in source order', () => {
      units.forEach(({ lesson }, i) => {
        const rows = [...sections[i].matchAll(
          /^\| \d+ \| \x60([^\x60]+)\x60 \| \x60(\w+)\x60 \| (.*?) \| (.*?) \| (Yes|No) \|/gm,
        )];
        expect(lesson.steps).toHaveLength(rows.length);
        for (const [j, [, suffix, kind, copy, encounters, required]] of rows.entries()) {
          const step = lesson.steps[j];
          expect([step.id, step.kind, step.required]).toEqual([
            lesson.id.replace('lesson.', 'step.') + '.' + suffix, kind, required === 'Yes',
          ]);
          if ('blocks' in step) {
            expect(step.blocks[0].text).toBe(copy);
            expect(step.encounters).toEqual(expect.arrayContaining(lexical(encounters)));
          } else if (step.kind === 'exercise') expect(step.exerciseId).toBe(tags.get(copy));
          else {
            const range = copy.match(/([A-F])(\d\d)–[A-F](\d\d)/)!;
            expect(step.instruction).toBe(copy);
            expect(step.children).toEqual(Array.from({ length: Number(range[3]) - Number(range[2]) + 1 },
              (_, index) => tags.get(range[1] + String(Number(range[2]) + index).padStart(2, '0'))));
          }
        }
        expect(sections[i]).toContain('“' + lesson.completion.body + '”');
      });
    });

    it('matches every travel exercise and Review key, target and feedback', () => {
      const exercises = [...units.flatMap((u) => u.lesson.exercises), ...bank];
      expect(exercises.map((e) => e.id)).toEqual(authored.map((row) => row[2]));
      for (const [index, [, tag, , kind, body]] of authored.entries()) {
        const e = exercises[index];
        const fields = [...body.matchAll(/\*\*([^\n*]+?):\*\* /g)];
        const values = new Map(fields.map((m, j) => [
          m[1], body.slice(m.index! + m[0].length, fields[j + 1]?.index).trim(),
        ]));
        const get = (...names: string[]) => names.map((k) => values.get(k)).find(Boolean)!;
        expect([e.kind, e.prompt, e.stimulus, e.feedback.correct, e.feedback.notSure]).toEqual([
          kind, get('Prompt'), get('Stimulus'), get('Correct feedback', 'Correct'), get('Not sure', 'Not sure feedback'),
        ]);
        expect(e.linked).toEqual(lexical(get('Linked')));
        expect(e.scored).toEqual(lexical(get('Scored')));
        expect(e.reviewCandidate).toBe(/^(true|yes)/i.test(get('Review eligible')));
        const near = [...get('Near feedback', 'Near').matchAll(/\x60([^\x60]+)\x60 (?:→|:) (.*?)(?=(?:; | )\x60|$)/gs)];
        expect(e.feedback.near ?? {}).toEqual(Object.fromEntries(near.map((m) => [m[1], m[2].trim()])));
        const wrong = get('Wrong feedback', 'Incorrect feedback', 'Wrong');
        if (wrong && !wrong.startsWith('\x60')) expect(e.feedback.other).toBe(wrong);
        for (const [label, value] of values) {
          const choice = label.match(/^Wrong(?: option)? \x60?([a-z])\x60?$/);
          if (choice) expect(e.feedback.specific[choice[1]]).toBe(value);
        }
        if (e.kind === 'multiple_choice') {
          expect(e.accepted).toEqual(quoted(get('Correct option', 'Correct', 'Accepted')).slice(0, 1));
          const options = [...values.entries()].find(([label]) => label.startsWith('Options'))![1];
          for (const choice of e.choices) expect(options).toContain('\x60' + choice.id + '\x60 ' + choice.text);
        } else if (e.kind === 'matching') {
          const pairs = [...values.entries()].find(([label]) => label.startsWith('Matching pairs'))![1].replace(/\*\*/g, '');
          for (const pair of e.pairs) {
            expect(pairs).toContain(pair.leftText + ' ↔ ' + pair.rightText);
            if (pair.target) expect(pairs).toContain(pair.target);
          }
        } else if (tag === 'F21' && e.kind === 'text_input') {
          expect(e.lineKeys).toEqual(['Line 1','Line 2','Line 3'].map((label) => quoted(get(label))));
        } else {
          const accepted = [...values.entries()].find(([label]) => /^Accepted/i.test(label))![1];
          expect(e.accepted).toEqual(quoted(accepted));
          if (e.kind === 'token_build') {
            const tiles = [...values.entries()].find(([label]) => /tiles|tokens/i.test(label))![1];
            expect(e.tokens.map(({ text }) => text)).toEqual(quoted(tiles));
          }
        }
      }
    });
    return;
  }

  it('matches ordered Swedish teaching, exact keys, materials, targets and diagnostics', () => {
    units.forEach(({ lesson }, i) => {
      const section = sections[i];
      const records = [...section.matchAll(
        /^\*\*([\w-]+)\*\* · \x60(\w+)\x60([^\n]*)\n\n|^\x60(ex\.[\w.-]+)\x60 · \x60(\w+)\x60\n\n/gm,
      )];
      const normal = records.filter((r) => r[1]);
      expect(lesson.steps.map((s) => s.id)).toEqual(normal.map((r) => id.replace('unit.', 'step.') + '.' + r[1]));
      const exercises = new Map(lesson.exercises.map((r) => [r.id, r]));
      const seen = [];
      let station;
      for (const [j, record] of records.entries()) {
        const [, suffix, stepKind, header, child, childKind] = record;
        const body = section.slice(record.index! + record[0].length, records[j + 1]?.index);
        const prompt = body.split('\n\n')[0].trim();
        if (suffix) {
          const step = lesson.steps.find((s) => s.id.endsWith('.' + suffix))!;
          expect(step.kind).toBe(stepKind);
          if ('blocks' in step) {
            expect(step.blocks[0].text).toBe(prompt);
            expect(step.linked).toEqual(svTargets(header.trim().slice(2)));
          }
          if (step.kind === 'checkpoint') {
            station = step;
            expect(step.linked).toEqual(svTargets(header.trim().slice(2)));
          }
        }
        if (!child && stepKind !== 'exercise') continue;
        const [eid, kind] = child ? [child, childKind] : quoted(header);
        const e = exercises.get(eid)!;
        seen.push(eid);
        expect([e.kind, e.prompt]).toEqual([kind, prompt]);
        if (child) expect([...(station?.children ?? []), ...(station?.parallel ?? [])]).toContain(eid);
        const field = (label: string) => body.match(new RegExp('^\\*\\*' + label + '\\*\\* · (.*?)(?:<br>)?$', 'm'))?.[1];
        const [, linked, scored] = body.match(/\*\*Linked\*\* · (.*?) · \*\*Scored\*\* · ([^\n]+)/)!;
        expect(e.linked).toEqual(svTargets(linked));
        expect(e.scored).toEqual(svTargets(scored));
        expect(e.feedback.correct).toBe(field('Confirm'));
        const accept = field('Accept')!.split(' / ');
        const feedback = field('Feedback')!;
        if (e.kind === 'matching') {
          expect(e.pairs.map((pair) => pair.left + '–' + pair.right).join(', ')).toBe(accept[0]);
          for (const p of e.pairs) {
            expect(field('Materials')).toContain(p.left + ' ' + p.leftText);
            expect(field('Materials')).toContain(p.right + ' ' + p.rightText);
            expect(feedback).toContain(p.feedback);
          }
        } else {
          expect(e.accepted.slice(0, accept.length)).toEqual(accept);
          if (e.kind === 'multiple_choice')
            expect(e.choices.map(({ id, text }) => id + ' ' + text).join(' · ')).toBe(field('Materials'));
          if (e.kind === 'token_build') expect(e.tokens.map(({ text }) => text).join(' · ')).toBe(field('Materials'));
          if (e.kind === 'transform' || (e.kind === 'text_input' && field('Materials')))
            expect(e.stimulus).toContain(field('Materials'));
          const messages = [e.feedback.other, ...Object.values(e.feedback.specific)].filter(Boolean);
          expect(messages.length).toBeGreaterThan(0);
          expect(messages.every((message) => feedback.includes(message!))).toBe(true);
        }
      }
      expect([...exercises.keys()]).toEqual(seen);
    });
  });
});

it.each([
  [8, 'unit.people-close-to-me', [23, 14, 9, 1], [170, 110, 60], [36, 28]],
  [9, 'unit.then-and-now', [13, 7, 6, 0], [183, 117, 66], [13, 7]],
] as const)('reconciles Swedish Unit %i allocation and exact form roles', (number, unitId, roles, totals, forms) => {
  const own = ledger('vocabulary_occurrences').filter((row) => row.unitId === unitId);
  const introductions = own.filter((row) => row.event === 'introduction');
  expect([introductions.length, introductions.filter((row) => row.role === 'production').length,
    introductions.filter((row) => row.role === 'recognition').length, own.filter((row) => row.event === 'promotion').length]).toEqual(roles);
  const occurrences = courseLessons('sv').filter((u) => lessonNumber(u).unit <= number).flatMap((u) =>
    u.lesson.steps.flatMap((step) => introductionForms(u, step)
      .filter((f) => f.target.startsWith('sv-')).map((f) => ({ ...f, unit: u.unitId, lesson: u.lesson.id }))),
  );
  for (const event of own) {
    for (const form of new Set((event.newlyTaughtForms + ' | ' + event.newProductiveForms).split(' | ').filter(Boolean)))
      expect(occurrences).toContainEqual({
        target: event.wordId, form, role: event.role, sense: event.sense, lesson: event.lessonId, unit: unitId,
      });
  }
  const lastRoles = new Map(occurrences.map((f) => [f.target, f.role]));
  const productive = [...lastRoles.values()].filter((role) => role === 'production').length;
  expect([lastRoles.size, productive, lastRoles.size - productive]).toEqual(totals);
  const taught = new Set<string>();
  const produced = new Set<string>();
  let fresh = 0, firstProduction = 0;
  for (const f of occurrences) {
    const key = f.target + '/' + f.form;
    if (f.unit === unitId && !taught.has(key)) fresh++;
    taught.add(key);
    if (f.role === 'production') {
      if (f.unit === unitId && !produced.has(key)) firstProduction++;
      produced.add(key);
    }
  }
  expect([fresh, firstProduction]).toEqual(forms);
});
