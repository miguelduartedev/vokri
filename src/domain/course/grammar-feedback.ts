import { z } from 'zod';
import { courseLessons, introductionForms } from './index';
import { extensionLinks } from '../../content/grammar/fi-exercises';
import { educationalBlockSchema, grammarEnrichment, shop, shopRule } from './grammar-enrichment';
import { normalizeResponse, type Exercise, type Outcome, type Lesson } from './interaction';
import type { LearningLanguage } from '../languages';

const text = z.string().trim().min(1);
const copy = z.strictObject({ en: text, fi: text, sv: text });
const comparisonSegment = z.strictObject({ text: z.string().min(1), emphasized: z.boolean().optional() });
const base = {
  language: z.enum(['fi', 'sv']),
  exerciseId: text,
  conceptId: text,
  title: copy,
  model: text,
  explanation: copy,
};
export const grammarFeedbackSchema = z.discriminatedUnion('kind', [
  z.strictObject({ ...base, kind: z.literal('correction'), mistakeKey: text,
    blocks: z.array(educationalBlockSchema).min(1),
    comparison: z.strictObject({ submitted: z.array(comparisonSegment).min(1), model: z.array(comparisonSegment).min(1) }).optional() }),
  z.strictObject({ ...base, kind: z.literal('reinforcement'),
    blocks: z.array(educationalBlockSchema).min(1) }),
  z.strictObject({ ...base, kind: z.literal('worked'),
    steps: z.array(z.strictObject({ title: copy, blocks: z.array(educationalBlockSchema).min(1) })).min(1) }),
]);
export type GrammarFeedbackContent = z.infer<typeof grammarFeedbackSchema>;
type Receipt = { raw: string | null; outcome: Outcome };
const tr = (en: string, fi: string, sv: string) => ({ en, fi, sv });

const fixtures: unknown[] = [
  {
    kind: 'correction', language: 'fi', exerciseId: 'ex.food-and-quantities.a-little-a-lot-two.two-apples-choice',
    conceptId: 'grammar.numeral-singular-partitive', mistakeKey: 'c', model: 'kaksi omenaa',
    comparison: {
      submitted: [{ text: 'kaksi omena' }, { text: 't', emphasized: true }],
      model: [{ text: 'kaksi omena' }, { text: 'a', emphasized: true }],
    },
    title: tr('Partitive after numbers', 'Partitiivi lukusanojen jälkeen', 'Partitiv efter räkneord'),
    explanation: tr('In this basic counting pattern, numbers greater than one take a singular partitive noun. Use omenaa, not the ordinary plural omenat. Different nouns form the partitive in different ways.', 'Tässä laskemisen perusrakenteessa lukua yksi suurempien lukusanojen jälkeen substantiivi on yksikön partitiivissa. Käytä muotoa omenaa, älä tavallista monikkomuotoa omenat. Eri substantiivit muodostavat partitiivin eri tavoin.', 'I det här grundläggande räknesättet följs tal större än ett av substantiv i singular partitiv. Använd omenaa, inte den vanliga pluralformen omenat. Olika substantiv bildar partitiv på olika sätt.'),
    blocks: [{ kind: 'form_comparison', forms: [
      { label: tr('One', 'Yksi', 'Ett'), form: 'yksi omena', segments: [{ text: 'yksi omena' }], translation: tr('one apple', 'yksi omena', 'ett äpple') },
      { label: tr('Two', 'Kaksi', 'Två'), form: 'kaksi omenaa', segments: [{ text: 'kaksi omena' }, { text: 'a', emphasis: 'ending' }], translation: tr('two apples', 'kaksi omenaa', 'två äpplen') },
      { label: tr('Three', 'Kolme', 'Tre'), form: 'kolme omenaa', segments: [{ text: 'kolme omena' }, { text: 'a', emphasis: 'ending' }], translation: tr('three apples', 'kolme omenaa', 'tre äpplen') },
    ] }],
  },
  {
    kind: 'correction', language: 'sv', exerciseId: 'ex.daily-timetable.file-her-start',
    conceptId: 'grammar.time-first-main-clause', mistakeKey: 'Klockan sju hon börjar', model: 'Klockan sju börjar hon',
    title: tr('Verb-second word order', 'V2-sanajärjestys', 'V2-ordföljd'),
    explanation: tr('The complete time expression takes the first position. In this main-clause statement the finite verb börjar must follow it, before hon.', 'Koko ajanilmaus on ensimmäisellä paikalla. Tässä päälauseen väitelauseessa finiittiverbi börjar tulee sen jälkeen ennen sanaa hon.', 'Hela tidsuttrycket står först. I den här huvudsatsen ska det finita verbet börjar komma därefter, före hon.'),
    blocks: [{ kind: 'sentence_comparison', sentences: [
      { text: 'Klockan sju hon börjar', constituents: [
        { role: 'time', text: 'Klockan sju' }, { role: 'subject', text: 'hon' }, { role: 'finite_verb', text: 'börjar', emphasized: true },
      ], translation: tr('Intended meaning: she starts at seven.', 'Tarkoitettu merkitys: hän aloittaa kello seitsemän.', 'Avsedd betydelse: hon börjar klockan sju.') },
      { text: 'Klockan sju börjar hon', constituents: [
        { role: 'time', text: 'Klockan sju' }, { role: 'finite_verb', text: 'börjar', emphasized: true }, { role: 'subject', text: 'hon' },
      ], translation: tr('At seven, she starts.', 'Kello seitsemän hän aloittaa.', 'Klockan sju börjar hon.') },
    ] }],
  },
  {
    kind: 'reinforcement', language: 'sv', exerciseId: 'ex.leisure-plans.describe-the-ett-word',
    conceptId: 'grammar.adjective-before-a-familiar-noun', model: 'roligt',
    title: tr('Adjective agreement', 'Adjektiivin kongruenssi', 'Adjektivkongruens'),
    explanation: tr('Spel is an ett-word. Many adjectives add -t with an indefinite ett-word. Compare rolig with roligt.', 'Spel on ett-sana. Monet adjektiivit saavat päätteen -t epämääräisen ett-sanan yhteydessä. Vertaa muotoja rolig ja roligt.', 'Spel är ett ett-ord. Många adjektiv får ändelsen -t tillsammans med ett obestämt ett-ord. Jämför rolig med roligt.'),
    blocks: [{ kind: 'form_comparison', forms: [
      { label: tr('En-word', 'En-sana', 'En-ord'), form: 'en rolig film', segments: [{ text: 'en', emphasis: 'cue' }, { text: ' rolig film' }], translation: tr('a fun film', 'hauska elokuva', 'en rolig film') },
      { label: tr('Ett-word', 'Ett-sana', 'Ett-ord'), form: 'ett roligt spel', segments: [{ text: 'ett', emphasis: 'cue' }, { text: ' rolig' }, { text: 't', emphasis: 'ending' }, { text: ' spel' }], translation: tr('a fun game', 'hauska peli', 'ett roligt spel') },
    ] }],
  },
  {
    kind: 'worked', language: 'fi', exerciseId: 'ex.where-are-you.location-review.final-in-shop',
    conceptId: 'grammar.inessive-ssa-ssa', model: 'Olen kaupassa.',
    title: tr('Inessive case', 'Inessiivi', 'Inessiv'),
    explanation: tr('Build the sentence with the verb for being and the taught location form of kauppa.', 'Muodosta lause olemista ilmaisevalla verbillä ja sanan kauppa opitulla paikallissijamuodolla.', 'Bygg meningen med verbet för att vara och den inlärda platsformen av kauppa.'),
    steps: [
      { title: tr('Express “I am”', 'Ilmaise ”minä olen”', 'Uttryck ”jag är”'), blocks: [
        { kind: 'word_transformation', original: 'olla', result: 'olen', segments: [{ text: 'ole' }, { text: 'n', emphasis: 'ending' }], originalMeaning: tr('to be', 'olla', 'att vara'), resultMeaning: tr('I am', 'minä olen', 'jag är') },
        { kind: 'text', text: tr('The verb form olen identifies the speaker, so minä can be omitted.', 'Verbimuoto olen ilmaisee puhujan, joten sanan minä voi jättää pois.', 'Verbformen olen identifierar talaren, så minä kan utelämnas.') },
      ] },
      { title: tr('Choose the location form', 'Valitse paikallissijamuoto', 'Välj platsformen'), blocks: [
        shop, shopRule,
      ] },
      { title: tr('Put the forms together', 'Yhdistä muodot', 'Sätt ihop formerna'), blocks: [
        { kind: 'example', text: 'Olen kaupassa.', translation: tr('I am in the shop.', 'Olen kaupassa.', 'Jag är i butiken.') },
      ] },
    ],
  },
  {
    kind: 'worked', language: 'fi', exerciseId: 'ex.people-and-descriptions.people-close-to-you.negative-sister',
    conceptId: 'grammar.people.possession-negative', model: 'Minulla ei ole siskoa.',
    title: tr('Negative possession', 'Kielteinen omistuslause', 'Nekad ägandekonstruktion'),
    explanation: tr('Keep the possessor and change the construction to the taught negative form.', 'Säilytä omistaja ja muuta rakenne opittuun kielteiseen muotoon.', 'Behåll ägaren och ändra konstruktionen till den inlärda nekande formen.'),
    steps: [
      { title: tr('Make the verb negative', 'Muuta verbi kielteiseksi', 'Gör verbet nekande'), blocks: [
        { kind: 'text', text: tr('Minulla on becomes minulla ei ole.', 'Minulla on muuttuu muotoon minulla ei ole.', 'Minulla on blir minulla ei ole.') },
      ] },
      { title: tr('Choose the taught noun form', 'Valitse opittu substantiivin muoto', 'Välj den inlärda substantivformen'), blocks: [
        { kind: 'word_transformation', original: 'sisko', result: 'siskoa', segments: [{ text: 'sisko' }, { text: 'a', emphasis: 'ending' }], originalMeaning: tr('sister', 'sisko', 'syster'), resultMeaning: tr('partitive of sister', 'sanan sisko partitiivi', 'partitiv av syster') },
      ] },
      { title: tr('Put the sentence together', 'Muodosta lause', 'Sätt ihop meningen'), blocks: [
        { kind: 'example', text: 'Minulla ei ole siskoa.', translation: tr('I do not have a sister.', 'Minulla ei ole siskoa.', 'Jag har ingen syster.') },
      ] },
    ],
  },
];

function keyFor(exercise: Exercise, lesson: Lesson, raw: string) {
  return exercise.kind === 'multiple_choice' ? raw : normalizeResponse(raw, lesson.normalization);
}
function supported(exercise: Exercise) {
  // Special evaluators, multiline/slot inputs and constructed tokens have distinct key semantics.
  return exercise.kind === 'multiple_choice' || exercise.kind === 'transform' ||
    (exercise.kind === 'text_input' && !exercise.lineCount && !exercise.labelSlots &&
      !exercise.purchaseOrder && !exercise.meetingReply && !exercise.planSuggestion && !exercise.profileReply && !exercise.selfCheck);
}
function modelFor(exercise: Exercise) {
  return exercise.kind === 'multiple_choice'
    ? exercise.choices.find((c) => c.id === exercise.accepted[0])?.text
    : exercise.accepted[0];
}
export function validateGrammarFeedback(input: unknown): GrammarFeedbackContent[] {
  const entries = z.array(grammarFeedbackSchema).parse(input);
  const seen = new Set<string>();
  for (const entry of entries) {
    const units = courseLessons(entry.language);
    const unit = units.find((u) => u.lesson.exercises.some((e) => e.id === entry.exerciseId));
    const exercise = unit?.lesson.exercises.find((e) => e.id === entry.exerciseId);
    if (!unit || !exercise || !supported(exercise) ||
        !entry.conceptId.startsWith('grammar.') || !exercise.linked.includes(entry.conceptId) ||
        !units.some((u) => u.lesson.steps.some((s) => introductionForms(u, s).some((f) => f.target === entry.conceptId))) ||
        modelFor(exercise) !== entry.model)
      throw Error('Invalid grammar feedback exercise, concept or model: ' + entry.exerciseId);
    const key = [entry.language, entry.exerciseId, entry.kind,
      entry.kind === 'correction' ? keyFor(exercise, unit.lesson, entry.mistakeKey) : ''].join('/');
    if (seen.has(key)) throw Error('Duplicate grammar feedback: ' + key);
    seen.add(key);
    if (entry.kind === 'correction') {
      const match = keyFor(exercise, unit.lesson, entry.mistakeKey);
      if (!Object.prototype.hasOwnProperty.call(exercise.feedback.specific ?? {}, entry.mistakeKey) ||
          exercise.accepted.some((a) => keyFor(exercise, unit.lesson, a) === match) ||
          Object.keys(exercise.feedback.near ?? {}).some((a) => keyFor(exercise, unit.lesson, a) === match) ||
          Object.keys(exercise.feedback.otherValidForm ?? {}).some((a) => keyFor(exercise, unit.lesson, a) === match) ||
          (exercise.kind === 'multiple_choice' && !exercise.choices.some((c) => c.id === entry.mistakeKey)))
        throw Error('Invalid authored mistake key: ' + key);
    }
    if (entry.kind === 'correction' && entry.comparison) {
      const expected = exercise.kind === 'multiple_choice'
        ? exercise.choices.find((c) => c.id === entry.mistakeKey)?.text : entry.mistakeKey;
      if (entry.comparison.submitted.map((s) => s.text).join('') !== expected ||
          entry.comparison.model.map((s) => s.text).join('') !== entry.model)
        throw Error('Feedback comparison must reconstruct the actual authored forms: ' + key);
    }
    if (entry.kind === 'worked') {
      const last = entry.steps[entry.steps.length - 1].blocks;
      if (!last.some((block) => block.kind === 'example' && block.text === entry.model))
        throw Error('Worked explanation must end with the canonical model: ' + key);
    }
  }
  return entries;
}
export const feedbackEntries = validateGrammarFeedback(fixtures);

// Extension near keys include grammatical contrasts, not just spelling.
// Bind to both the exact authored mistake and its recorded feedback.
function extensionFeedback(lesson: Lesson, exercise: Exercise, { raw, outcome }: Receipt): GrammarFeedbackContent | undefined {
  const link = extensionLinks.find(l => l.exerciseId === exercise.id);
  if (!link) return;
  const entry = grammarEnrichment('fi', link.conceptId)!;
  const base = { language: 'fi' as const, exerciseId: exercise.id, conceptId: entry.conceptId,
    model: outcome.model, title: entry.title, explanation: link.explanation };
  const blocks = entry.referenceBlocks;
  if (raw === null && outcome.classification === 'not_sure' && outcome.feedback === exercise.feedback.notSure)
    return { ...base, kind: 'worked', steps: [
      { title: entry.terminology, blocks },
      { title: tr('Apply it here', 'Sovella tähän', 'Tillämpa här'), blocks: [{ kind: 'model', text: outcome.model }] },
    ] };
  if (raw === null) return;
  const key = keyFor(exercise, lesson, raw);
  if (link.near && outcome.classification === 'near' && outcome.feedback === exercise.feedback.near?.[link.near] &&
      key === keyFor(exercise, lesson, link.near))
    return { ...base, kind: 'correction', mistakeKey: link.near, blocks };
  if (outcome.classification === 'accepted' && outcome.feedback === exercise.feedback.correct &&
      key === keyFor(exercise, lesson, exercise.accepted[0]))
    return { ...base, kind: 'reinforcement', blocks };
}

/** Resolve only against the recorded receipt; never reevaluate or mutate it. */
export function resolveGrammarFeedback(language: LearningLanguage, lesson: Lesson, exercise: Exercise, receipt: Receipt) {
  if (exercise.lessonId !== lesson.id || !supported(exercise) || receipt.outcome.model !== modelFor(exercise)) return undefined;
  const { raw, outcome } = receipt;
  if (language === 'fi' && exercise.id.startsWith('ex.fi-ext-')) return extensionFeedback(lesson, exercise, receipt);
  return feedbackEntries.find((entry) => {
    if (entry.language !== language || entry.exerciseId !== exercise.id || entry.model !== outcome.model ||
        !exercise.linked.includes(entry.conceptId)) return false;
    if (entry.kind === 'worked') return raw === null && outcome.classification === 'not_sure' && outcome.feedback === exercise.feedback.notSure;
    if (raw === null) return false;
    if (entry.kind === 'reinforcement') return outcome.classification === 'accepted' && outcome.feedback === exercise.feedback.correct &&
      keyFor(exercise, lesson, raw) === keyFor(exercise, lesson, exercise.accepted[0]);
    return outcome.classification === 'conflict' &&
      keyFor(exercise, lesson, raw) === keyFor(exercise, lesson, entry.mistakeKey) &&
      outcome.feedback === exercise.feedback.specific?.[entry.mistakeKey];
  });
}
