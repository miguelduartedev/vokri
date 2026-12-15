import { word } from '../../content/grammar/authoring';
import { extensionLinks } from '../../content/grammar/fi-exercises';
import { construction } from '../../content/grammar/fi-construction';
import { patterns } from '../../content/grammar/fi-patterns';
import { z } from 'zod';
import { courseLessons, introductionForms } from './index';
import type { LearningLanguage } from '../languages';

const text = z.string().trim().min(1);
const copy = z.strictObject({ en: text, fi: text, sv: text });
const segment = z.strictObject({ text, emphasis: z.enum(['ending', 'stem']).optional() });
const transformation = z.strictObject({
  kind: z.literal('word_transformation'),
  original: text,
  result: text,
  segments: z.array(segment).min(1),
  originalSegments: z.array(segment).min(1).optional(),
  originalMeaning: copy,
  resultMeaning: copy,
  stemChange: copy.optional(),
}).refine((b) => b.segments.map((s) => s.text).join('') === b.result, 'Segments must reconstruct the result')
  .refine((b) => !b.originalSegments || b.originalSegments.map((s) => s.text).join('') === b.original, 'Segments must reconstruct the original');
const sentence = z.strictObject({
  text,
  constituents: z.array(z.strictObject({
    role: z.enum(['subject', 'finite_verb', 'time', 'place', 'object', 'negation', 'other']),
    text,
    emphasized: z.boolean().optional(),
  })).min(1),
  translation: copy,
}).refine((s) => s.constituents.map((c) => c.text).join(' ') === s.text, 'Constituents must reconstruct the sentence');
const comparison = z.strictObject({
  kind: z.literal('sentence_comparison'),
  sentences: z.array(sentence).min(2),
});
// Spaces are significant in a phrase: unlike single-word segments, do not trim them.
const formSegment = z.strictObject({
  text: z.string().min(1),
  emphasis: z.enum(['ending', 'stem', 'cue']).optional(),
});
const formComparison = z.strictObject({
  kind: z.literal('form_comparison'),
  layout: z.literal('stacked').optional(),
  forms: z.array(z.strictObject({
    label: copy,
    form: text,
    segments: z.array(formSegment).min(1),
    translation: copy,
    note: copy.optional(),
  }).refine((f) => f.segments.map((s) => s.text).join('') === f.form, 'Segments must reconstruct the form')).min(2),
});
export const educationalBlockSchema = z.union([
  transformation, comparison, formComparison,
  z.strictObject({ kind: z.literal('text'), text: copy }),
  z.strictObject({ kind: z.literal('model'), text }),
  z.strictObject({ kind: z.literal('example'), text, translation: copy }),
]);
export type EducationalBlock = z.infer<typeof educationalBlockSchema>;
export const grammarEnrichmentSchema = z.strictObject({
  language: z.enum(['fi', 'sv']),
  conceptId: text,
  title: copy,
  terminology: copy,
  description: copy,
  category: z.enum(['sounds', 'verbs', 'nouns_cases', 'word_formation', 'sentence_structure']),
  aliases: z.strictObject({ en: z.array(text), fi: z.array(text), sv: z.array(text) }),
  forms: z.array(text),
  relatedConceptIds: z.array(text),
  referenceBlocks: z.array(educationalBlockSchema).min(1),
  commonMistakes: z.array(z.strictObject({ incorrect: text, correct: text, explanation: copy })).optional(),
  teaching: z.array(z.strictObject({ stepId: text, blocks: z.array(educationalBlockSchema).min(1) })),
  assistance: z.array(z.strictObject({ exerciseId: text, explanation: copy, blocks: z.array(educationalBlockSchema).optional() })),
});
export type GrammarEnrichment = z.infer<typeof grammarEnrichmentSchema>;
const tr = (en: string, fi: string, sv: string) => ({ en, fi, sv });

const house = {
  kind: 'word_transformation', original: 'talo', result: 'talossa',
  segments: [{ text: 'talo' }, { text: 'ssa', emphasis: 'ending' }],
  originalMeaning: tr('house', 'talo', 'hus'), resultMeaning: tr('in the house', 'talossa', 'i huset'),
} satisfies EducationalBlock;
const village = {
  kind: 'word_transformation', original: 'kylä', result: 'kylässä',
  segments: [{ text: 'kylä' }, { text: 'ssä', emphasis: 'ending' }],
  originalMeaning: tr('village', 'kylä', 'by'), resultMeaning: tr('in the village', 'kylässä', 'i byn'),
} satisfies EducationalBlock;
const order = {
  kind: 'sentence_comparison',
  sentences: [
    { text: 'Jag börjar klockan åtta.', constituents: [
      { role: 'subject', text: 'Jag' }, { role: 'finite_verb', text: 'börjar', emphasized: true }, { role: 'time', text: 'klockan åtta.' },
    ], translation: tr('I start at eight.', 'Aloitan kello kahdeksan.', 'Jag börjar klockan åtta.') },
    { text: 'Klockan åtta börjar jag.', constituents: [
      { role: 'time', text: 'Klockan åtta' }, { role: 'finite_verb', text: 'börjar', emphasized: true }, { role: 'subject', text: 'jag.' },
    ], translation: tr('At eight, I start.', 'Kello kahdeksan aloitan.', 'Klockan åtta börjar jag.') },
  ],
} satisfies EducationalBlock;
export const shop = {
  kind: 'word_transformation', original: 'kauppa', result: 'kaupassa',
  originalSegments: [{ text: 'kau' }, { text: 'pp', emphasis: 'stem' }, { text: 'a' }],
  segments: [{ text: 'kau' }, { text: 'p', emphasis: 'stem' }, { text: 'a' }, { text: 'ssa', emphasis: 'ending' }],
  originalMeaning: tr('shop', 'kauppa', 'butik'), resultMeaning: tr('in the shop', 'kaupassa', 'i butiken'),
  stemChange: tr('pp → p', 'pp → p', 'pp → p'),
} satisfies EducationalBlock;
const morning = {
  kind: 'sentence_comparison',
  sentences: [
    { text: 'Jag jobbar på morgonen.', constituents: [
      { role: 'subject', text: 'Jag' }, { role: 'finite_verb', text: 'jobbar', emphasized: true }, { role: 'time', text: 'på morgonen.' },
    ], translation: tr('I work in the morning.', 'Työskentelen aamulla.', 'Jag jobbar på morgonen.') },
    { text: 'På morgonen jobbar jag.', constituents: [
      { role: 'time', text: 'På morgonen' }, { role: 'finite_verb', text: 'jobbar', emphasized: true }, { role: 'subject', text: 'jag.' },
    ], translation: tr('In the morning I work.', 'Aamulla työskentelen.', 'På morgonen jobbar jag.') },
  ],
} satisfies EducationalBlock;
const singularAgreement = [
  { label: tr('En-word', 'En-sana', 'En-ord'), form: 'en rolig film',
    segments: [{ text: 'en', emphasis: 'cue' }, { text: ' rolig film' }],
    translation: tr('a fun film', 'hauska elokuva', 'en rolig film') },
  { label: tr('Ett-word', 'Ett-sana', 'Ett-ord'), form: 'ett roligt spel',
    segments: [{ text: 'ett', emphasis: 'cue' }, { text: ' rolig' }, { text: 't', emphasis: 'ending' }, { text: ' spel' }],
    translation: tr('a fun game', 'hauska peli', 'ett roligt spel') },
] satisfies z.infer<typeof formComparison>['forms'];
const pluralAgreement = {
  label: tr('Plural', 'Monikko', 'Plural'), form: 'två roliga filmer',
  segments: [{ text: 'två', emphasis: 'cue' }, { text: ' rolig' }, { text: 'a', emphasis: 'ending' }, { text: ' filmer' }],
  translation: tr('two fun films', 'kaksi hauskaa elokuvaa', 'två roliga filmer'),
} satisfies z.infer<typeof formComparison>['forms'][number];
export const shopRule: EducationalBlock = { kind: 'text', text: tr(
  'Where? Use the inessive. The a and u in kauppa call for -ssa. This noun takes the weak grade here, so pp becomes p. Build kaupa- + -ssa → kaupassa. In kauppaan (into the shop), pp stays. Learn which stems alternate with each noun.',
  'Missä? Käytä inessiiviä. Sanan kauppa a ja u ovat takavokaaleja, joten pääte on -ssa. Tässä sanassa käytetään inessiivissä heikkoa astetta, joten pp vaihtuu p:ksi. Yhdistä kaupa- + -ssa → kaupassa. Muodossa kauppaan säilyy pp. Opettele vartaloiden vaihtelu sanan mukana.',
  'Var? Använd inessiv. Vokalerna a och u i kauppa ger ändelsen -ssa. Här har ordet svagt stadium, så pp blir p. Sätt ihop kaupa- + -ssa → kaupassa. I kauppaan (in i butiken) står pp kvar. Lär dig vilka stammar som växlar för varje ord.',
) };
const fixtures: GrammarEnrichment[] = [
  {
    language: 'fi', conceptId: 'grammar.inessive-ssa-ssa',
    title: tr('Saying where something is', 'Paikan ilmaiseminen', 'Att säga var något är'),
    terminology: tr('Inessive case', 'Inessiivi', 'Inessiv'),
    description: tr('Express being inside a place with a noun form.', 'Ilmaise paikassa olemista substantiivin muodolla.', 'Uttryck att något befinner sig på en plats med en substantivform.'),
    category: 'nouns_cases', forms: ['-ssa', '-ssä'],
    aliases: { en: ['inessive', 'location', 'inside', 'in the house'], fi: ['inessiivi', 'paikka', 'sisällä'], sv: ['inessiv', 'plats', 'inuti'] },
    relatedConceptIds: ['grammar.vowel-harmony-location', 'grammar.location-vs-destination', 'grammar.fi-ext-housing.inner-triplets'],
    commonMistakes: [{ incorrect: 'kauppassa', correct: 'kaupassa', explanation: tr('In this word, pp changes to p before -ssa.', 'Tässä sanassa pp muuttuu p:ksi ennen päätettä -ssa.', 'I det här ordet blir pp till p före -ssa.') }, { incorrect: 'kylässa', correct: 'kylässä', explanation: tr('Front-vowel harmony requires -ssä here.', 'Vokaalisointu edellyttää tässä päätettä -ssä.', 'Vokalharmonin kräver -ssä här.') }],
    referenceBlocks: [
      { kind: 'text', text: tr('The inessive often expresses being in a place. Vowel harmony determines whether the ending is -ssa or -ssä. Some nouns also change their stem.', 'Inessiivi ilmaisee usein paikassa olemista. Vokaalisointu määrää, onko pääte -ssa vai -ssä. Joidenkin substantiivien vartalo myös muuttuu.', 'Inessiv uttrycker ofta befintlighet på en plats. Vokalharmonin avgör om ändelsen är -ssa eller -ssä. Vissa substantiv ändrar också stam.') },
      house, village,
      shopRule,
      shop,
      { kind: 'example', text: 'Olen talossa.', translation: tr('I am in the house.', 'Olen talossa.', 'Jag är i huset.') },
      { kind: 'example', text: 'Asun kylässä.', translation: tr('I live in the village.', 'Asun kylässä.', 'Jag bor i byn.') },
    ],
    teaching: [
      { stepId: 'step.where-are-you.saying-in.inessive', blocks: [house] },
      { stepId: 'step.where-are-you.saying-in.front-vowels', blocks: [house, village, shopRule, shop] },
    ],
    assistance: [{ exerciseId: 'ex.where-are-you.location-review.final-in-shop', blocks: [house, village],
      explanation: tr('Are you describing where you are or where you are going? Recall the taught location form, including its stem change.', 'Kuvaatko sitä, missä olet vai minne menet? Palauta mieleesi opittu paikallissijamuoto ja sen vartalonmuutos.', 'Beskriver du var du är eller vart du är på väg? Minns den inlärda platsformen och dess stamändring.') }],
  },
  {
    language: 'sv', conceptId: 'grammar.time-first-main-clause',
    title: tr('Putting time first', 'Ajanilmaus lauseen alussa', 'Att sätta tiden först'),
    terminology: tr('Verb-second word order', 'V2-sanajärjestys', 'V2-ordföljd'),
    description: tr('Keep the finite verb in second grammatical position in a main-clause statement.', 'Pidä finiittiverbi päälauseen väitelauseessa toisella lauseenjäsenen paikalla.', 'Placera det finita verbet på andra satsledsplatsen i ett påstående i huvudsats.'),
    category: 'sentence_structure', forms: ['V2'],
    aliases: { en: ['word order', 'verb second', 'time-first statements', 'main clauses'], fi: ['sanajärjestys', 'päälause', 'V2'], sv: ['ordföljd', 'huvudsats', 'V2'] },
    relatedConceptIds: ['grammar.subject-first-routine', 'grammar.direct-yes-no-question', 'grammar.subject-first-negation'],
    commonMistakes: [{ incorrect: 'Klockan sju hon börjar.', correct: 'Klockan sju börjar hon.', explanation: tr('The finite verb follows the whole opening time expression.', 'Finiittiverbi seuraa koko lauseen aloittavaa ajanilmausta.', 'Det finita verbet följer hela det inledande tidsuttrycket.') }],
    referenceBlocks: [
      { kind: 'text', text: tr('In ordinary Swedish main-clause statements, the finite verb occupies the second constituent position. A multiword time expression fills one position, not several.', 'Ruotsin tavallisessa päälauseen väitelauseessa finiittiverbi on toisella lauseenjäsenen paikalla. Monisanainen ajanilmaus täyttää yhden paikan.', 'I vanliga svenska huvudsatser som är påståenden står det finita verbet på andra satsledsplatsen. Ett tidsuttryck med flera ord upptar en plats.') },
      order,
    ],
    teaching: [{ stepId: 'step.daily-timetable.time-takes-one-place', blocks: [order] },
      { stepId: 'step.daily-timetable.a-morning-group', blocks: [morning] }],
    assistance: [{ exerciseId: 'ex.daily-timetable.type-a-new-time-led-entry', blocks: [order],
      explanation: tr('Treat the entire opening time expression as one group. Put the finite verb next, then the subject.', 'Käsittele koko alun ajanilmausta yhtenä ryhmänä. Sijoita seuraavaksi finiittiverbi ja sitten subjekti.', 'Behandla hela tidsuttrycket i början som ett satsled. Placera därefter det finita verbet och sedan subjektet.') }],
  },
  {
    language: 'fi', conceptId: 'grammar.fi-ext-housing.inner-triplets',
    title: tr('Location, source and destination', 'Paikka, lähtöpaikka ja määränpää', 'Plats, utgångspunkt och mål'),
    terminology: tr('Interior location cases', 'Sisäpaikallissijat', 'Inre lokalkasus'),
    description: tr('Notice how the location form of kauppa changes its stem.', 'Huomaa, miten sanan kauppa vartalo muuttuu paikallissijamuodossa.', 'Lägg märke till hur stammen i kauppa ändras i platsformen.'),
    category: 'nouns_cases', forms: ['-ssa', '-ssä', '-sta', '-stä'],
    aliases: { en: ['location', 'stem change', 'consonant gradation'], fi: ['paikallissijat', 'astevaihtelu'], sv: ['lokalkasus', 'stadieväxling'] },
    relatedConceptIds: ['grammar.inessive-ssa-ssa'],
    referenceBlocks: [
      { kind: 'text', text: tr('The shop forms are kaupassa (where), kaupasta (from where) and kauppaan (to where). Learn them as whole forms first. The first two use one p; the destination form retains pp.', 'Kaupan muodot ovat kaupassa (missä), kaupasta (mistä) ja kauppaan (minne). Opettele ne ensin kokonaisina. Kahdessa ensimmäisessä on yksi p, määränpään muodossa pp.', 'Butikens former är kaupassa (var), kaupasta (varifrån) och kauppaan (vart). Lär dig först formerna som helheter. De två första har ett p; målformen har pp.') },
      shop,
    ],
    teaching: [{ stepId: 'step.fi-ext-housing.say-from-and-to.route-roles', blocks: [shop, shopRule] }],
    assistance: [],
  },
  {
    language: 'sv', conceptId: 'grammar.adjective-before-a-familiar-noun',
    title: tr('Describing things', 'Asioiden kuvaileminen', 'Att beskriva saker'),
    terminology: tr('Indefinite adjective agreement', 'Adjektiivin kongruenssi epämääräisessä muodossa', 'Adjektivkongruens i obestämd form'),
    description: tr('Many adjectives change with noun gender and number.', 'Monet adjektiivit muuttuvat substantiivin suvun ja luvun mukaan.', 'Många adjektiv ändras efter substantivets genus och numerus.'),
    category: 'nouns_cases', forms: ['-t', '-a'],
    aliases: { en: ['adjective', 'agreement', 'adjective agreement', 'en', 'ett', 'plural'], fi: ['adjektiivi', 'kongruenssi', 'monikko'], sv: ['adjektiv', 'kongruens', 'adjektivkongruens', 'plural'] },
    relatedConceptIds: ['grammar.singular-article-pair', 'grammar.adjective-after-vara'],
    referenceBlocks: [
      { kind: 'text', text: tr('In these indefinite noun phrases, rolig goes with the en-word, roligt with the ett-word, and roliga with plural nouns. Many adjectives follow this pattern, but not all.', 'Näissä epämääräisissä substantiivilausekkeissa rolig liittyy en-sanaan, roligt ett-sanaan ja roliga monikkoon. Monet adjektiivit noudattavat tätä kaavaa, mutta eivät kaikki.', 'I dessa obestämda nominalfraser hör rolig ihop med en-ordet, roligt med ett-ordet och roliga med plural. Många adjektiv följer mönstret, men inte alla.') },
      { kind: 'form_comparison', forms: [...singularAgreement, pluralAgreement] },
    ],
    teaching: [
      { stepId: 'step.leisure-plans.describe-one-option', blocks: [{ kind: 'form_comparison', forms: singularAgreement }] },
      { stepId: 'step.leisure-plans.describe-more-than-one', blocks: [{ kind: 'form_comparison', forms: [singularAgreement[0], pluralAgreement] }] },
    ],
    assistance: [],
  },
  {
    language: 'fi', conceptId: 'grammar.numeral-singular-partitive',
    title: tr('Counting things', 'Asioiden laskeminen', 'Att räkna saker'),
    terminology: tr('Partitive after numbers', 'Partitiivi lukusanojen jälkeen', 'Partitiv efter räkneord'),
    description: tr('Use a singular partitive noun in basic counting after numbers greater than one.', 'Käytä peruslaskemisessa yksikön partitiivia yhtä suurempien lukusanojen jälkeen.', 'Använd singular partitiv efter tal större än ett i grundläggande räkning.'),
    category: 'nouns_cases', forms: ['omena', 'omenaa'],
    aliases: { en: ['partitive', 'counting', 'numbers', 'two apples'], fi: ['partitiivi', 'lukusanat'], sv: ['partitiv', 'räkneord'] },
    relatedConceptIds: ['grammar.partitive-food-drinks', 'grammar.quantity-plus-partitive'],
    referenceBlocks: [
      { kind: 'text', text: tr('In basic counting, a number greater than one normally takes a singular partitive noun. Different nouns form the partitive differently.', 'Peruslaskemisessa yhtä suuremman lukusanan jälkeen substantiivi on tavallisesti yksikön partitiivissa. Eri substantiivit muodostavat partitiivin eri tavoin.', 'Vid grundläggande räkning följs ett tal större än ett normalt av substantiv i singular partitiv. Olika substantiv bildar partitiv på olika sätt.') },
      { kind: 'form_comparison', forms: [
        { label: tr('One', 'Yksi', 'Ett'), form: 'yksi omena', segments: [{ text: 'yksi omena' }], translation: tr('one apple', 'yksi omena', 'ett äpple') },
        { label: tr('Two', 'Kaksi', 'Två'), form: 'kaksi omenaa', segments: [{ text: 'kaksi omena' }, { text: 'a', emphasis: 'ending' }], translation: tr('two apples', 'kaksi omenaa', 'två äpplen') },
      ] },
    ],
    commonMistakes: [{ incorrect: 'kaksi omenat', correct: 'kaksi omenaa', explanation: tr('Use the singular partitive, not the ordinary plural, in this construction.', 'Käytä tässä rakenteessa yksikön partitiivia, älä tavallista monikkoa.', 'Använd singular partitiv, inte vanlig plural, i den här konstruktionen.') }],
    teaching: [{ stepId: 'step.food-and-quantities.a-little-a-lot-two.one-two', blocks: [{ kind: 'example', text: 'Kaksi omenaa.', translation: tr('Two apples.', 'Kaksi omenaa.', 'Två äpplen.') }] }], assistance: [],
  },
  {
    language: 'fi', conceptId: 'grammar.people.possession-negative',
    title: tr('Saying what you do not have', 'Kielteinen omistaminen', 'Att säga vad du inte har'),
    terminology: tr('Negative possession', 'Kielteinen omistuslause', 'Nekad ägandekonstruktion'),
    description: tr('Use the taught negative possession construction with the appropriate noun form.', 'Käytä opittua kielteistä omistusrakennetta ja sopivaa substantiivin muotoa.', 'Använd den inlärda nekande ägandekonstruktionen med rätt substantivform.'),
    category: 'sentence_structure', forms: ['minulla ei ole'],
    aliases: { en: ['negative possession', 'do not have'], fi: ['omistuslause', 'kielto'], sv: ['ägande', 'negation'] },
    relatedConceptIds: ['grammar.people.possession-positive'],
    referenceBlocks: [
      { kind: 'text', text: tr('In the taught possession pattern, minulla on expresses having something. In the corresponding negative, use minulla ei ole and the taught partitive noun form.', 'Opitussa omistusrakenteessa minulla on ilmaisee omistamista. Vastaavassa kielteisessä lauseessa käytä rakennetta minulla ei ole ja opittua partitiivimuotoa.', 'I det inlärda ägandemönstret uttrycker minulla on att man har något. I den motsvarande negationen används minulla ei ole och den inlärda partitivformen.') },
      { kind: 'example', text: 'Minulla ei ole siskoa.', translation: tr('I do not have a sister.', 'Minulla ei ole siskoa.', 'Jag har ingen syster.') },
      { kind: 'example', text: 'Minulla ei ole veljeä.', translation: tr('I do not have a brother.', 'Minulla ei ole veljeä.', 'Jag har ingen bror.') },
    ],
    teaching: [{ stepId: 'step.people-and-descriptions.people-close-to-you.negative-grammar', blocks: [
      { kind: 'text', text: tr('Keep minulla. Replace on with ei ole. Here the noun takes the singular partitive. Sisko adds -a, but veli needs the stem velje- and -ä.',
        'Säilytä minulla. Korvaa on muodolla ei ole. Substantiivi tulee tässä yksikön partitiiviin. Sisko saa päätteen -a, mutta veli tarvitsee vartalon velje- ja päätteen -ä.',
        'Behåll minulla. Byt on mot ei ole. Här står substantivet i singular partitiv. Sisko får -a men veli behöver stammen velje- och -ä.') },
      word('vel|i|', 'vel|je|', 'ä', 'brother', 'brother (partitive)', 'bror', 'bror (partitiv)', 'veli → velje-'),
    ] }],
    assistance: ['ex.people-and-descriptions.people-close-to-you.negative-sister', 'ex.people-and-descriptions.people-close-to-you.negative-brother'].map((exerciseId) => ({
      exerciseId, explanation: tr('Recall the taught negative possession pattern. Replace the affirmative verb with ei ole, then choose the taught noun form. Do not copy the dictionary form unchanged.', 'Palauta mieleen opittu kielteinen omistusrakenne. Korvaa myönteinen verbi muodolla ei ole ja valitse opittu substantiivin muoto. Älä kopioi perusmuotoa sellaisenaan.', 'Minns det inlärda nekande ägandemönstret. Byt det jakande verbet mot ei ole och välj sedan den inlärda substantivformen. Kopiera inte grundformen oförändrad.'),
    })),
  },
  ...construction,
  ...patterns,
];

export function validateGrammarEnrichments(input: unknown): GrammarEnrichment[] {
  const entries = z.array(grammarEnrichmentSchema).parse(input);
  const known = (language: LearningLanguage) => new Set(courseLessons(language).flatMap(u =>
    u.lesson.steps.flatMap(s => introductionForms(u, s).map(f => f.target))));
  const targets = { fi: known('fi'), sv: known('sv') };
  const seen = new Set<string>();
  for (const entry of entries) {
    const { language, conceptId } = entry;
    const lessons = courseLessons(language);
    const introduced = targets[language];
    const key = language + '/' + conceptId;
    if (!conceptId.startsWith('grammar.') || !introduced.has(conceptId) || seen.has(key))
      throw Error('Invalid or duplicate grammar enrichment: ' + key);
    seen.add(key);
    if (entry.commonMistakes?.some((m) => m.incorrect === m.correct) ||
        (entry.commonMistakes && new Set(entry.commonMistakes.map((m) => m.incorrect)).size !== entry.commonMistakes.length))
      throw Error('Invalid common grammar mistake: ' + key);
    if (new Set(entry.relatedConceptIds).size !== entry.relatedConceptIds.length ||
        entry.relatedConceptIds.some((id) => !id.startsWith('grammar.') || id === conceptId || !introduced.has(id)))
      throw Error('Invalid related grammar concept: ' + key);
    if (new Set(entry.teaching.map((t) => t.stepId)).size !== entry.teaching.length ||
        entry.teaching.some((t) => !lessons.some((u) => u.lesson.steps.some((s) =>
          s.id === t.stepId && s.kind === 'grammar_explanation' &&
          s.linked.some((id) => id === conceptId || entry.relatedConceptIds.includes(id))))))
      throw Error('Invalid grammar teaching step: ' + key);
    if (new Set(entry.assistance.map((a) => a.exerciseId)).size !== entry.assistance.length ||
        entry.assistance.some((a) => !lessons.some((u) => u.lesson.exercises.some((e) =>
          e.id === a.exerciseId && (e.linked.includes(conceptId) ||
            (language === 'fi' && extensionLinks.some(link => link.exerciseId === e.id && link.conceptId === conceptId)))))))
      throw Error('Invalid grammar assistance exercise: ' + key);
  }
  return entries;
}
// The supplemental exercise links carry instructions only. Keep canonical
// evaluator inputs, including the original linked/scored arrays, unchanged.
for (const link of extensionLinks) {
  const owner = fixtures.find(e => e.language === 'fi' && e.conceptId === link.conceptId);
  if (!owner) throw Error('Missing Finnish pattern ' + link.conceptId);
  owner.assistance.push({ exerciseId: link.exerciseId, explanation: link.explanation });
}
const entries = validateGrammarEnrichments(fixtures);
export const grammarEnrichment = (language: LearningLanguage, conceptId: string) =>
  entries.find((e) => e.language === language && e.conceptId === conceptId);
export const grammarTeaching = (language: LearningLanguage, stepId: string) =>
  entries.filter((e) => e.language === language).flatMap((e) => e.teaching.filter((t) => t.stepId === stepId).flatMap((t) => t.blocks));
/** Enrichment owners for the current teaching step; no encounter or scoring mutation. */
export const grammarTeachingConcepts = (language: LearningLanguage, stepId: string) =>
  entries.filter((e) => e.language === language && e.teaching.some((t) => t.stepId === stepId));
export const grammarAssistance = (language: LearningLanguage, exerciseId: string) =>
  entries.filter((e) => e.language === language).flatMap((e) => e.assistance.filter((a) => a.exerciseId === exerciseId).map((a) => ({
    conceptId: e.conceptId, explanation: a.explanation, blocks: a.blocks,
  })));
