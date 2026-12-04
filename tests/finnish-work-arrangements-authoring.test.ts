import { readFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';
import work from '@/content/course/fi-ext-work.json';
import arrangements from '@/content/course/fi-ext-arrangements.json';
import workCopy from '@/i18n/course/finnish/extension/fi-ext-work.json';
import arrangementsCopy from '@/i18n/course/finnish/extension/fi-ext-arrangements.json';
import report from '@/i18n/course/finnish/extension/report.json';
import { courseLessons, introductionForms, openingUnit } from '@/domain/course';
import { writingSampleStatus } from '@/domain/course/foundations';
import { checkpointSchema, enterStep, evaluate, exerciseAt, normalizeResponse } from '@/domain/course/interaction';
import { unitSchema, validateUnit, type CourseUnit } from '@/domain/course/schema';

const packages = [work, arrangements];
const overlays = [workCopy, arrangementsCopy];
const opening = openingUnit('fi');
const vocabulary = new Map(
  courseLessons('fi').flatMap((unit) => unit.vocabulary).map((word) => [word.wordId, word]),
);

// Reuse actual shipped prerequisites and vocabulary. These authoring checks validate
// the new packages directly so the runtime registry can wait for V15B.3.
const units = packages.flatMap((pkg) => {
  const extensions: Partial<Record<string, CourseUnit['vocabulary'][number]['teachingForms']>> =
    pkg.teachingFormExtensions as typeof extensions;
  const reused = pkg.reuseVocabulary.map((id) => {
    const word = vocabulary.get(id);
    if (!word) throw Error('Unresolved prior Finnish vocabulary: ' + id);
    return { ...word, teachingForms: [...(word.teachingForms ?? []), ...(extensions[id] ?? [])] };
  });
  const definitions = [...pkg.vocabulary, ...reused];
  const lessons = pkg.lessons.map((lesson) => unitSchema.parse({
    ...opening, ...pkg, vocabulary: definitions,
    source: { ...pkg.source, contentRevision: lesson.revision },
    lesson: { ...lesson, normalization: opening.lesson.normalization, participation: opening.lesson.participation },
  }));
  for (const word of lessons[0].vocabulary) vocabulary.set(word.wordId, word);
  return lessons;
});

const ledger = parse(readFileSync('docs/curriculum/vocabulary/finnish_a1_extension_vocabulary_occurrences.csv'), {
  columns: true,
}) as { unitId: string; lessonId: string; forms: string; sense: string; role: string; wordId: string }[];

type Bilingual = { sv: string; fi: string };
type LocalExercise = {
  instruction: Bilingual;
  hint?: Bilingual;
  cue?: { english: string; swedish: string; finnish?: string; instructionEnglish: string };
  cueInstruction?: Bilingual;
  stimulus?: unknown;
  feedback: Partial<Record<string, Bilingual | Record<string, Bilingual>>>;
  checklist?: Record<string, Bilingual>;
};

function bilingual(copy: Bilingual | undefined) {
  expect(copy?.sv.trim()).toBeTruthy();
  expect(copy?.fi.trim()).toBeTruthy();
}

it('validates ten lesson packages, all stable prerequisite IDs and the exact reserved form identities', () => {
  expect(units.map(({ lesson }) => lesson.id)).toEqual([
    'read-a-shift-board', 'ask-who-it-is-for', 'say-who-it-is-from', 'write-a-shift-message', 'settle-a-shift-change',
    'read-an-errand-notice', 'choose-the-object-form', 'send-an-update', 'check-a-handoff', 'complete-an-everyday-arrangement',
  ].map((slug, index) => 'lesson.fi-ext-' + (index < 5 ? 'work' : 'arrangements') + '.' + slug));
  expect(units.reduce((minutes, { lesson }) => minutes + lesson.minutes[0], 0)).toBe(155);
  for (const [i, unit] of units.entries()) {
    validateUnit(unit);
    expect(unit.lesson.prerequisites).toEqual([
      units[i - 1]?.lesson.id ?? 'lesson.fi-ext-visits.settle-a-visit',
    ]);
  }
  const allocations = ledger.filter((row) => row.unitId === work.unitId || row.unitId === arrangements.unitId);
  for (const [role, count] of [['P',19],['R',15],['M',2],['F',10],['N',1]] as const) {
    expect(allocations.filter((row) => row.role === role)).toHaveLength(count);
  }
  expect(allocations.filter((row) => row.role === 'M').map(({ wordId }) => wordId)).toEqual(['vocab.saada','vocab.kesken']);
  const actual = units.flatMap((unit) => unit.lesson.steps.flatMap((step) =>
    introductionForms(unit, step).filter(({ target }) => target.startsWith('vocab.')).map(({ target, form, sense, role }) =>
      [unit.lesson.id,target,form,sense,role].join('|'))));
  expect(actual.sort()).toEqual(allocations.flatMap((row) => row.forms.split(' | ').map((form) =>
    [row.lessonId,row.wordId,form,row.sense,row.role === 'R' ? 'recognition' : 'production'].join('|'))).sort());
  expect(actual.some((row) => row.startsWith(units[4].lesson.id) || row.startsWith(units[9].lesson.id))).toBe(false);
  for (const pkg of packages) {
    const manuscript = readFileSync(pkg.source.manuscript, 'utf8');
    const authoredKeys = Array.from(manuscript.matchAll(/^\*\*Accepted\*\* (.+)$/gm), ([, line]) =>
      Array.from(line.matchAll(/\x60([^\x60]+)\x60/g), ([, answer]) => answer));
    expect(authoredKeys).toEqual(pkg.lessons.flatMap((lesson) => lesson.exercises.map(({ accepted }) => accepted)));
    expect(Array.from(manuscript.matchAll(/^\x60{3}text\n([\s\S]*?)\n\x60{3}$/gm), ([, lines]) => lines)).toEqual(
      pkg.lessons.flatMap((lesson) => lesson.exercises.flatMap(({ stimulus }) => stimulus ? [stimulus] : [])));
  }
});

it('preserves Finnish sources and keyed meanings while supplying all App Language framing and Swedish cues', () => {
  for (const [i, unit] of units.entries()) {
    const { lesson } = unit;
    const overlay = overlays[i < 5 ? 0 : 1];
    const copy = overlay.lessons[lesson.id as keyof typeof overlay.lessons] as (typeof workCopy.lessons)[keyof typeof workCopy.lessons];
    bilingual(copy.title);
    bilingual(copy.objective);
    bilingual(copy.completion);
    const exercises = copy.exercises as Record<string, LocalExercise>;
    expect(Object.keys(exercises)).toEqual(lesson.exercises.map(({ id }) => id));
    for (const ex of lesson.exercises) {
      const row = exercises[ex.id];
      bilingual(row.instruction);
      if (ex.hint) bilingual(row.hint);
      expect(row.stimulus).toBeUndefined();
      for (const [role, field] of Object.entries(ex.feedback)) {
        const value = row.feedback[role];
        if (typeof field === 'string') bilingual(value as Bilingual);
        else expect(Object.keys(value ?? {}).sort()).toEqual(Object.keys(field).sort());
      }
      if (ex.cue) {
        expect(row.cue?.english).toBe(ex.cue.text);
        expect(row.cue?.swedish).toBeTruthy();
        expect(row.cue?.finnish).toBeUndefined();
        bilingual(row.cueInstruction);
        const clocks = (cue: string) => cue.match(/\b\d{1,2}\.\d{1,2}\b/g) ?? [];
        expect(clocks(row.cue!.swedish)).toEqual(clocks(ex.cue.text));
        for (const answer of ex.accepted) {
          const instruction = normalizeResponse(row.cueInstruction!.fi, lesson.normalization);
          const normalized = normalizeResponse(answer, lesson.normalization);
          if (normalized.length > 10) expect(instruction).not.toContain(normalized);
        }
      }
      if (ex.kind === 'text_input' && ex.selfCheck) {
        expect(Object.keys(row.checklist!)).toEqual(ex.selfCheck.map((item) => typeof item === 'string' ? item : item.id));
        Object.values(row.checklist!).forEach(bilingual);
      }
    }
    const blockCopy = copy.blocks as Record<string, Record<string,{ text?: Bilingual; translation?: { sv: string } }>>;
    const senses = copy.senses as Record<string, Record<string,{ sv: string }>>;
    for (const step of lesson.steps) {
      if ('blocks' in step) {
        expect(Object.keys(blockCopy[step.id])).toEqual(step.blocks.map(({ id }) => id));
        for (const block of step.blocks) {
          const translated = blockCopy[step.id][block.id!];
          if (block.kind === 'example') {
            expect(translated.text).toBeUndefined();
            expect(translated.translation?.sv).toBeTruthy();
          } else bilingual(translated.text);
        }
        for (const { target, form, sense } of introductionForms(unit, step)) {
          if (target.startsWith('vocab.'))
            expect(senses[step.id][JSON.stringify([target, form, sense])]?.sv).toBeTruthy();
        }
      }
    }
  }
});

const exit = units[9].lesson;
const shift = units[4].lesson;
const handoff = units[8].lesson;

function turn(lesson: typeof exit, id: string) {
  const exercise = lesson.exercises.find((e) => e.id === id);
  if (!exercise) throw Error('Missing authoring exercise ' + id);
  return exercise;
}
function grade(lesson: typeof exit, id: string, answer: string | null, assisted = false) {
  return evaluate(lesson, turn(lesson, id), 1, id, answer, assisted);
}

it.each([
  ['primary','15','sinulta','Sopii. Annan avaimen sinulle.'],
  ['parallel','16','häneltä','Sopii. Annan avaimen hänelle.'],
] as const)('checks the %s shift route, including approval and independent sender case', (route, time, sourceForm, reply) => {
  const step = shift.steps.at(-1)!;
  if (step.kind !== 'checkpoint') throw Error('Missing shift checkpoint');
  const variant = step.routes![route].id;
  const prefix = 'ex.fi-ext-work.settle-a-shift-change.' + route;
  expect(variant).toBe('fi-work-' + route);
  expect(exerciseAt(shift, step.id, 0, variant)?.stimulus).not.toContain(reply);
  expect(exerciseAt(shift, step.id, 1, variant)?.stimulus).toBeNull();
  expect(exerciseAt(shift, step.id, 2, variant)?.stimulus).toBe(reply);
  expect(grade(shift, prefix+'.choose', 'later').classification).toBe('accepted');
  expect(grade(shift, prefix+'.request', `Voinko vaihtaa vuoroa? Kello ${time}:00 sopii.`).dimensions)
    .toEqual({ Request: 'demonstrated', 'Shift time': 'demonstrated' });
  expect(grade(shift, prefix+'.read-reply', 'wrong-recipient').dimensions).toEqual({ Approval: 'demonstrated', Recipient: 'difficulty' });
  expect(grade(shift, prefix+'.source', sourceForm)).toMatchObject({ classification: 'accepted', dimensions: { 'Source form': 'demonstrated' } });
});

it.each([
  ['primary','3.5.','16','15:45','oven vieressä','kauppaan','kaupassa','asemalta','kirjan'],
  ['parallel','5.6.','14','13:45','pöydän edessä','kirjastoon','kirjastossa','pysäkiltä','viestin'],
] as const)('checks all ten %s exit turns, disclosure boundaries and competing evidence dimensions', (route, date, time, revised, place, destination, visit, from, object) => {
  const variant = route === 'primary' ? 'fi-extension-primary' : 'fi-extension-parallel';
  const prefix = 'ex.fi-ext-arrangements.exit.' + route + '.';
  const steps = exit.steps;
  const routeTurns = [
    ['opener','opener-quantity','opener-status'],
    ['choose','choose-slot','write-intention','write-past'],
    ['ask','ask-place','read-place'],
    ['confirm','confirm-plan','probe-source','probe-object'],
  ];
  expect(steps).toHaveLength(4);
  for (const [i, [key, ...turns]] of routeTurns.entries()) {
    const step = steps[i];
    expect(step).toMatchObject({ id: 'step.fi-ext-arrangements.exit.'+key, station: true, required: true });
    const checkpoint = enterStep(exit, step.id, 0, steps.slice(0,i).map((s) => s.id), [], variant, undefined, 'finnish-extension-sv-v1');
    expect(checkpointSchema.parse(JSON.parse(JSON.stringify(checkpoint)))).toEqual(checkpoint);
    expect(turns.map((_, j) => exerciseAt(exit, step.id, j, checkpoint.variant)!.id)).toEqual(turns.map((id) => prefix+id));
  }
  expect(grade(exit, prefix+'opener-quantity', 'two').classification).toBe('accepted');
  expect(grade(exit, prefix+'opener-status', route === 'primary' ? 'Tehtävä on valmis.' : 'Tehtävä on vielä kesken.').classification).toBe('accepted');
  expect(grade(exit, prefix+'choose-slot', 'later').classification).toBe('accepted');
  expect(grade(exit, prefix+'write-intention', `Varaan ajan ${date} kello ${time}.`).dimensions)
    .toEqual({ intention: 'demonstrated','booking-time': 'demonstrated' });
  expect(grade(exit, prefix+'write-intention', 'Varaan ajan.').dimensions).toEqual({ intention: 'demonstrated' });
  expect(grade(exit, prefix+'write-past', `Eilen menin ${destination}.`).dimensions)
    .toEqual({ 'past-action': 'demonstrated','past-form': 'demonstrated' });
  expect(grade(exit, prefix+'write-past', `Kävin eilen ${visit}.`).dimensions).toEqual({ 'past-action': 'demonstrated' });
  const inquiry = turn(exit, prefix+'ask-place');
  expect(inquiry.stimulus).toBeNull();
  expect(inquiry.cue?.text).not.toContain(revised.replace(':','.'));
  expect(grade(exit, prefix+'ask-place', 'Missä tavataan?').classification).toBe('accepted');
  expect(turn(exit, prefix+'read-place').stimulus).toBe('Odotan '+place+'.');
  expect(turn(exit, prefix+'read-place').stimulus).not.toContain(revised.replace(':','.'));
  const helped = grade(exit, prefix+'ask-place', null);
  const ownRead = grade(exit, prefix+'read-place', 'correct');
  expect(writingSampleStatus({}, helped)).toBe('With support');
  expect(writingSampleStatus({}, ownRead)).toBe('Understood in writing');
  expect(grade(exit, prefix+'confirm-plan', `Kello ${revised} tapaamme ${place}.`).dimensions)
    .toEqual({ 'confirm-place': 'demonstrated','confirm-time': 'demonstrated' });
  expect(grade(exit, prefix+'probe-source', from).dimensions).toEqual({ 'source-form': 'demonstrated' });
  expect(grade(exit, prefix+'probe-object', object).dimensions).toEqual({ 'bounded-object': 'demonstrated' });
  expect(grade(exit, prefix+'probe-object', route === 'primary' ? 'kirjaa' : 'viestiä').classification).toBe('near');
  expect(grade(exit, prefix+'probe-object', object, true).assisted).toBe(true);
});

it('reserves private comparison for writing and an independently answered handoff reply', () => {
  for (const unit of [units[3], units[7]]) {
    const { lesson } = unit;
    const ex = lesson.exercises.find((e) => e.kind === 'text_input' && e.selfCheck)!;
    expect(ex.stimulus).toBeNull();
    expect(ex.prompt).not.toContain(ex.accepted[0]);
    const draft = evaluate(lesson, ex, 1, ex.id, 'Oma viestini.', false);
    expect(draft).toMatchObject({ classification: 'unresolved', observations: [], model: ex.accepted[0] });
    expect(draft.capability).toBeUndefined();
  }
  const step = handoff.steps.at(-1)!;
  expect(exerciseAt(handoff, step.id, 0)?.stimulus).toBeNull();
  expect(exerciseAt(handoff, step.id, 1)?.stimulus).toBe('Odotan sisällä oven vieressä. Kello 10 sopii edelleen.');
  expect(exerciseAt(handoff, step.id, 2)?.capability).toBe('confirm-handoff');
});

it('resolves all eleven multilingual report samples to both routes and real revisit lesson IDs', () => {
  expect(report.samples.map(({ id }) => id)).toEqual([
    'slot','intention','booking-time','past-action','past-form','missing-place','reply-place',
    'confirm-place','confirm-time','source-form','bounded-object',
  ]);
  bilingual(report.heading);
  bilingual(report.scope);
  const authorised = new Set([...courseLessons('fi').map(({ lesson }) => lesson.id),
    ...units.map(({ lesson }) => lesson.id), 'lesson.fi-ext-past.say-what-happened',
    'lesson.fi-ext-visits.find-place-by-landmark', 'lesson.fi-ext-visits.offer-another-plan']);
  for (const sample of report.samples) {
    bilingual(sample.task);
    expect(authorised).toContain(sample.revisitLessonId);
    for (const route of ['primary','parallel']) {
      const ex = turn(exit, 'ex.fi-ext-arrangements.exit.' + route + '.' + sample.turn);
      expect(ex.capability).toBe(sample.turn);
      if (sample.dimension) {
        const outcome = evaluate(exit, ex, 1, ex.id, ex.accepted[0], false);
        expect(writingSampleStatus({ dimension: sample.dimension }, outcome)).toBe('Communicated independently in writing');
      }
    }
  }
});
