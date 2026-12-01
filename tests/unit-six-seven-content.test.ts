import { readFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';
import { courseLessons, courseUnits, introductionForms, lessonNumber, reviewBank, unitLessons } from '@/domain/course';
import { evaluate } from '@/domain/course/interaction';
import { validateUnit } from '@/domain/course/schema';

describe('Finnish Unit 6', () => {
  const lessons = unitLessons('fi', 'unit.daily-life');
  it('validates every lesson and the separate review inventory', () => {
    lessons.forEach(validateUnit);
    const lesson = lessons[0].lesson;
    const cued = lesson.exercises.find((e) => e.kind === 'text_input' && e.demand === 'cued_recall')!;
    expect(evaluate(lesson, cued, 1, cued.id, cued.accepted[0], false).modality).toBe('cued_retrieval');
    expect(lessons.map((u) => u.lesson.steps.length)).toEqual([20, 21, 20, 19, 20, 17]);
    expect(courseUnits('fi').find((u) => u.unitId === 'unit.daily-life')?.reviewBank).toHaveLength(8);
  });
  it('keeps the guided routine on three lines without lexical credit', () => {
    const lesson = lessons.at(-1)!.lesson;
    const routine = lesson.exercises.find((e) => e.id.endsWith('final-three-sentence-routine'))!;
    for (const answer of routine.accepted) {
      const result = evaluate(lesson, routine, 1, routine.id, answer.replace(/\n/g, '\r\n'), false);
      expect(result).toMatchObject({ classification: 'accepted', modality: 'guided_construction', observations: [] });
      expect(evaluate(lesson, routine, 1, routine.id, answer.replace(/\n/g, ' '), false).classification).not.toBe('accepted');
    }
  });
});

describe('Finnish Unit 7', () => {
  const units = unitLessons('fi', 'unit.people-and-descriptions');
  it('validates the four transformations and preserves the Unit 2 friend identity', () => {
    units.forEach(validateUnit);
    const transforms = units.flatMap(({ lesson }) =>
      lesson.exercises.filter((e) => e.kind === 'transform').map((e) => ({ lesson, e })),
    );
    expect(transforms).toHaveLength(4);
    for (const { lesson, e } of transforms) {
      const correct = evaluate(lesson, e, 1, e.id, e.accepted[0], false);
      expect(correct).toMatchObject({ classification: 'accepted', modality: 'transformation' });
      const stem = e.accepted[0].includes('siskoa') ? 'sisko' : 'veli';
      expect(evaluate(lesson, e, 1, e.id, 'Minulla ei ole ' + stem + '.', false).classification).not.toBe('accepted');
    }
    const before = unitLessons('fi', 'unit.people-and-things')[0].vocabulary.find((w) => w.wordId === 'vocab.ystava');
    expect(before?.role).toBe('recognition');
    expect(units[1].lesson.steps.find((s) => s.id.endsWith('.relationships'))).toMatchObject({
      promotions: ['vocab.ystava'],
    });
  });
});

describe('Swedish Unit 6', () => {
  const units = unitLessons('sv', 'unit.leisure-plans');
  const lesson = units.at(-1)!.lesson;
  const assess = (suffix: string, answer: string, support: string[] = []) => {
    const exercise = lesson.exercises.find((e) => e.id.endsWith('.' + suffix))!;
    return evaluate(lesson, exercise, 1, exercise.id, answer, false, false, support);
  };
  it('validates all activities and the authored two-ending probe', () => {
    units.forEach(validateUnit);
    expect(assess('describe-a-new-film-night', 'Två rolig filmer').dimensions).toEqual({
      'Adjective ending': 'difficulty',
      'Plural noun': 'demonstrated',
    });
    expect(assess('describe-a-new-film-night', 'Två roliga film').dimensions).toEqual({
      'Adjective ending': 'demonstrated',
      'Plural noun': 'difficulty',
    });
  });
  it('requires an explicit hour for Friday games and distinguishes morning from evening', () => {
    expect(assess('courtyard-suggest-an-evening', 'En film på lördag?')).toMatchObject({
      classification: 'accepted',
      dimensions: { Hour: 'unverified', 'Feasible suggestion': 'demonstrated' },
    });
    for (const answer of ['Vill du spela kl. 19 på fredag?', 'Spel på fredag 19:00']) {
      expect(assess('games-suggest-an-evening', answer)).toMatchObject({
        classification: 'accepted',
        dimensions: { Hour: 'demonstrated' },
      });
    }
    expect(assess('games-suggest-an-evening', 'Spel på fredag 18:00').feedback).toBe('Ina cannot join yet.');
    expect(assess('courtyard-suggest-an-evening', 'En film på fredag kl. 19').feedback).toBe('Right interest, unavailable day.');
    for (const answer of ['Spel på fredag', 'Spel på fredag klockan 07.00']) {
      expect(assess('games-suggest-an-evening', answer)).toMatchObject({
        classification: 'conflict',
        dimensions: { Activity: 'demonstrated', Day: 'demonstrated', 'Feasible suggestion': 'difficulty' },
      });
    }
  });
  it('requires an authored numeric clock separator and rejects conflicting hours', () => {
    for (const raw of ['Spel på fredag 19! 00', 'Spel på fredag 19 00', 'Spel på fredag 19.00 eller 20.00'])
      expect(assess('games-suggest-an-evening', raw)).toMatchObject({
        classification: 'conflict',
        dimensions: { Day: 'demonstrated', Hour: 'unverified', 'Feasible suggestion': 'difficulty' },
      });
    expect(assess('games-suggest-an-evening', 'Spel på fredag 19.00 eller på lördag 20.00').dimensions)
      .toMatchObject({ Day: 'difficulty', 'Feasible suggestion': 'difficulty' });
    for (const raw of ['Spel på fredag 19.00', 'Spel 19:00 på fredag', 'Vill du spela kl. 19 på fredag?'])
      expect(assess('games-suggest-an-evening', raw)).toMatchObject({
        scorer: 2, classification: 'accepted', dimensions: { Hour: 'demonstrated' },
      });
  });
  it('scopes earlier support and assesses the independent plan construction as its own turn', () => {
    const result = assess('games-suggest-an-evening', 'Spel på fredag kl. 19', ['Hour']);
    expect(result.assisted).toBe(false);
    expect(result.assistedDimensions).toEqual(['Hour']);
    expect(assess('games-agree', 'c').capability?.result).toBe('demonstrated');
    const probe = assess('games-state-your-other-intention', 'Jag ska simmar på fredag');
    expect(probe.dimensions).toMatchObject({ Speaker: 'demonstrated', 'Plan marker': 'demonstrated', 'Base action': 'difficulty' });
    expect(probe.capability?.result).not.toBe('demonstrated');
  });
});

describe('Swedish Unit 7', () => {
  const units = unitLessons('sv', 'unit.finished-events');
  const assess = (suffix: string, raw: string) => {
    const lesson = units.find((u) => u.lesson.exercises.some((e) => e.id.endsWith('.' + suffix)))!.lesson;
    const e = lesson.exercises.find((e) => e.id.endsWith('.' + suffix))!;
    return evaluate(lesson, e, 1, e.id, raw, false);
  };
  it('validates all records and distinguishes ticket recognition from evidence of an event', () => {
    units.forEach(validateUnit);
    expect(assess('read-the-cinema-evidence', 'a').dimensions).toEqual({
      'Ticket identity': 'demonstrated', 'Source of finished event': 'difficulty',
    });
    expect(assess('read-the-cinema-evidence', 'c').dimensions).toEqual({
      'Ticket identity': 'difficulty', 'Source of finished event': 'demonstrated',
    });
  });
  it('keeps actor, tense, and date apart in chat replies', () => {
    expect(assess('screening-answer-the-friend', 'Träffade Lo igår').dimensions).toMatchObject({
      'Explicit actor': 'unverified', Actor: 'demonstrated', 'Usable update': 'demonstrated',
    });
    expect(assess('free-evening-answer-the-friend', 'Jag såg en film').dimensions).toMatchObject({
      Event: 'demonstrated', Actor: 'difficulty', 'Past form · såg': 'demonstrated',
    });
    expect(assess('screening-answer-the-friend', 'Jag såg en film').dimensions).toMatchObject({
      Event: 'difficulty', 'Past form · såg': 'demonstrated', 'Usable update': 'difficulty',
    });
    expect(assess('screening-answer-the-friend', 'Jag träffade Lo i förrgår').dimensions).toMatchObject({
      Event: 'demonstrated', Time: 'difficulty',
    });
    expect(assess('screening-answer-the-friend', 'J ag träffade Lo').classification).not.toBe('accepted');
  });
  it('assesses a usable event, a denial, and date-first word order independently', () => {
    expect(assess('screening-deny-the-plan', 'Jag såg den inte').classification).toBe('accepted');
    expect(assess('free-evening-deny-the-meeting', 'Hon träffade inte').dimensions).toMatchObject({
      Denial: 'demonstrated', 'Named object': 'unverified',
    });
    expect(assess('screening-date-the-recap', 'I förrgår jag såg en film').dimensions).toMatchObject({
      Event: 'demonstrated', 'Date-first order': 'difficulty', Time: 'demonstrated',
    });
  });
});

const fixtures = [
  ['fi', 'unit.daily-life', [6, 117, 92, 92, 106, 8], 3],
  ['fi', 'unit.people-and-descriptions', [6, 121, 96, 96, 106, 9], 2],
  ['sv', 'unit.leisure-plans', [5, 59, 52, 47, 53, 0], 1],
  ['sv', 'unit.finished-events', [5, 57, 48, 43, 45, 0], 1],
] as const;

const quoted = (copy: string) => [...copy.matchAll(/\x60([^\x60]+)\x60/g)].map((m) => m[1]);
const targetIds = (copy: string) => quoted(copy).filter((id) => /^(vocab|grammar|phrase)\./.test(id));
const swedishTargets = new Map(
  (parse(readFileSync('docs/curriculum/swedish/vocabulary/a1_foundations_lexical_targets.csv', 'utf8'),
    { columns: true },
  ) as { lemma: string; wordId: string }[]).map((row) => [row.lemma, row.wordId]),
);
for (const [label, target] of Object.entries({
  'like': 'phrase.share-an-interest',
  'plan-frame': 'phrase.state-a-shared-plan',
  'invite': 'phrase.invite-someone-along',
  'like-action': 'grammar.like-an-activity',
  'agree': 'grammar.adjective-before-a-familiar-noun',
  'frequency': 'grammar.describe-activity-frequency',
  'future': 'grammar.ska-plus-infinitive',
  'leisure-check': 'capability.agree-on-an-activity-and-time',
  'whole-hour': 'phrase.give-a-whole-hour',
  'time-first': 'grammar.time-first-main-clause',
  'ask-start': 'phrase.ask-when-someone-starts',
  'counter-order': 'phrase.place-a-counter-order',
  'modal-want': 'grammar.vill-plus-infinitive',
  'repeat': 'phrase.request-a-repeat',
  'negation': 'grammar.subject-first-negation',
  'past-question': 'phrase.ask-what-someone-did',
  'before-now': 'phrase.contrast-an-earlier-and-current-situation',
  'finished': 'grammar.report-a-completed-event',
  'past-be': 'grammar.locate-a-person-in-the-past',
  'past-negative': 'grammar.negate-a-finished-event',
  'update-check': 'capability.report-a-finished-event-and-routine',
  'where': 'phrase.ask-where-someone-lives',
  'known': 'grammar.known-singular-reference',
  'routine': 'grammar.subject-first-routine',
})) swedishTargets.set(label, target);

function authoredSwedishTargets(copy: string) {
  return copy.trim().split(/\s+/).filter((label) => label && label !== '—').map((label) => {
    const target = swedishTargets.get(label);
    if (!target) throw Error('Unknown authored target ' + label);
    return target;
  });
}

function sourceSections(source: string, format: RegExp) {
  const headers = [...source.matchAll(format)];
  return headers.map((header, i) => ({
    header,
    body: source.slice(header.index! + header[0].length, headers[i + 1]?.index),
  }));
}

describe.each(fixtures)('%s %s manuscript parity', (language, unitId, inventory, optional) => {
  const units = unitLessons(language, unitId);
  const manuscript = readFileSync(units[0].source.manuscript, 'utf8');
  const exercises = [
    ...units.flatMap(({ lesson }) => lesson.exercises),
    ...reviewBank(language, unitId),
  ];
  const packageNumber = lessonNumber(units[0]).unit;
  it('recomputes the unit inventory from the steps and the standard route', () => {
    const lessons = units.map(({ lesson }) => lesson);
    const normal = lessons.flatMap((lesson) => {
      const ids = lesson.steps.flatMap((step) =>
        step.kind === 'exercise'
          ? [step.exerciseId]
          : step.kind === 'checkpoint'
            ? step.children
            : [],
      );
      return ids.map((id) => lesson.exercises.find((exercise) => exercise.id === id)!);
    });
    const steps = lessons.flatMap((lesson) => lesson.steps);
    expect([
      lessons.length,
      steps.length,
      exercises.length - reviewBank(language, unitId).length,
      normal.length,
      normal.reduce((count, ex) => count + (ex.kind === 'matching' ? ex.pairs.length : 1), 0),
      reviewBank(language, unitId).length,
    ]).toEqual(inventory);
    expect(steps.filter((step) => !step.required)).toHaveLength(optional);
    for (const unit of units) validateUnit(unit);
    expect(units.every((unit) => unit.source.editorialStatus === 'needs_review')).toBe(true);
  });

  if (language === 'fi') {
    const records = [...manuscript.matchAll(
      /^\*\*([A-GR]\d\d) — \x60([^\x60]+)\x60\*\* · \x60(\w+)\x60 · [^\n]+\n([\s\S]*?)(?=\n\s*\n)/gm,
    )];
    it('matches ordered teaching text, unit checkpoints and formal encounters', () => {
      const sourceLessons = manuscript.split(new RegExp('^## Lesson ' + packageNumber + '\\.\\d — ', 'm')).slice(1);
      const tags = new Map(records.map((m) => [m[1], m[2]]));
      expect(sourceLessons).toHaveLength(units.length);
      units.forEach((u, i) => {
        const rows = [...sourceLessons[i].matchAll(
          /^\| \d+ \| \x60([^\x60]+)\x60 \| \x60(\w+)\x60 \| (.*?) \| (.*?) \| (?:(.*?) \| )?(Yes|No) \|/gm,
        )];
        expect(u.lesson.steps.map((s) => s.id)).toEqual(
          rows.map((row) => u.lesson.id.replace('lesson.', 'step.') + '.' + row[1]),
        );
        rows.forEach(([, , kind, copy, encounters, promotions, required], j) => {
          const step = u.lesson.steps[j];
          expect([step.kind, step.required]).toEqual([kind, required === 'Yes']);
          if ('blocks' in step) {
            expect(step.blocks[0].text).toBe(copy);
            for (const target of targetIds(encounters + promotions)) expect(step.encounters).toContain(target);
            expect(step.promotions ?? []).toEqual(targetIds(promotions ?? ''));
          } else if (step.kind === 'checkpoint') {
            expect(step.instruction).toBe(copy);
            const found = [...copy.matchAll(/([A-G]\d\d)(?:[–-]([A-G]\d\d))?/g)].flatMap(([, a, b]) =>
              b ? Array.from({ length: Number(b.slice(1)) - Number(a.slice(1)) + 1 }, (_, n) =>
                a[0] + String(Number(a.slice(1)) + n).padStart(2, '0'),
              ) : [a],
            );
            expect(step.children).toEqual([...new Set(found)].map((tag) => tags.get(tag)));
          } else expect(step.exerciseId).toBe(tags.get(copy));
        });
        expect(sourceLessons[i]).toContain('“' + u.lesson.completion.body + '”');
      });
    });
    it('matches every exact exercise key, prompt, score and diagnostic', () => {
      expect(exercises.map((e) => e.id)).toEqual(records.map((r) => r[2]));
      records.forEach(([, , , kind, body], i) => {
        const e = exercises[i];
        const parts = sourceSections(body, /\*\*([^\n*]+?):\*\* /g);
        const fields = new Map(parts.map(({ header, body }) => [header[1], body.trim()]));
        const field = (...names: string[]) => names.map((name) => fields.get(name)).find(Boolean)!;
        expect([e.kind, e.prompt, e.stimulus, e.feedback.correct, e.feedback.notSure]).toEqual([
          kind, field('Prompt'), field('Stimulus'), field('Correct feedback', 'Correct'), field('Not sure feedback', 'Not sure'),
        ]);
        expect(e.linked).toEqual(targetIds(field('Linked')));
        expect(e.scored).toEqual(targetIds(field('Scored')));
        const near = [...field('Near feedback', 'Near').matchAll(/\x60([^\x60]+)\x60 (?:→|:) (.*?)(?=(?:; | )\x60|$)/gs)];
        expect(e.feedback.near ?? {}).toEqual(Object.fromEntries(near.map((m) => [m[1], m[2].trim()])));
        for (const [key, value] of fields) {
          const wrong = key.match(/^Wrong(?: option)? \x60?([a-z])\x60?$/);
          if (wrong) expect(e.feedback.specific[wrong[1]]).toBe(value);
        }
        const wrong = field('Wrong feedback', 'Incorrect feedback', 'Wrong');
        if (wrong && !wrong.startsWith('\x60')) expect(e.feedback.other).toBe(wrong);
        if (e.kind === 'multiple_choice') {
          const options = parts.find(({ header }) => header[1].startsWith('Options'))!.body;
          for (const { id, text } of e.choices) expect(options).toContain('\x60' + id + '\x60 ' + text);
          const key = field('Correct option', 'correct', 'Accepted', 'Correct') ||
            options.match(/Accepted \x60[a-z]\x60/)![0];
          expect(e.accepted).toEqual(quoted(key).slice(0, 1));
        } else if (e.kind === 'matching') {
          const definitions = parts.find(({ header }) => /^(Matching pairs|Pairs)/.test(header[1]))!.body.replace(/\*\*/g, '');
          for (const pair of e.pairs) expect(definitions).toContain(pair.leftText + ' ↔ ' + pair.rightText);
        } else {
          const key = parts.find(({ header }) => /^(?:Accepted|N1 accepted)/i.test(header[1]))!.body;
          expect(e.accepted).toEqual(quoted(key).filter((value) => !/^(scoredTargetIds|knowledgeScoring)/.test(value)));
          if (e.kind === 'token_build') {
            const materials = parts.find(({ header }) => /tiles|tokens/i.test(header[1]))!.body;
            expect(e.tokens.map((tile) => tile.text)).toEqual(quoted(materials));
          }
        }
        expect(e.reviewCandidate).toBe(/^(true|yes)/i.test(field('Review eligible')));
      });
    });
    return;
  }

  it('matches each Swedish step, exercise, keyed material and source feedback', () => {
    const lessonSections = manuscript.split(new RegExp('^## ' + packageNumber + '\\.\\d · ', 'm')).slice(1);
    expect(lessonSections).toHaveLength(units.length);
    units.forEach(({ lesson }, i) => {
      const entries = sourceSections(lessonSections[i],
        /^\*\*([\w-]+)\*\* · \x60(\w+)\x60([^\n]*)\n\n|^\x60(ex\.[\w.-]+)\x60 · \x60(\w+)\x60\n\n/gm);
      const exerciseIds = new Map(lesson.exercises.map((e) => [e.id, e]));
      expect(lesson.steps.map((step) => step.id)).toEqual(
        entries.filter(({ header }) => header[1]).map(({ header }) => unitId.replace('unit.', 'step.') + '.' + header[1]),
      );
      const stepIds = new Map(lesson.steps.map((s) => [s.id.split('.').at(-1), s]));
      const recorded: string[] = [];
      for (const { header, body } of entries) {
        const [, suffix, stepKind, rest, checkpointChild, childKind] = header;
        const prompt = body.split('\n\n')[0].trim();
        const step = stepIds.get(suffix);
        if (step) expect(step.kind).toBe(stepKind);
        if (step && 'linked' in step)
          expect(step.linked).toEqual(authoredSwedishTargets(rest.replace(/^ · /, '')));
        if (step && 'blocks' in step) expect(step.blocks[0].text).toBe(prompt);
        if (step?.kind === 'checkpoint') expect(step.instruction).toBe(prompt);
        if (!checkpointChild && stepKind !== 'exercise') continue;
        const [id, exerciseKind] = checkpointChild
          ? [checkpointChild, childKind]
          : quoted(rest);
        recorded.push(id);
        const e = exerciseIds.get(id)!;
        expect([e.prompt, e.kind]).toEqual([prompt, exerciseKind]);
        const field = (n: string) => body.match(new RegExp('^\\*\\*' + n + '\\*\\* · (.*?)(?:<br>)?$', 'm'))?.[1];
        expect(e.feedback.correct).toBe(field('Confirm'));
        const accepted = field('Accept')!.split(' / ');
        if (e.kind === 'matching') {
          expect(e.pairs.map((p) => p.left + '–' + p.right).join(', ')).toBe(accepted[0]);
          for (const pair of e.pairs) {
            expect(field('Materials')).toContain(pair.left + ' ' + pair.leftText);
            expect(field('Materials')).toContain(pair.right + ' ' + pair.rightText);
          }
        } else {
          expect(e.accepted.slice(0, accepted.length)).toEqual(accepted);
          if (e.kind === 'multiple_choice')
            expect(e.choices.map((c) => c.id + ' ' + c.text).join(' · ')).toBe(field('Materials'));
          if (e.kind === 'token_build') expect(e.tokens.map((t) => t.text).join(' · ')).toBe(field('Materials'));
          if (e.kind === 'transform') expect(e.stimulus).toBe(field('Materials'));
        }
        const feedback = field('Feedback')!;
        const tags = body.match(/^\*\*Linked\*\* · (.*?) · \*\*Scored\*\* · ([^\n]+)/m)!;
        expect({ id, linked: e.linked, scored: e.scored }).toEqual({
          id, linked: authoredSwedishTargets(tags[1]), scored: authoredSwedishTargets(tags[2]),
        });

        const diagnoses = [...feedback.matchAll(/(?:^|(?<=[.!?]) )([^.!?→]+?) → /g)];
        if (!diagnoses.length || e.kind === 'token_build') {
          expect(e.feedback.other).toBe(feedback);
        } else if (e.kind === 'matching') {
          const shortened: Record<string, string> = {
            'nu bor jag här': 'nu bor',
            'förr bodde jag här': 'förr bodde',
            'jag jobbade här tidigare': 'jobbade tidigare',
          };
          const expected = new Map(diagnoses.map((entry, i) => [
            entry[1].toLowerCase(),
            feedback.slice(entry.index! + entry[0].length, diagnoses[i + 1]?.index).trim(),
          ]));
          expect(e.pairs).toHaveLength(expected.size);
          for (const pair of e.pairs) {
            const label = pair.leftText.toLowerCase();
            const key = shortened[label] ?? (expected.has(label) ? label : pair.form!);
            expect({ id, key, feedback: pair.feedback }).toEqual({ id, key, feedback: expected.get(key) });
          }
        } else {
          const actual = { ...e.feedback.near, ...e.feedback.otherValidForm, ...e.feedback.specific };
          diagnoses.forEach((entry, i) => {
            const expected = feedback.slice(entry.index! + entry[0].length, diagnoses[i + 1]?.index).trim();
            const keys = entry[1].split(e.kind === 'multiple_choice' ? ' or ' : ' / ');
            for (const key of keys)
              expect({ id, key, feedback: actual[key] }).toEqual({ id, key, feedback: expected });
          });
        }
      }
      expect([...exerciseIds.keys()]).toEqual(recorded);
      const checkpoint = lesson.steps.find((step) => step.kind === 'checkpoint');
      if (checkpoint?.parallel) {
        expect([...checkpoint.children, ...checkpoint.parallel]).toEqual(
          entries.flatMap(({ header }) => header[4] ? [header[4]] : []),
        );
      }
    });
  });
});

it.each([
  ['unit.leisure-plans', 6, [20, 12, 8, 2], [132, 88, 44]],
  ['unit.finished-events', 7, [15, 7, 8, 0], [147, 95, 52]],
] as const)('reconciles the Swedish occurrence ledger for %s', (unitId, number, fresh, cumulative) => {
  type Allocation = Record<string, string>;
  const allocations = parse(
    readFileSync('docs/curriculum/swedish/vocabulary/a1_foundations_vocabulary_occurrences.csv', 'utf8'),
    { columns: true },
  ) as Allocation[];
  const own = allocations.filter((r) => r.unitId === unitId);
  const introductions = own.filter((r) => r.event === 'introduction');
  const promotions = own.filter((r) => r.event === 'promotion');
  expect([introductions.length, introductions.filter((r) => r.role === 'production').length,
    introductions.filter((r) => r.role === 'recognition').length, promotions.length]).toEqual(fresh);
  const through = courseLessons('sv').filter((u) => lessonNumber(u).unit <= number);
  const occurrences = through.flatMap((u) =>
    u.lesson.steps.flatMap((step) =>
      introductionForms(u, step).filter((f) => f.target.startsWith('sv-')).map((f) => ({ ...f, lesson: u.lesson.id })),
    ),
  );
  const roles = new Map(occurrences.map((f) => [f.target, f.role]));
  expect([roles.size, [...roles.values()].filter((r) => r === 'production').length,
    [...roles.values()].filter((r) => r === 'recognition').length]).toEqual(cumulative);
  for (const allocation of own) {
    for (const form of (allocation.newlyTaughtForms || allocation.newProductiveForms).split(' | ').filter(Boolean))
      expect(occurrences).toContainEqual({
        target: allocation.wordId, form, role: allocation.role, sense: allocation.sense, lesson: allocation.lessonId,
      });
  }
});
