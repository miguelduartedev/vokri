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
} as const;
const village = {
  kind: 'word_transformation', original: 'kylä', result: 'kylässä',
  segments: [{ text: 'kylä' }, { text: 'ssä', emphasis: 'ending' }],
  originalMeaning: tr('village', 'kylä', 'by'), resultMeaning: tr('in the village', 'kylässä', 'i byn'),
} as const;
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
} as const;
const shop = {
  kind: 'word_transformation', original: 'kauppa', result: 'kaupassa',
  originalSegments: [{ text: 'kau' }, { text: 'pp', emphasis: 'stem' }, { text: 'a' }],
  segments: [{ text: 'kau' }, { text: 'p', emphasis: 'stem' }, { text: 'a' }, { text: 'ssa', emphasis: 'ending' }],
  originalMeaning: tr('shop', 'kauppa', 'butik'), resultMeaning: tr('in the shop', 'kaupassa', 'i butiken'),
  stemChange: tr('pp → p', 'pp → p', 'pp → p'),
} as const;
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
} as const;
const singularAgreement = [
  { label: tr('En-word', 'En-sana', 'En-ord'), form: 'en rolig film',
    segments: [{ text: 'en', emphasis: 'cue' }, { text: ' rolig film' }],
    translation: tr('a fun film', 'hauska elokuva', 'en rolig film') },
  { label: tr('Ett-word', 'Ett-sana', 'Ett-ord'), form: 'ett roligt spel',
    segments: [{ text: 'ett', emphasis: 'cue' }, { text: ' rolig' }, { text: 't', emphasis: 'ending' }, { text: ' spel' }],
    translation: tr('a fun game', 'hauska peli', 'ett roligt spel') },
] as const;
const pluralAgreement = {
  label: tr('Plural', 'Monikko', 'Plural'), form: 'två roliga filmer',
  segments: [{ text: 'två', emphasis: 'cue' }, { text: ' rolig' }, { text: 'a', emphasis: 'ending' }, { text: ' filmer' }],
  translation: tr('two fun films', 'kaksi hauskaa elokuvaa', 'två roliga filmer'),
} as const;
const fixtures: unknown[] = [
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
      { kind: 'text', text: tr('Some nouns change their stem. Learn the complete inflected form.', 'Joidenkin substantiivien vartalo muuttuu. Opettele koko taivutusmuoto.', 'Vissa substantiv ändrar stam. Lär dig hela den böjda formen.') },
      shop,
      { kind: 'example', text: 'Olen talossa.', translation: tr('I am in the house.', 'Olen talossa.', 'Jag är i huset.') },
      { kind: 'example', text: 'Asun kylässä.', translation: tr('I live in the village.', 'Asun kylässä.', 'Jag bor i byn.') },
    ],
    teaching: [
      { stepId: 'step.where-are-you.saying-in.inessive', blocks: [house] },
      { stepId: 'step.where-are-you.saying-in.front-vowels', blocks: [house, village] },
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
    teaching: [{ stepId: 'step.fi-ext-housing.say-from-and-to.route-roles', blocks: [shop] }],
    assistance: [],
  },
  {
    language: 'sv', conceptId: 'grammar.adjective-before-a-familiar-noun',
    title: tr('Describing things', 'Asioiden kuvaileminen', 'Att beskriva saker'),
    terminology: tr('Indefinite adjective agreement', 'Adjektiivin kongruenssi epämääräisessä muodossa', 'Adjektivkongruens i obestämd form'),
    description: tr('Many adjectives change with noun gender and number.', 'Monet adjektiivit muuttuvat substantiivin suvun ja luvun mukaan.', 'Många adjektiv ändras efter substantivets genus och numerus.'),
    category: 'nouns_cases', forms: ['-t', '-a'],
    aliases: { en: ['adjective', 'agreement', 'adjective agreement', 'en', 'ett', 'plural'], fi: ['adjektiivi', 'kongruenssi', 'monikko'], sv: ['adjektiv', 'kongruens', 'adjektivkongruens', 'plural'] },
    relatedConceptIds: [],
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
    teaching: [], assistance: [],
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
    teaching: [],
    assistance: ['ex.people-and-descriptions.people-close-to-you.negative-sister', 'ex.people-and-descriptions.people-close-to-you.negative-brother'].map((exerciseId) => ({
      exerciseId, explanation: tr('Recall the taught negative possession pattern. Replace the affirmative verb with ei ole, then choose the taught noun form. Do not copy the dictionary form unchanged.', 'Palauta mieleen opittu kielteinen omistusrakenne. Korvaa myönteinen verbi muodolla ei ole ja valitse opittu substantiivin muoto. Älä kopioi perusmuotoa sellaisenaan.', 'Minns det inlärda nekande ägandemönstret. Byt det jakande verbet mot ei ole och välj sedan den inlärda substantivformen. Kopiera inte grundformen oförändrad.'),
    })),
  },
{
  "language": "fi",
  "conceptId": "grammar.vowel-harmony-awareness",
  "title": {
    "en": "Vowel families",
    "fi": "Vokaaliryhmät",
    "sv": "Vokalgrupper"
  },
  "terminology": {
    "en": "Vowel harmony",
    "fi": "Vokaalisointu",
    "sv": "Vokalharmoni"
  },
  "description": {
    "en": "Sort the vowels: a, o, u are back vowels; ä, ö, y are front vowels; e and i are neutral. Kiitos has a back vowel, minä a front vowel. You will use these groups to choose endings in later lessons.",
    "fi": "Ryhmittele vokaalit: a, o, u ovat takavokaaleja, ä, ö, y etuvokaaleja ja e, i neutraaleja. Sanassa kiitos on takavokaali, sanassa minä etuvokaali. Myöhemmin ryhmät auttavat valitsemaan päätteitä.",
    "sv": "Gruppera vokalerna: a, o, u är bakre, ä, ö, y främre och e, i neutrala. Kiitos har en bakre vokal och minä en främre. Senare hjälper grupperna dig att välja ändelser."
  },
  "category": "sounds",
  "aliases": {
    "en": [
      "Vowel families",
      "Vowel harmony"
    ],
    "fi": [
      "Vokaaliryhmät",
      "Vokaalisointu"
    ],
    "sv": [
      "Vokalgrupper",
      "Vokalharmoni"
    ]
  },
  "forms": [
    "a o u",
    "ä ö y",
    "e i"
  ],
  "relatedConceptIds": [],
  "referenceBlocks": [
    {
      "kind": "text",
      "text": {
        "en": "Sort the vowels: a, o, u are back vowels; ä, ö, y are front vowels; e and i are neutral. Kiitos has a back vowel, minä a front vowel. You will use these groups to choose endings in later lessons.",
        "fi": "Ryhmittele vokaalit: a, o, u ovat takavokaaleja, ä, ö, y etuvokaaleja ja e, i neutraaleja. Sanassa kiitos on takavokaali, sanassa minä etuvokaali. Myöhemmin ryhmät auttavat valitsemaan päätteitä.",
        "sv": "Gruppera vokalerna: a, o, u är bakre, ä, ö, y främre och e, i neutrala. Kiitos har en bakre vokal och minä en främre. Senare hjälper grupperna dig att välja ändelser."
      }
    }
  ],
  "commonMistakes": [],
  "teaching": [
    {
      "stepId": "step.hello.first-review.notice-harmony",
      "blocks": [
        {
          "kind": "text",
          "text": {
            "en": "Sort the vowels: a, o, u are back vowels; ä, ö, y are front vowels; e and i are neutral. Kiitos has a back vowel, minä a front vowel. You will use these groups to choose endings in later lessons.",
            "fi": "Ryhmittele vokaalit: a, o, u ovat takavokaaleja, ä, ö, y etuvokaaleja ja e, i neutraaleja. Sanassa kiitos on takavokaali, sanassa minä etuvokaali. Myöhemmin ryhmät auttavat valitsemaan päätteitä.",
            "sv": "Gruppera vokalerna: a, o, u är bakre, ä, ö, y främre och e, i neutrala. Kiitos har en bakre vokal och minä en främre. Senare hjälper grupperna dig att välja ändelser."
          }
        }
      ]
    }
  ],
  "assistance": []
},
{
  "language": "fi",
  "conceptId": "grammar.verb-type-1-preview",
  "title": {
    "en": "Build an I-form",
    "fi": "Muodosta minä-muoto",
    "sv": "Bilda jag-formen"
  },
  "terminology": {
    "en": "Verb type 1",
    "fi": "Verbityyppi 1",
    "sv": "Verbtyp 1"
  },
  "description": {
    "en": "For these type 1 verbs, remove the final infinitive -a, then attach -n to the stem. Other verb types have different stems; some type 1 verbs also undergo consonant gradation.",
    "fi": "Näissä tyypin 1 verbeissä poista infinitiivin viimeinen -a ja lisää vartaloon -n. Muilla verbityypeillä on erilaisia vartaloita; myös osassa tyypin 1 verbejä on astevaihtelua.",
    "sv": "I dessa verb av typ 1 tar du bort infinitivens sista -a och lägger -n till stammen. Andra verbtyper har andra stammar; vissa typ 1-verb har också stadieväxling."
  },
  "category": "verbs",
  "aliases": {
    "en": [
      "Build an I-form",
      "Verb type 1"
    ],
    "fi": [
      "Muodosta minä-muoto",
      "Verbityyppi 1"
    ],
    "sv": [
      "Bilda jag-formen",
      "Verbtyp 1"
    ]
  },
  "forms": [
    "-n",
    "puhun",
    "asun"
  ],
  "relatedConceptIds": [],
  "referenceBlocks": [
    {
      "kind": "text",
      "text": {
        "en": "For these type 1 verbs, remove the final infinitive -a, then attach -n to the stem. Other verb types have different stems; some type 1 verbs also undergo consonant gradation.",
        "fi": "Näissä tyypin 1 verbeissä poista infinitiivin viimeinen -a ja lisää vartaloon -n. Muilla verbityypeillä on erilaisia vartaloita; myös osassa tyypin 1 verbejä on astevaihtelua.",
        "sv": "I dessa verb av typ 1 tar du bort infinitivens sista -a och lägger -n till stammen. Andra verbtyper har andra stammar; vissa typ 1-verb har också stadieväxling."
      }
    },
    {
      "kind": "word_transformation",
      "original": "puhua",
      "result": "puhun",
      "segments": [
        {
          "text": "puhu"
        },
        {
          "text": "n",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "to speak",
        "fi": "puhua",
        "sv": "att tala"
      },
      "resultMeaning": {
        "en": "I speak",
        "fi": "puhun",
        "sv": "jag talar"
      }
    },
    {
      "kind": "word_transformation",
      "original": "asua",
      "result": "asun",
      "segments": [
        {
          "text": "asu"
        },
        {
          "text": "n",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "to live",
        "fi": "asua",
        "sv": "att bo"
      },
      "resultMeaning": {
        "en": "I live",
        "fi": "asun",
        "sv": "jag bor"
      }
    }
  ],
  "commonMistakes": [],
  "teaching": [
    {
      "stepId": "step.everyday-actions.want-and-need.form-explanation",
      "blocks": [
        {
          "kind": "text",
          "text": {
            "en": "For these type 1 verbs, remove the final infinitive -a, then attach -n to the stem. Other verb types have different stems; some type 1 verbs also undergo consonant gradation.",
            "fi": "Näissä tyypin 1 verbeissä poista infinitiivin viimeinen -a ja lisää vartaloon -n. Muilla verbityypeillä on erilaisia vartaloita; myös osassa tyypin 1 verbejä on astevaihtelua.",
            "sv": "I dessa verb av typ 1 tar du bort infinitivens sista -a och lägger -n till stammen. Andra verbtyper har andra stammar; vissa typ 1-verb har också stadieväxling."
          }
        },
        {
          "kind": "word_transformation",
          "original": "puhua",
          "result": "puhun",
          "segments": [
            {
              "text": "puhu"
            },
            {
              "text": "n",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "to speak",
            "fi": "puhua",
            "sv": "att tala"
          },
          "resultMeaning": {
            "en": "I speak",
            "fi": "puhun",
            "sv": "jag talar"
          }
        },
        {
          "kind": "word_transformation",
          "original": "asua",
          "result": "asun",
          "segments": [
            {
              "text": "asu"
            },
            {
              "text": "n",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "to live",
            "fi": "asua",
            "sv": "att bo"
          },
          "resultMeaning": {
            "en": "I live",
            "fi": "asun",
            "sv": "jag bor"
          }
        }
      ]
    }
  ],
  "assistance": []
},
{
  "language": "fi",
  "conceptId": "grammar.partitive-food-drinks",
  "title": {
    "en": "Build food and drink forms",
    "fi": "Muodosta ruoan ja juoman muotoja",
    "sv": "Bilda mat- och dryckesformer"
  },
  "terminology": {
    "en": "Singular partitive",
    "fi": "Yksikön partitiivi",
    "sv": "Singular partitiv"
  },
  "description": {
    "en": "An unspecified amount of a substance often uses the partitive. First identify the noun's pattern. Kahvi takes -a, while tee takes -tä after its long vowel. Vesi has a different stem, vet-, in vettä. Do not attach the same ending to every dictionary form.",
    "fi": "Aineen epämääräistä määrää ilmaistaan usein partitiivilla. Tunnista ensin sanan taivutusmalli. Kahvi saa päätteen -a, tee pitkän vokaalin jälkeen päätteen -tä. Vesi-sanalla on muodossa vettä eri vartalo, vet-. Älä liitä samaa päätettä jokaiseen perusmuotoon.",
    "sv": "En obestämd mängd av ett ämne uttrycks ofta med partitiv. Identifiera först substantivets böjningsmönster. Kahvi får -a, medan tee får -tä efter den långa vokalen. Vesi har en annan stam, vet-, i vettä. Lägg inte samma ändelse till varje grundform."
  },
  "category": "nouns_cases",
  "aliases": {
    "en": [
      "Build food and drink forms",
      "Singular partitive"
    ],
    "fi": [
      "Muodosta ruoan ja juoman muotoja",
      "Yksikön partitiivi"
    ],
    "sv": [
      "Bilda mat- och dryckesformer",
      "Singular partitiv"
    ]
  },
  "forms": [
    "-a",
    "-ä",
    "-ta",
    "-tä"
  ],
  "relatedConceptIds": [
    "grammar.numeral-singular-partitive"
  ],
  "referenceBlocks": [
    {
      "kind": "text",
      "text": {
        "en": "An unspecified amount of a substance often uses the partitive. First identify the noun's pattern. Kahvi takes -a, while tee takes -tä after its long vowel. Vesi has a different stem, vet-, in vettä. Do not attach the same ending to every dictionary form.",
        "fi": "Aineen epämääräistä määrää ilmaistaan usein partitiivilla. Tunnista ensin sanan taivutusmalli. Kahvi saa päätteen -a, tee pitkän vokaalin jälkeen päätteen -tä. Vesi-sanalla on muodossa vettä eri vartalo, vet-. Älä liitä samaa päätettä jokaiseen perusmuotoon.",
        "sv": "En obestämd mängd av ett ämne uttrycks ofta med partitiv. Identifiera först substantivets böjningsmönster. Kahvi får -a, medan tee får -tä efter den långa vokalen. Vesi har en annan stam, vet-, i vettä. Lägg inte samma ändelse till varje grundform."
      }
    },
    {
      "kind": "word_transformation",
      "original": "kahvi",
      "result": "kahvia",
      "segments": [
        {
          "text": "kahvi"
        },
        {
          "text": "a",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "coffee",
        "fi": "kahvi",
        "sv": "kaffe"
      },
      "resultMeaning": {
        "en": "coffee (an amount)",
        "fi": "kahvia",
        "sv": "kaffe (en mängd)"
      }
    },
    {
      "kind": "word_transformation",
      "original": "tee",
      "result": "teetä",
      "segments": [
        {
          "text": "tee"
        },
        {
          "text": "tä",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "tea",
        "fi": "tee",
        "sv": "te"
      },
      "resultMeaning": {
        "en": "tea (an amount)",
        "fi": "teetä",
        "sv": "te (en mängd)"
      }
    },
    {
      "kind": "word_transformation",
      "original": "vesi",
      "result": "vettä",
      "segments": [
        {
          "text": "vet",
          "emphasis": "stem"
        },
        {
          "text": "tä",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "water",
        "fi": "vesi",
        "sv": "vatten"
      },
      "resultMeaning": {
        "en": "water (an amount)",
        "fi": "vettä",
        "sv": "vatten (en mängd)"
      },
      "stemChange": {
        "en": "vesi → vet-",
        "fi": "vesi → vet-",
        "sv": "vesi → vet-"
      }
    }
  ],
  "commonMistakes": [],
  "teaching": [
    {
      "stepId": "step.food-and-quantities.coffee-tea-water.partitive",
      "blocks": [
        {
          "kind": "text",
          "text": {
            "en": "An unspecified amount of a substance often uses the partitive. First identify the noun's pattern. Kahvi takes -a, while tee takes -tä after its long vowel. Vesi has a different stem, vet-, in vettä. Do not attach the same ending to every dictionary form.",
            "fi": "Aineen epämääräistä määrää ilmaistaan usein partitiivilla. Tunnista ensin sanan taivutusmalli. Kahvi saa päätteen -a, tee pitkän vokaalin jälkeen päätteen -tä. Vesi-sanalla on muodossa vettä eri vartalo, vet-. Älä liitä samaa päätettä jokaiseen perusmuotoon.",
            "sv": "En obestämd mängd av ett ämne uttrycks ofta med partitiv. Identifiera först substantivets böjningsmönster. Kahvi får -a, medan tee får -tä efter den långa vokalen. Vesi har en annan stam, vet-, i vettä. Lägg inte samma ändelse till varje grundform."
          }
        },
        {
          "kind": "word_transformation",
          "original": "kahvi",
          "result": "kahvia",
          "segments": [
            {
              "text": "kahvi"
            },
            {
              "text": "a",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "coffee",
            "fi": "kahvi",
            "sv": "kaffe"
          },
          "resultMeaning": {
            "en": "coffee (an amount)",
            "fi": "kahvia",
            "sv": "kaffe (en mängd)"
          }
        },
        {
          "kind": "word_transformation",
          "original": "tee",
          "result": "teetä",
          "segments": [
            {
              "text": "tee"
            },
            {
              "text": "tä",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "tea",
            "fi": "tee",
            "sv": "te"
          },
          "resultMeaning": {
            "en": "tea (an amount)",
            "fi": "teetä",
            "sv": "te (en mängd)"
          }
        },
        {
          "kind": "word_transformation",
          "original": "vesi",
          "result": "vettä",
          "segments": [
            {
              "text": "vet",
              "emphasis": "stem"
            },
            {
              "text": "tä",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "water",
            "fi": "vesi",
            "sv": "vatten"
          },
          "resultMeaning": {
            "en": "water (an amount)",
            "fi": "vettä",
            "sv": "vatten (en mängd)"
          },
          "stemChange": {
            "en": "vesi → vet-",
            "fi": "vesi → vet-",
            "sv": "vesi → vet-"
          }
        }
      ]
    }
  ],
  "assistance": []
},
{
  "language": "fi",
  "conceptId": "grammar.people.genitive-restricted",
  "title": {
    "en": "Say whose",
    "fi": "Kerro kenen",
    "sv": "Säg vems"
  },
  "terminology": {
    "en": "Genitive",
    "fi": "Genetiivi",
    "sv": "Genitiv"
  },
  "description": {
    "en": "To identify the possessor in these phrases, choose the genitive stem and add -n. Sisko keeps its stem; äiti changes t to d; veli uses velje-. Put the possessor before the noun: siskon nimi.",
    "fi": "Ilmaise omistaja näissä ilmauksissa valitsemalla genetiivivartalo ja lisäämällä -n. Sisko säilyttää vartalonsa, äiti vaihtaa t:n d:ksi ja veli käyttää vartaloa velje-. Sijoita omistaja substantiivin eteen: siskon nimi.",
    "sv": "Identifiera ägaren i dessa uttryck genom att välja genitivstammen och lägga till -n. Sisko behåller stammen, äiti växlar t till d och veli använder velje-. Sätt ägaren före substantivet: siskon nimi."
  },
  "category": "nouns_cases",
  "aliases": {
    "en": [
      "Say whose",
      "Genitive"
    ],
    "fi": [
      "Kerro kenen",
      "Genetiivi"
    ],
    "sv": [
      "Säg vems",
      "Genitiv"
    ]
  },
  "forms": [
    "-n",
    "siskon",
    "äidin",
    "veljen"
  ],
  "relatedConceptIds": [],
  "referenceBlocks": [
    {
      "kind": "text",
      "text": {
        "en": "To identify the possessor in these phrases, choose the genitive stem and add -n. Sisko keeps its stem; äiti changes t to d; veli uses velje-. Put the possessor before the noun: siskon nimi.",
        "fi": "Ilmaise omistaja näissä ilmauksissa valitsemalla genetiivivartalo ja lisäämällä -n. Sisko säilyttää vartalonsa, äiti vaihtaa t:n d:ksi ja veli käyttää vartaloa velje-. Sijoita omistaja substantiivin eteen: siskon nimi.",
        "sv": "Identifiera ägaren i dessa uttryck genom att välja genitivstammen och lägga till -n. Sisko behåller stammen, äiti växlar t till d och veli använder velje-. Sätt ägaren före substantivet: siskon nimi."
      }
    },
    {
      "kind": "word_transformation",
      "original": "sisko",
      "result": "siskon",
      "segments": [
        {
          "text": "sisko"
        },
        {
          "text": "n",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "sister",
        "fi": "sisko",
        "sv": "syster"
      },
      "resultMeaning": {
        "en": "sister's",
        "fi": "siskon",
        "sv": "systerns"
      }
    },
    {
      "kind": "word_transformation",
      "original": "äiti",
      "result": "äidin",
      "segments": [
        {
          "text": "äidi",
          "emphasis": "stem"
        },
        {
          "text": "n",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "mother",
        "fi": "äiti",
        "sv": "mor"
      },
      "resultMeaning": {
        "en": "mother's",
        "fi": "äidin",
        "sv": "moderns"
      },
      "stemChange": {
        "en": "t → d",
        "fi": "t → d",
        "sv": "t → d"
      }
    },
    {
      "kind": "word_transformation",
      "original": "veli",
      "result": "veljen",
      "segments": [
        {
          "text": "velje",
          "emphasis": "stem"
        },
        {
          "text": "n",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "brother",
        "fi": "veli",
        "sv": "bror"
      },
      "resultMeaning": {
        "en": "brother's",
        "fi": "veljen",
        "sv": "broderns"
      },
      "stemChange": {
        "en": "veli → velje-",
        "fi": "veli → velje-",
        "sv": "veli → velje-"
      }
    }
  ],
  "commonMistakes": [],
  "teaching": [
    {
      "stepId": "step.people-and-descriptions.whose-and-with-whom.nouns-genitives",
      "blocks": [
        {
          "kind": "text",
          "text": {
            "en": "To identify the possessor in these phrases, choose the genitive stem and add -n. Sisko keeps its stem; äiti changes t to d; veli uses velje-. Put the possessor before the noun: siskon nimi.",
            "fi": "Ilmaise omistaja näissä ilmauksissa valitsemalla genetiivivartalo ja lisäämällä -n. Sisko säilyttää vartalonsa, äiti vaihtaa t:n d:ksi ja veli käyttää vartaloa velje-. Sijoita omistaja substantiivin eteen: siskon nimi.",
            "sv": "Identifiera ägaren i dessa uttryck genom att välja genitivstammen och lägga till -n. Sisko behåller stammen, äiti växlar t till d och veli använder velje-. Sätt ägaren före substantivet: siskon nimi."
          }
        },
        {
          "kind": "word_transformation",
          "original": "sisko",
          "result": "siskon",
          "segments": [
            {
              "text": "sisko"
            },
            {
              "text": "n",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "sister",
            "fi": "sisko",
            "sv": "syster"
          },
          "resultMeaning": {
            "en": "sister's",
            "fi": "siskon",
            "sv": "systerns"
          }
        },
        {
          "kind": "word_transformation",
          "original": "äiti",
          "result": "äidin",
          "segments": [
            {
              "text": "äidi",
              "emphasis": "stem"
            },
            {
              "text": "n",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "mother",
            "fi": "äiti",
            "sv": "mor"
          },
          "resultMeaning": {
            "en": "mother's",
            "fi": "äidin",
            "sv": "moderns"
          },
          "stemChange": {
            "en": "t → d",
            "fi": "t → d",
            "sv": "t → d"
          }
        },
        {
          "kind": "word_transformation",
          "original": "veli",
          "result": "veljen",
          "segments": [
            {
              "text": "velje",
              "emphasis": "stem"
            },
            {
              "text": "n",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "brother",
            "fi": "veli",
            "sv": "bror"
          },
          "resultMeaning": {
            "en": "brother's",
            "fi": "veljen",
            "sv": "broderns"
          },
          "stemChange": {
            "en": "veli → velje-",
            "fi": "veli → velje-",
            "sv": "veli → velje-"
          }
        }
      ]
    }
  ],
  "assistance": []
},
{
  "language": "fi",
  "conceptId": "grammar.people.possession-positive",
  "title": {
    "en": "Build a possession sentence",
    "fi": "Muodosta omistuslause",
    "sv": "Bygg en ägandesats"
  },
  "terminology": {
    "en": "Affirmative possession",
    "fi": "Myönteinen omistuslause",
    "sv": "Jakande ägandekonstruktion"
  },
  "description": {
    "en": "Use the possessor form minulla or sinulla, then on, then the thing possessed. The verb remains on in these sentences: do not conjugate it as olen or olet. Learn minu- and sinu- as the stems of these pronoun forms.",
    "fi": "Käytä omistajan muotoa minulla tai sinulla, sitten sanaa on ja lopuksi omistettavaa asiaa. Verbi pysyy näissä lauseissa muodossa on: älä käytä muotoja olen tai olet. Opettele minu- ja sinu- näiden pronominimuotojen vartaloina.",
    "sv": "Använd ägarformen minulla eller sinulla, sedan on och till sist det som ägs. Verbet förblir on i dessa satser: använd inte olen eller olet. Lär dig minu- och sinu- som stammar i dessa pronomenformer."
  },
  "category": "sentence_structure",
  "aliases": {
    "en": [
      "Build a possession sentence",
      "Affirmative possession"
    ],
    "fi": [
      "Muodosta omistuslause",
      "Myönteinen omistuslause"
    ],
    "sv": [
      "Bygg en ägandesats",
      "Jakande ägandekonstruktion"
    ]
  },
  "forms": [
    "minulla on",
    "sinulla on"
  ],
  "relatedConceptIds": [
    "grammar.people.possession-negative"
  ],
  "referenceBlocks": [
    {
      "kind": "text",
      "text": {
        "en": "Use the possessor form minulla or sinulla, then on, then the thing possessed. The verb remains on in these sentences: do not conjugate it as olen or olet. Learn minu- and sinu- as the stems of these pronoun forms.",
        "fi": "Käytä omistajan muotoa minulla tai sinulla, sitten sanaa on ja lopuksi omistettavaa asiaa. Verbi pysyy näissä lauseissa muodossa on: älä käytä muotoja olen tai olet. Opettele minu- ja sinu- näiden pronominimuotojen vartaloina.",
        "sv": "Använd ägarformen minulla eller sinulla, sedan on och till sist det som ägs. Verbet förblir on i dessa satser: använd inte olen eller olet. Lär dig minu- och sinu- som stammar i dessa pronomenformer."
      }
    },
    {
      "kind": "example",
      "text": "Minulla on sisko.",
      "translation": {
        "en": "I have a sister.",
        "fi": "Minulla on sisko.",
        "sv": "Jag har en syster."
      }
    },
    {
      "kind": "example",
      "text": "Sinulla on veli.",
      "translation": {
        "en": "You have a brother.",
        "fi": "Sinulla on veli.",
        "sv": "Du har en bror."
      }
    }
  ],
  "commonMistakes": [],
  "teaching": [
    {
      "stepId": "step.people-and-descriptions.people-close-to-you.positive-grammar",
      "blocks": [
        {
          "kind": "text",
          "text": {
            "en": "Use the possessor form minulla or sinulla, then on, then the thing possessed. The verb remains on in these sentences: do not conjugate it as olen or olet. Learn minu- and sinu- as the stems of these pronoun forms.",
            "fi": "Käytä omistajan muotoa minulla tai sinulla, sitten sanaa on ja lopuksi omistettavaa asiaa. Verbi pysyy näissä lauseissa muodossa on: älä käytä muotoja olen tai olet. Opettele minu- ja sinu- näiden pronominimuotojen vartaloina.",
            "sv": "Använd ägarformen minulla eller sinulla, sedan on och till sist det som ägs. Verbet förblir on i dessa satser: använd inte olen eller olet. Lär dig minu- och sinu- som stammar i dessa pronomenformer."
          }
        },
        {
          "kind": "example",
          "text": "Minulla on sisko.",
          "translation": {
            "en": "I have a sister.",
            "fi": "Minulla on sisko.",
            "sv": "Jag har en syster."
          }
        },
        {
          "kind": "example",
          "text": "Sinulla on veli.",
          "translation": {
            "en": "You have a brother.",
            "fi": "Sinulla on veli.",
            "sv": "Du har en bror."
          }
        }
      ]
    }
  ],
  "assistance": []
},
{
  "language": "fi",
  "conceptId": "grammar.getting-around.location-source",
  "title": {
    "en": "From inside a place",
    "fi": "Paikan sisältä",
    "sv": "Från en plats"
  },
  "terminology": {
    "en": "Elative",
    "fi": "Elatiivi",
    "sv": "Elativ"
  },
  "description": {
    "en": "For these interior source forms, use the appropriate stem plus -sta or -stä. The source and location forms often share the same stem: kaupa- in kaupasta and kaupassa. The destination kauppaan has a different grade.",
    "fi": "Näissä sisäpaikallissijan lähtömuodoissa käytä sopivaa vartaloa ja päätettä -sta tai -stä. Lähtö- ja olomuodossa on usein sama vartalo: kaupa- sanoissa kaupasta ja kaupassa. Tulomuodossa kauppaan on eri aste.",
    "sv": "I dessa inre källformer använder du rätt stam och -sta eller -stä. Käll- och platsformen har ofta samma stam: kaupa- i kaupasta och kaupassa. Målformen kauppaan har ett annat stadium."
  },
  "category": "nouns_cases",
  "aliases": {
    "en": [
      "From inside a place",
      "Elative"
    ],
    "fi": [
      "Paikan sisältä",
      "Elatiivi"
    ],
    "sv": [
      "Från en plats",
      "Elativ"
    ]
  },
  "forms": [
    "-sta",
    "-stä"
  ],
  "relatedConceptIds": [
    "grammar.inessive-ssa-ssa",
    "grammar.fi-ext-housing.inner-triplets"
  ],
  "referenceBlocks": [
    {
      "kind": "text",
      "text": {
        "en": "For these interior source forms, use the appropriate stem plus -sta or -stä. The source and location forms often share the same stem: kaupa- in kaupasta and kaupassa. The destination kauppaan has a different grade.",
        "fi": "Näissä sisäpaikallissijan lähtömuodoissa käytä sopivaa vartaloa ja päätettä -sta tai -stä. Lähtö- ja olomuodossa on usein sama vartalo: kaupa- sanoissa kaupasta ja kaupassa. Tulomuodossa kauppaan on eri aste.",
        "sv": "I dessa inre källformer använder du rätt stam och -sta eller -stä. Käll- och platsformen har ofta samma stam: kaupa- i kaupasta och kaupassa. Målformen kauppaan har ett annat stadium."
      }
    },
    {
      "kind": "word_transformation",
      "original": "talo",
      "result": "talosta",
      "segments": [
        {
          "text": "talo"
        },
        {
          "text": "sta",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "house",
        "fi": "talo",
        "sv": "hus"
      },
      "resultMeaning": {
        "en": "from the house",
        "fi": "talosta",
        "sv": "från huset"
      }
    },
    {
      "kind": "word_transformation",
      "original": "kauppa",
      "result": "kaupasta",
      "segments": [
        {
          "text": "kaupa",
          "emphasis": "stem"
        },
        {
          "text": "sta",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "shop",
        "fi": "kauppa",
        "sv": "butik"
      },
      "resultMeaning": {
        "en": "from the shop",
        "fi": "kaupasta",
        "sv": "från butiken"
      },
      "stemChange": {
        "en": "pp → p",
        "fi": "pp → p",
        "sv": "pp → p"
      }
    }
  ],
  "commonMistakes": [],
  "teaching": [
    {
      "stepId": "step.getting-around.from-there-by-bus.source-forms",
      "blocks": [
        {
          "kind": "text",
          "text": {
            "en": "For these interior source forms, use the appropriate stem plus -sta or -stä. The source and location forms often share the same stem: kaupa- in kaupasta and kaupassa. The destination kauppaan has a different grade.",
            "fi": "Näissä sisäpaikallissijan lähtömuodoissa käytä sopivaa vartaloa ja päätettä -sta tai -stä. Lähtö- ja olomuodossa on usein sama vartalo: kaupa- sanoissa kaupasta ja kaupassa. Tulomuodossa kauppaan on eri aste.",
            "sv": "I dessa inre källformer använder du rätt stam och -sta eller -stä. Käll- och platsformen har ofta samma stam: kaupa- i kaupasta och kaupassa. Målformen kauppaan har ett annat stadium."
          }
        },
        {
          "kind": "word_transformation",
          "original": "talo",
          "result": "talosta",
          "segments": [
            {
              "text": "talo"
            },
            {
              "text": "sta",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "house",
            "fi": "talo",
            "sv": "hus"
          },
          "resultMeaning": {
            "en": "from the house",
            "fi": "talosta",
            "sv": "från huset"
          }
        },
        {
          "kind": "word_transformation",
          "original": "kauppa",
          "result": "kaupasta",
          "segments": [
            {
              "text": "kaupa",
              "emphasis": "stem"
            },
            {
              "text": "sta",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "shop",
            "fi": "kauppa",
            "sv": "butik"
          },
          "resultMeaning": {
            "en": "from the shop",
            "fi": "kaupasta",
            "sv": "från butiken"
          },
          "stemChange": {
            "en": "pp → p",
            "fi": "pp → p",
            "sv": "pp → p"
          }
        }
      ]
    }
  ],
  "assistance": []
},
{
  "language": "fi",
  "conceptId": "grammar.fi-ext-verbs.present-person",
  "title": {
    "en": "Build present-tense forms",
    "fi": "Muodosta preesensmuotoja",
    "sv": "Bilda presensformer"
  },
  "terminology": {
    "en": "Present-tense personal endings",
    "fi": "Preesensin persoonapäätteet",
    "sv": "Personändelser i presens"
  },
  "description": {
    "en": "Start with puhua → puhu-. Add -n for minä, -t for sinä, -mme for me, -tte for te and -vat for he. For hän, the short final stem vowel doubles in this pattern: puhuu. Other stems can behave differently.",
    "fi": "Aloita muodosta puhua → puhu-. Lisää -n (minä), -t (sinä), -mme (me), -tte (te) ja -vat (he). Hän-muodossa vartalon lyhyt loppuvokaali pitenee tässä mallissa: puhuu. Muut vartalot voivat käyttäytyä eri tavoin.",
    "sv": "Börja med puhua → puhu-. Lägg till -n för minä, -t för sinä, -mme för me, -tte för te och -vat för he. För hän fördubblas den korta slutvokalen i detta mönster: puhuu. Andra stammar kan fungera annorlunda."
  },
  "category": "verbs",
  "aliases": {
    "en": [
      "Build present-tense forms",
      "Present-tense personal endings"
    ],
    "fi": [
      "Muodosta preesensmuotoja",
      "Preesensin persoonapäätteet"
    ],
    "sv": [
      "Bilda presensformer",
      "Personändelser i presens"
    ]
  },
  "forms": [
    "-n",
    "-t",
    "-mme",
    "-tte",
    "-vat/-vät"
  ],
  "relatedConceptIds": [
    "grammar.verb-type-1-preview"
  ],
  "referenceBlocks": [
    {
      "kind": "text",
      "text": {
        "en": "Start with puhua → puhu-. Add -n for minä, -t for sinä, -mme for me, -tte for te and -vat for he. For hän, the short final stem vowel doubles in this pattern: puhuu. Other stems can behave differently.",
        "fi": "Aloita muodosta puhua → puhu-. Lisää -n (minä), -t (sinä), -mme (me), -tte (te) ja -vat (he). Hän-muodossa vartalon lyhyt loppuvokaali pitenee tässä mallissa: puhuu. Muut vartalot voivat käyttäytyä eri tavoin.",
        "sv": "Börja med puhua → puhu-. Lägg till -n för minä, -t för sinä, -mme för me, -tte för te och -vat för he. För hän fördubblas den korta slutvokalen i detta mönster: puhuu. Andra stammar kan fungera annorlunda."
      }
    },
    {
      "kind": "word_transformation",
      "original": "puhua",
      "result": "puhut",
      "segments": [
        {
          "text": "puhu"
        },
        {
          "text": "t",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "to speak",
        "fi": "puhua",
        "sv": "att tala"
      },
      "resultMeaning": {
        "en": "you speak",
        "fi": "puhut",
        "sv": "du talar"
      }
    },
    {
      "kind": "word_transformation",
      "original": "puhua",
      "result": "puhumme",
      "segments": [
        {
          "text": "puhu"
        },
        {
          "text": "mme",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "to speak",
        "fi": "puhua",
        "sv": "att tala"
      },
      "resultMeaning": {
        "en": "we speak",
        "fi": "puhumme",
        "sv": "vi talar"
      }
    },
    {
      "kind": "word_transformation",
      "original": "puhua",
      "result": "puhuu",
      "segments": [
        {
          "text": "puhu"
        },
        {
          "text": "u",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "to speak",
        "fi": "puhua",
        "sv": "att tala"
      },
      "resultMeaning": {
        "en": "he/she speaks",
        "fi": "puhuu",
        "sv": "han/hon talar"
      }
    }
  ],
  "commonMistakes": [],
  "teaching": [
    {
      "stepId": "step.fi-ext-verbs.routine-endings.actor-and-stem",
      "blocks": [
        {
          "kind": "text",
          "text": {
            "en": "Start with puhua → puhu-. Add -n for minä, -t for sinä, -mme for me, -tte for te and -vat for he. For hän, the short final stem vowel doubles in this pattern: puhuu. Other stems can behave differently.",
            "fi": "Aloita muodosta puhua → puhu-. Lisää -n (minä), -t (sinä), -mme (me), -tte (te) ja -vat (he). Hän-muodossa vartalon lyhyt loppuvokaali pitenee tässä mallissa: puhuu. Muut vartalot voivat käyttäytyä eri tavoin.",
            "sv": "Börja med puhua → puhu-. Lägg till -n för minä, -t för sinä, -mme för me, -tte för te och -vat för he. För hän fördubblas den korta slutvokalen i detta mönster: puhuu. Andra stammar kan fungera annorlunda."
          }
        },
        {
          "kind": "word_transformation",
          "original": "puhua",
          "result": "puhut",
          "segments": [
            {
              "text": "puhu"
            },
            {
              "text": "t",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "to speak",
            "fi": "puhua",
            "sv": "att tala"
          },
          "resultMeaning": {
            "en": "you speak",
            "fi": "puhut",
            "sv": "du talar"
          }
        },
        {
          "kind": "word_transformation",
          "original": "puhua",
          "result": "puhumme",
          "segments": [
            {
              "text": "puhu"
            },
            {
              "text": "mme",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "to speak",
            "fi": "puhua",
            "sv": "att tala"
          },
          "resultMeaning": {
            "en": "we speak",
            "fi": "puhumme",
            "sv": "vi talar"
          }
        },
        {
          "kind": "word_transformation",
          "original": "puhua",
          "result": "puhuu",
          "segments": [
            {
              "text": "puhu"
            },
            {
              "text": "u",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "to speak",
            "fi": "puhua",
            "sv": "att tala"
          },
          "resultMeaning": {
            "en": "he/she speaks",
            "fi": "puhuu",
            "sv": "han/hon talar"
          }
        }
      ]
    }
  ],
  "assistance": []
},
{
  "language": "fi",
  "conceptId": "grammar.fi-ext-verbs.present-negatives",
  "title": {
    "en": "Build a negative verb phrase",
    "fi": "Muodosta kielteinen verbimuoto",
    "sv": "Bygg en nekad verbfras"
  },
  "terminology": {
    "en": "Present-tense negation",
    "fi": "Preesensin kielto",
    "sv": "Negation i presens"
  },
  "description": {
    "en": "Choose the negative verb for the person, then the negative main-verb form. In en ota, et ota, ei ota and emme ota, ota stays unchanged. For ottaa the weak stem has one t. Do not simply put ei before every affirmative verb.",
    "fi": "Valitse persoonan mukainen kieltoverbi ja sitten pääverbin kieltomuoto. Muodoissa en ota, et ota, ei ota ja emme ota sana ota pysyy samana. Ottaa-verbin heikossa vartalossa on yksi t. Älä vain lisää sanaa ei jokaisen myönteisen verbin eteen.",
    "sv": "Välj negationsverbet efter person och sedan huvudverbets negationsform. I en ota, et ota, ei ota och emme ota är ota oförändrat. Ottaa har ett t i den svaga stammen. Sätt inte bara ei framför varje jakande verb."
  },
  "category": "verbs",
  "aliases": {
    "en": [
      "Build a negative verb phrase",
      "Present-tense negation"
    ],
    "fi": [
      "Muodosta kielteinen verbimuoto",
      "Preesensin kielto"
    ],
    "sv": [
      "Bygg en nekad verbfras",
      "Negation i presens"
    ]
  },
  "forms": [
    "en",
    "et",
    "ei",
    "emme"
  ],
  "relatedConceptIds": [
    "grammar.negative-en",
    "grammar.fi-ext-verbs.present-person"
  ],
  "referenceBlocks": [
    {
      "kind": "text",
      "text": {
        "en": "Choose the negative verb for the person, then the negative main-verb form. In en ota, et ota, ei ota and emme ota, ota stays unchanged. For ottaa the weak stem has one t. Do not simply put ei before every affirmative verb.",
        "fi": "Valitse persoonan mukainen kieltoverbi ja sitten pääverbin kieltomuoto. Muodoissa en ota, et ota, ei ota ja emme ota sana ota pysyy samana. Ottaa-verbin heikossa vartalossa on yksi t. Älä vain lisää sanaa ei jokaisen myönteisen verbin eteen.",
        "sv": "Välj negationsverbet efter person och sedan huvudverbets negationsform. I en ota, et ota, ei ota och emme ota är ota oförändrat. Ottaa har ett t i den svaga stammen. Sätt inte bara ei framför varje jakande verb."
      }
    },
    {
      "kind": "example",
      "text": "En ota kahvia.",
      "translation": {
        "en": "I don't take coffee.",
        "fi": "En ota kahvia.",
        "sv": "Jag tar inte kaffe."
      }
    },
    {
      "kind": "example",
      "text": "Emme ota kahvia.",
      "translation": {
        "en": "We don't take coffee.",
        "fi": "Emme ota kahvia.",
        "sv": "Vi tar inte kaffe."
      }
    }
  ],
  "commonMistakes": [
    {
      "incorrect": "en otan",
      "correct": "en ota",
      "explanation": {
        "en": "The person is marked on en, not on ota.",
        "fi": "Persoona näkyy sanassa en, ei sanassa ota.",
        "sv": "Personen markeras i en, inte i ota."
      }
    }
  ],
  "teaching": [
    {
      "stepId": "step.fi-ext-verbs.ask-and-negate.negative-and-question",
      "blocks": [
        {
          "kind": "text",
          "text": {
            "en": "Choose the negative verb for the person, then the negative main-verb form. In en ota, et ota, ei ota and emme ota, ota stays unchanged. For ottaa the weak stem has one t. Do not simply put ei before every affirmative verb.",
            "fi": "Valitse persoonan mukainen kieltoverbi ja sitten pääverbin kieltomuoto. Muodoissa en ota, et ota, ei ota ja emme ota sana ota pysyy samana. Ottaa-verbin heikossa vartalossa on yksi t. Älä vain lisää sanaa ei jokaisen myönteisen verbin eteen.",
            "sv": "Välj negationsverbet efter person och sedan huvudverbets negationsform. I en ota, et ota, ei ota och emme ota är ota oförändrat. Ottaa har ett t i den svaga stammen. Sätt inte bara ei framför varje jakande verb."
          }
        },
        {
          "kind": "example",
          "text": "En ota kahvia.",
          "translation": {
            "en": "I don't take coffee.",
            "fi": "En ota kahvia.",
            "sv": "Jag tar inte kaffe."
          }
        },
        {
          "kind": "example",
          "text": "Emme ota kahvia.",
          "translation": {
            "en": "We don't take coffee.",
            "fi": "Emme ota kahvia.",
            "sv": "Vi tar inte kaffe."
          }
        }
      ]
    }
  ],
  "assistance": []
},
{
  "language": "fi",
  "conceptId": "grammar.fi-ext-verbs.type-four",
  "title": {
    "en": "Build type 4 verbs",
    "fi": "Muodosta tyypin 4 verbejä",
    "sv": "Böj verb av typ 4"
  },
  "terminology": {
    "en": "Verb type 4",
    "fi": "Verbityyppi 4",
    "sv": "Verbtyp 4"
  },
  "description": {
    "en": "For the taught type 4 verbs, replace the infinitive -ta with -a to obtain the present stem: siivota → siivoa-, haluta → halua-. Add the personal ending. Other verbs of this type may also change consonants.",
    "fi": "Näissä tyypin 4 verbeissä korvaa infinitiivin -ta vokaalilla -a, jolloin saat preesensvartalon: siivota → siivoa-, haluta → halua-. Lisää persoonapääte. Muissa tämän tyypin verbeissä myös konsonantit voivat muuttua.",
    "sv": "I dessa verb av typ 4 ersätter du infinitivens -ta med -a för att få presensstammen: siivota → siivoa-, haluta → halua-. Lägg till personändelsen. Andra verb av typen kan också ändra konsonanter."
  },
  "category": "verbs",
  "aliases": {
    "en": [
      "Build type 4 verbs",
      "Verb type 4"
    ],
    "fi": [
      "Muodosta tyypin 4 verbejä",
      "Verbityyppi 4"
    ],
    "sv": [
      "Böj verb av typ 4",
      "Verbtyp 4"
    ]
  },
  "forms": [
    "siivoa-",
    "halua-"
  ],
  "relatedConceptIds": [
    "grammar.fi-ext-verbs.present-person"
  ],
  "referenceBlocks": [
    {
      "kind": "text",
      "text": {
        "en": "For the taught type 4 verbs, replace the infinitive -ta with -a to obtain the present stem: siivota → siivoa-, haluta → halua-. Add the personal ending. Other verbs of this type may also change consonants.",
        "fi": "Näissä tyypin 4 verbeissä korvaa infinitiivin -ta vokaalilla -a, jolloin saat preesensvartalon: siivota → siivoa-, haluta → halua-. Lisää persoonapääte. Muissa tämän tyypin verbeissä myös konsonantit voivat muuttua.",
        "sv": "I dessa verb av typ 4 ersätter du infinitivens -ta med -a för att få presensstammen: siivota → siivoa-, haluta → halua-. Lägg till personändelsen. Andra verb av typen kan också ändra konsonanter."
      }
    },
    {
      "kind": "word_transformation",
      "original": "siivota",
      "result": "siivoan",
      "segments": [
        {
          "text": "siivoa",
          "emphasis": "stem"
        },
        {
          "text": "n",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "to clean",
        "fi": "siivota",
        "sv": "att städa"
      },
      "resultMeaning": {
        "en": "I clean",
        "fi": "siivoan",
        "sv": "jag städar"
      },
      "stemChange": {
        "en": "-ta → -a",
        "fi": "-ta → -a",
        "sv": "-ta → -a"
      }
    },
    {
      "kind": "word_transformation",
      "original": "haluta",
      "result": "haluat",
      "segments": [
        {
          "text": "halua",
          "emphasis": "stem"
        },
        {
          "text": "t",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "to want",
        "fi": "haluta",
        "sv": "att vilja"
      },
      "resultMeaning": {
        "en": "you want",
        "fi": "haluat",
        "sv": "du vill"
      },
      "stemChange": {
        "en": "-ta → -a",
        "fi": "-ta → -a",
        "sv": "-ta → -a"
      }
    }
  ],
  "commonMistakes": [],
  "teaching": [
    {
      "stepId": "step.fi-ext-verbs.check-a-shared-routine.type-four-first",
      "blocks": [
        {
          "kind": "text",
          "text": {
            "en": "For the taught type 4 verbs, replace the infinitive -ta with -a to obtain the present stem: siivota → siivoa-, haluta → halua-. Add the personal ending. Other verbs of this type may also change consonants.",
            "fi": "Näissä tyypin 4 verbeissä korvaa infinitiivin -ta vokaalilla -a, jolloin saat preesensvartalon: siivota → siivoa-, haluta → halua-. Lisää persoonapääte. Muissa tämän tyypin verbeissä myös konsonantit voivat muuttua.",
            "sv": "I dessa verb av typ 4 ersätter du infinitivens -ta med -a för att få presensstammen: siivota → siivoa-, haluta → halua-. Lägg till personändelsen. Andra verb av typen kan också ändra konsonanter."
          }
        },
        {
          "kind": "word_transformation",
          "original": "siivota",
          "result": "siivoan",
          "segments": [
            {
              "text": "siivoa",
              "emphasis": "stem"
            },
            {
              "text": "n",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "to clean",
            "fi": "siivota",
            "sv": "att städa"
          },
          "resultMeaning": {
            "en": "I clean",
            "fi": "siivoan",
            "sv": "jag städar"
          },
          "stemChange": {
            "en": "-ta → -a",
            "fi": "-ta → -a",
            "sv": "-ta → -a"
          }
        },
        {
          "kind": "word_transformation",
          "original": "haluta",
          "result": "haluat",
          "segments": [
            {
              "text": "halua",
              "emphasis": "stem"
            },
            {
              "text": "t",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "to want",
            "fi": "haluta",
            "sv": "att vilja"
          },
          "resultMeaning": {
            "en": "you want",
            "fi": "haluat",
            "sv": "du vill"
          },
          "stemChange": {
            "en": "-ta → -a",
            "fi": "-ta → -a",
            "sv": "-ta → -a"
          }
        }
      ]
    }
  ],
  "assistance": []
},
{
  "language": "fi",
  "conceptId": "grammar.fi-ext-verbs.type-five",
  "title": {
    "en": "Build type 5 verbs",
    "fi": "Muodosta tyypin 5 verbejä",
    "sv": "Böj verb av typ 5"
  },
  "terminology": {
    "en": "Verb type 5",
    "fi": "Verbityyppi 5",
    "sv": "Verbtyp 5"
  },
  "description": {
    "en": "The taught type 5 infinitives end in -ita. Replace that ending with -itse- to form the present stem. Add -n or -t; the hän form lengthens the final e in these examples.",
    "fi": "Opitut tyypin 5 infinitiivit päättyvät -ita. Korvaa loppu muodolla -itse-, niin saat preesensvartalon. Lisää -n tai -t; hän-muodossa loppu-e pitenee näissä esimerkeissä.",
    "sv": "De inlärda infinitiverna av typ 5 slutar på -ita. Ersätt slutet med -itse- för presensstammen. Lägg till -n eller -t; i hän-formen förlängs sista e i dessa exempel."
  },
  "category": "verbs",
  "aliases": {
    "en": [
      "Build type 5 verbs",
      "Verb type 5"
    ],
    "fi": [
      "Muodosta tyypin 5 verbejä",
      "Verbityyppi 5"
    ],
    "sv": [
      "Böj verb av typ 5",
      "Verbtyp 5"
    ]
  },
  "forms": [
    "valitse-",
    "tarvitse-"
  ],
  "relatedConceptIds": [
    "grammar.fi-ext-verbs.type-four"
  ],
  "referenceBlocks": [
    {
      "kind": "text",
      "text": {
        "en": "The taught type 5 infinitives end in -ita. Replace that ending with -itse- to form the present stem. Add -n or -t; the hän form lengthens the final e in these examples.",
        "fi": "Opitut tyypin 5 infinitiivit päättyvät -ita. Korvaa loppu muodolla -itse-, niin saat preesensvartalon. Lisää -n tai -t; hän-muodossa loppu-e pitenee näissä esimerkeissä.",
        "sv": "De inlärda infinitiverna av typ 5 slutar på -ita. Ersätt slutet med -itse- för presensstammen. Lägg till -n eller -t; i hän-formen förlängs sista e i dessa exempel."
      }
    },
    {
      "kind": "word_transformation",
      "original": "valita",
      "result": "valitsen",
      "segments": [
        {
          "text": "valitse",
          "emphasis": "stem"
        },
        {
          "text": "n",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "to choose",
        "fi": "valita",
        "sv": "att välja"
      },
      "resultMeaning": {
        "en": "I choose",
        "fi": "valitsen",
        "sv": "jag väljer"
      },
      "stemChange": {
        "en": "-ita → -itse-",
        "fi": "-ita → -itse-",
        "sv": "-ita → -itse-"
      }
    },
    {
      "kind": "word_transformation",
      "original": "tarvita",
      "result": "tarvitsee",
      "segments": [
        {
          "text": "tarvitse",
          "emphasis": "stem"
        },
        {
          "text": "e",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "to need",
        "fi": "tarvita",
        "sv": "att behöva"
      },
      "resultMeaning": {
        "en": "he/she needs",
        "fi": "tarvitsee",
        "sv": "han/hon behöver"
      },
      "stemChange": {
        "en": "-ita → -itse-",
        "fi": "-ita → -itse-",
        "sv": "-ita → -itse-"
      }
    }
  ],
  "commonMistakes": [],
  "teaching": [
    {
      "stepId": "step.fi-ext-verbs.check-a-shared-routine.type-five-second",
      "blocks": [
        {
          "kind": "text",
          "text": {
            "en": "The taught type 5 infinitives end in -ita. Replace that ending with -itse- to form the present stem. Add -n or -t; the hän form lengthens the final e in these examples.",
            "fi": "Opitut tyypin 5 infinitiivit päättyvät -ita. Korvaa loppu muodolla -itse-, niin saat preesensvartalon. Lisää -n tai -t; hän-muodossa loppu-e pitenee näissä esimerkeissä.",
            "sv": "De inlärda infinitiverna av typ 5 slutar på -ita. Ersätt slutet med -itse- för presensstammen. Lägg till -n eller -t; i hän-formen förlängs sista e i dessa exempel."
          }
        },
        {
          "kind": "word_transformation",
          "original": "valita",
          "result": "valitsen",
          "segments": [
            {
              "text": "valitse",
              "emphasis": "stem"
            },
            {
              "text": "n",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "to choose",
            "fi": "valita",
            "sv": "att välja"
          },
          "resultMeaning": {
            "en": "I choose",
            "fi": "valitsen",
            "sv": "jag väljer"
          },
          "stemChange": {
            "en": "-ita → -itse-",
            "fi": "-ita → -itse-",
            "sv": "-ita → -itse-"
          }
        },
        {
          "kind": "word_transformation",
          "original": "tarvita",
          "result": "tarvitsee",
          "segments": [
            {
              "text": "tarvitse",
              "emphasis": "stem"
            },
            {
              "text": "e",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "to need",
            "fi": "tarvita",
            "sv": "att behöva"
          },
          "resultMeaning": {
            "en": "he/she needs",
            "fi": "tarvitsee",
            "sv": "han/hon behöver"
          },
          "stemChange": {
            "en": "-ita → -itse-",
            "fi": "-ita → -itse-",
            "sv": "-ita → -itse-"
          }
        }
      ]
    }
  ],
  "assistance": []
},
{
  "language": "fi",
  "conceptId": "grammar.fi-ext-housing.outer-triplets",
  "title": {
    "en": "At, from and to a place",
    "fi": "Paikalla, paikalta ja paikalle",
    "sv": "Vid, från och till en plats"
  },
  "terminology": {
    "en": "External local cases",
    "fi": "Ulkopaikallissijat",
    "sv": "Yttre lokalkasus"
  },
  "description": {
    "en": "For asema, keep the stem asema-. Use -lla for where, -lta for from where and -lle for to where. With pysäkki the stem is pysäki- in these forms and the vowel harmony variants are -llä and -ltä. Learn which places use the external set; it is not just about being outdoors.",
    "fi": "Asema-sanassa vartalo on asema-. Käytä päätettä -lla (missä), -lta (mistä) ja -lle (minne). Pysäkki-sanassa vartalo on näissä muodoissa pysäki- ja vokaalisoinnun mukaiset päätteet -llä ja -ltä. Opettele, mitkä paikat käyttävät ulkopaikallissijoja; kyse ei ole vain ulkona olemisesta.",
    "sv": "För asema behåller du stammen asema-. Använd -lla för var, -lta för varifrån och -lle för vart. Pysäkki har stammen pysäki- i dessa former och vokalharmonins varianter -llä och -ltä. Lär dig vilka platser som använder yttre lokalkasus; det handlar inte bara om att vara utomhus."
  },
  "category": "nouns_cases",
  "aliases": {
    "en": [
      "At, from and to a place",
      "External local cases"
    ],
    "fi": [
      "Paikalla, paikalta ja paikalle",
      "Ulkopaikallissijat"
    ],
    "sv": [
      "Vid, från och till en plats",
      "Yttre lokalkasus"
    ]
  },
  "forms": [
    "-lla/-llä",
    "-lta/-ltä",
    "-lle"
  ],
  "relatedConceptIds": [
    "grammar.fi-ext-housing.inner-triplets"
  ],
  "referenceBlocks": [
    {
      "kind": "text",
      "text": {
        "en": "For asema, keep the stem asema-. Use -lla for where, -lta for from where and -lle for to where. With pysäkki the stem is pysäki- in these forms and the vowel harmony variants are -llä and -ltä. Learn which places use the external set; it is not just about being outdoors.",
        "fi": "Asema-sanassa vartalo on asema-. Käytä päätettä -lla (missä), -lta (mistä) ja -lle (minne). Pysäkki-sanassa vartalo on näissä muodoissa pysäki- ja vokaalisoinnun mukaiset päätteet -llä ja -ltä. Opettele, mitkä paikat käyttävät ulkopaikallissijoja; kyse ei ole vain ulkona olemisesta.",
        "sv": "För asema behåller du stammen asema-. Använd -lla för var, -lta för varifrån och -lle för vart. Pysäkki har stammen pysäki- i dessa former och vokalharmonins varianter -llä och -ltä. Lär dig vilka platser som använder yttre lokalkasus; det handlar inte bara om att vara utomhus."
      }
    },
    {
      "kind": "word_transformation",
      "original": "asema",
      "result": "asemalla",
      "segments": [
        {
          "text": "asema"
        },
        {
          "text": "lla",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "station",
        "fi": "asema",
        "sv": "station"
      },
      "resultMeaning": {
        "en": "at the station",
        "fi": "asemalla",
        "sv": "vid stationen"
      }
    },
    {
      "kind": "word_transformation",
      "original": "asema",
      "result": "asemalta",
      "segments": [
        {
          "text": "asema"
        },
        {
          "text": "lta",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "station",
        "fi": "asema",
        "sv": "station"
      },
      "resultMeaning": {
        "en": "from the station",
        "fi": "asemalta",
        "sv": "från stationen"
      }
    },
    {
      "kind": "word_transformation",
      "original": "asema",
      "result": "asemalle",
      "segments": [
        {
          "text": "asema"
        },
        {
          "text": "lle",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "station",
        "fi": "asema",
        "sv": "station"
      },
      "resultMeaning": {
        "en": "to the station",
        "fi": "asemalle",
        "sv": "till stationen"
      }
    }
  ],
  "commonMistakes": [],
  "teaching": [
    {
      "stepId": "step.fi-ext-housing.use-the-meeting-place.station-stop-and-door",
      "blocks": [
        {
          "kind": "text",
          "text": {
            "en": "For asema, keep the stem asema-. Use -lla for where, -lta for from where and -lle for to where. With pysäkki the stem is pysäki- in these forms and the vowel harmony variants are -llä and -ltä. Learn which places use the external set; it is not just about being outdoors.",
            "fi": "Asema-sanassa vartalo on asema-. Käytä päätettä -lla (missä), -lta (mistä) ja -lle (minne). Pysäkki-sanassa vartalo on näissä muodoissa pysäki- ja vokaalisoinnun mukaiset päätteet -llä ja -ltä. Opettele, mitkä paikat käyttävät ulkopaikallissijoja; kyse ei ole vain ulkona olemisesta.",
            "sv": "För asema behåller du stammen asema-. Använd -lla för var, -lta för varifrån och -lle för vart. Pysäkki har stammen pysäki- i dessa former och vokalharmonins varianter -llä och -ltä. Lär dig vilka platser som använder yttre lokalkasus; det handlar inte bara om att vara utomhus."
          }
        },
        {
          "kind": "word_transformation",
          "original": "asema",
          "result": "asemalla",
          "segments": [
            {
              "text": "asema"
            },
            {
              "text": "lla",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "station",
            "fi": "asema",
            "sv": "station"
          },
          "resultMeaning": {
            "en": "at the station",
            "fi": "asemalla",
            "sv": "vid stationen"
          }
        },
        {
          "kind": "word_transformation",
          "original": "asema",
          "result": "asemalta",
          "segments": [
            {
              "text": "asema"
            },
            {
              "text": "lta",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "station",
            "fi": "asema",
            "sv": "station"
          },
          "resultMeaning": {
            "en": "from the station",
            "fi": "asemalta",
            "sv": "från stationen"
          }
        },
        {
          "kind": "word_transformation",
          "original": "asema",
          "result": "asemalle",
          "segments": [
            {
              "text": "asema"
            },
            {
              "text": "lle",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "station",
            "fi": "asema",
            "sv": "station"
          },
          "resultMeaning": {
            "en": "to the station",
            "fi": "asemalle",
            "sv": "till stationen"
          }
        }
      ]
    }
  ],
  "assistance": []
},
{
  "language": "fi",
  "conceptId": "grammar.fi-ext-shopping.genitive-prices",
  "title": {
    "en": "Name the item's price",
    "fi": "Ilmaise tuotteen hinta",
    "sv": "Ange varans pris"
  },
  "terminology": {
    "en": "Genitive before a noun",
    "fi": "Genetiivi substantiivin edellä",
    "sv": "Genitiv före substantiv"
  },
  "description": {
    "en": "The price belongs to the item. Choose its genitive stem, add -n, and put hinta after it. Paita has the weak stem paida-, takki has taki-. Compare the same stems in paidat and takit.",
    "fi": "Hinta kuuluu tuotteelle. Valitse genetiivivartalo, lisää -n ja sijoita hinta sen jälkeen. Paita käyttää heikkoa vartaloa paida-, takki vartaloa taki-. Vertaa samoja vartaloita sanoissa paidat ja takit.",
    "sv": "Priset hör till varan. Välj genitivstammen, lägg till -n och sätt hinta efter den. Paita har den svaga stammen paida-, takki har taki-. Jämför samma stammar i paidat och takit."
  },
  "category": "nouns_cases",
  "aliases": {
    "en": [
      "Name the item's price",
      "Genitive before a noun"
    ],
    "fi": [
      "Ilmaise tuotteen hinta",
      "Genetiivi substantiivin edellä"
    ],
    "sv": [
      "Ange varans pris",
      "Genitiv före substantiv"
    ]
  },
  "forms": [
    "paidan",
    "takin"
  ],
  "relatedConceptIds": [
    "grammar.people.genitive-restricted"
  ],
  "referenceBlocks": [
    {
      "kind": "text",
      "text": {
        "en": "The price belongs to the item. Choose its genitive stem, add -n, and put hinta after it. Paita has the weak stem paida-, takki has taki-. Compare the same stems in paidat and takit.",
        "fi": "Hinta kuuluu tuotteelle. Valitse genetiivivartalo, lisää -n ja sijoita hinta sen jälkeen. Paita käyttää heikkoa vartaloa paida-, takki vartaloa taki-. Vertaa samoja vartaloita sanoissa paidat ja takit.",
        "sv": "Priset hör till varan. Välj genitivstammen, lägg till -n och sätt hinta efter den. Paita har den svaga stammen paida-, takki har taki-. Jämför samma stammar i paidat och takit."
      }
    },
    {
      "kind": "word_transformation",
      "original": "paita",
      "result": "paidan",
      "segments": [
        {
          "text": "paida",
          "emphasis": "stem"
        },
        {
          "text": "n",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "shirt",
        "fi": "paita",
        "sv": "skjorta"
      },
      "resultMeaning": {
        "en": "shirt's",
        "fi": "paidan",
        "sv": "skjortans"
      },
      "stemChange": {
        "en": "t → d",
        "fi": "t → d",
        "sv": "t → d"
      }
    },
    {
      "kind": "word_transformation",
      "original": "takki",
      "result": "takin",
      "segments": [
        {
          "text": "taki",
          "emphasis": "stem"
        },
        {
          "text": "n",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "coat",
        "fi": "takki",
        "sv": "jacka"
      },
      "resultMeaning": {
        "en": "coat's",
        "fi": "takin",
        "sv": "jackans"
      },
      "stemChange": {
        "en": "kk → k",
        "fi": "kk → k",
        "sv": "kk → k"
      }
    }
  ],
  "commonMistakes": [],
  "teaching": [
    {
      "stepId": "step.fi-ext-shopping.genitive-prices",
      "blocks": [
        {
          "kind": "text",
          "text": {
            "en": "The price belongs to the item. Choose its genitive stem, add -n, and put hinta after it. Paita has the weak stem paida-, takki has taki-. Compare the same stems in paidat and takit.",
            "fi": "Hinta kuuluu tuotteelle. Valitse genetiivivartalo, lisää -n ja sijoita hinta sen jälkeen. Paita käyttää heikkoa vartaloa paida-, takki vartaloa taki-. Vertaa samoja vartaloita sanoissa paidat ja takit.",
            "sv": "Priset hör till varan. Välj genitivstammen, lägg till -n och sätt hinta efter den. Paita har den svaga stammen paida-, takki har taki-. Jämför samma stammar i paidat och takit."
          }
        },
        {
          "kind": "word_transformation",
          "original": "paita",
          "result": "paidan",
          "segments": [
            {
              "text": "paida",
              "emphasis": "stem"
            },
            {
              "text": "n",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "shirt",
            "fi": "paita",
            "sv": "skjorta"
          },
          "resultMeaning": {
            "en": "shirt's",
            "fi": "paidan",
            "sv": "skjortans"
          },
          "stemChange": {
            "en": "t → d",
            "fi": "t → d",
            "sv": "t → d"
          }
        },
        {
          "kind": "word_transformation",
          "original": "takki",
          "result": "takin",
          "segments": [
            {
              "text": "taki",
              "emphasis": "stem"
            },
            {
              "text": "n",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "coat",
            "fi": "takki",
            "sv": "jacka"
          },
          "resultMeaning": {
            "en": "coat's",
            "fi": "takin",
            "sv": "jackans"
          },
          "stemChange": {
            "en": "kk → k",
            "fi": "kk → k",
            "sv": "kk → k"
          }
        }
      ]
    }
  ],
  "assistance": []
},
{
  "language": "fi",
  "conceptId": "grammar.fi-ext-visits.genitive-landmark",
  "title": {
    "en": "Locate something relative to a landmark",
    "fi": "Paikanna asia maamerkin avulla",
    "sv": "Placera något i förhållande till ett riktmärke"
  },
  "terminology": {
    "en": "Genitive with postpositions",
    "fi": "Genetiivi postpositioiden kanssa",
    "sv": "Genitiv med postpositioner"
  },
  "description": {
    "en": "For these postpositions, put the genitive form of the landmark first and the position word second. Ovi uses ove-, pöytä uses pöydä-; add -n to either stem. Then choose edessä or vieressä.",
    "fi": "Näissä postpositiorakenteissa sijoita maamerkin genetiivimuoto ensin ja paikkaa kuvaava sana toiseksi. Ovi käyttää vartaloa ove-, pöytä vartaloa pöydä-; lisää kumpaankin -n. Valitse sitten edessä tai vieressä.",
    "sv": "I dessa postpositionsuttryck sätter du riktmärkets genitiv först och lägesordet därefter. Ovi använder ove-, pöytä använder pöydä-; lägg till -n på båda. Välj sedan edessä eller vieressä."
  },
  "category": "sentence_structure",
  "aliases": {
    "en": [
      "Locate something relative to a landmark",
      "Genitive with postpositions"
    ],
    "fi": [
      "Paikanna asia maamerkin avulla",
      "Genetiivi postpositioiden kanssa"
    ],
    "sv": [
      "Placera något i förhållande till ett riktmärke",
      "Genitiv med postpositioner"
    ]
  },
  "forms": [
    "oven edessä",
    "pöydän vieressä"
  ],
  "relatedConceptIds": [
    "grammar.people.genitive-restricted"
  ],
  "referenceBlocks": [
    {
      "kind": "text",
      "text": {
        "en": "For these postpositions, put the genitive form of the landmark first and the position word second. Ovi uses ove-, pöytä uses pöydä-; add -n to either stem. Then choose edessä or vieressä.",
        "fi": "Näissä postpositiorakenteissa sijoita maamerkin genetiivimuoto ensin ja paikkaa kuvaava sana toiseksi. Ovi käyttää vartaloa ove-, pöytä vartaloa pöydä-; lisää kumpaankin -n. Valitse sitten edessä tai vieressä.",
        "sv": "I dessa postpositionsuttryck sätter du riktmärkets genitiv först och lägesordet därefter. Ovi använder ove-, pöytä använder pöydä-; lägg till -n på båda. Välj sedan edessä eller vieressä."
      }
    },
    {
      "kind": "word_transformation",
      "original": "ovi",
      "result": "oven",
      "segments": [
        {
          "text": "ove",
          "emphasis": "stem"
        },
        {
          "text": "n",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "door",
        "fi": "ovi",
        "sv": "dörr"
      },
      "resultMeaning": {
        "en": "door's",
        "fi": "oven",
        "sv": "dörrens"
      },
      "stemChange": {
        "en": "ovi → ove-",
        "fi": "ovi → ove-",
        "sv": "ovi → ove-"
      }
    },
    {
      "kind": "word_transformation",
      "original": "pöytä",
      "result": "pöydän",
      "segments": [
        {
          "text": "pöydä",
          "emphasis": "stem"
        },
        {
          "text": "n",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "table",
        "fi": "pöytä",
        "sv": "bord"
      },
      "resultMeaning": {
        "en": "table's",
        "fi": "pöydän",
        "sv": "bordets"
      },
      "stemChange": {
        "en": "t → d",
        "fi": "t → d",
        "sv": "t → d"
      }
    },
    {
      "kind": "example",
      "text": "Avain on oven edessä.",
      "translation": {
        "en": "The key is in front of the door.",
        "fi": "Avain on oven edessä.",
        "sv": "Nyckeln är framför dörren."
      }
    }
  ],
  "commonMistakes": [],
  "teaching": [
    {
      "stepId": "step.fi-ext-visits.find-place-by-landmark.landmark-first",
      "blocks": [
        {
          "kind": "text",
          "text": {
            "en": "For these postpositions, put the genitive form of the landmark first and the position word second. Ovi uses ove-, pöytä uses pöydä-; add -n to either stem. Then choose edessä or vieressä.",
            "fi": "Näissä postpositiorakenteissa sijoita maamerkin genetiivimuoto ensin ja paikkaa kuvaava sana toiseksi. Ovi käyttää vartaloa ove-, pöytä vartaloa pöydä-; lisää kumpaankin -n. Valitse sitten edessä tai vieressä.",
            "sv": "I dessa postpositionsuttryck sätter du riktmärkets genitiv först och lägesordet därefter. Ovi använder ove-, pöytä använder pöydä-; lägg till -n på båda. Välj sedan edessä eller vieressä."
          }
        },
        {
          "kind": "word_transformation",
          "original": "ovi",
          "result": "oven",
          "segments": [
            {
              "text": "ove",
              "emphasis": "stem"
            },
            {
              "text": "n",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "door",
            "fi": "ovi",
            "sv": "dörr"
          },
          "resultMeaning": {
            "en": "door's",
            "fi": "oven",
            "sv": "dörrens"
          },
          "stemChange": {
            "en": "ovi → ove-",
            "fi": "ovi → ove-",
            "sv": "ovi → ove-"
          }
        },
        {
          "kind": "word_transformation",
          "original": "pöytä",
          "result": "pöydän",
          "segments": [
            {
              "text": "pöydä",
              "emphasis": "stem"
            },
            {
              "text": "n",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "table",
            "fi": "pöytä",
            "sv": "bord"
          },
          "resultMeaning": {
            "en": "table's",
            "fi": "pöydän",
            "sv": "bordets"
          },
          "stemChange": {
            "en": "t → d",
            "fi": "t → d",
            "sv": "t → d"
          }
        },
        {
          "kind": "example",
          "text": "Avain on oven edessä.",
          "translation": {
            "en": "The key is in front of the door.",
            "fi": "Avain on oven edessä.",
            "sv": "Nyckeln är framför dörren."
          }
        }
      ]
    }
  ],
  "assistance": []
},
{
  "language": "fi",
  "conceptId": "grammar.fi-ext-work.ask-who-it-is-for",
  "title": {
    "en": "Mark the recipient",
    "fi": "Ilmaise vastaanottaja",
    "sv": "Markera mottagaren"
  },
  "terminology": {
    "en": "Allative of personal pronouns",
    "fi": "Persoonapronominien allatiivi",
    "sv": "Allativ av personliga pronomen"
  },
  "description": {
    "en": "Use the recipient stem minu-, sinu- or häne- and attach -lle. The recipient answers kenelle? Learn the pronoun stems rather than adding the ending directly to minä or sinä.",
    "fi": "Käytä vastaanottajan vartaloa minu-, sinu- tai häne- ja lisää -lle. Vastaanottaja vastaa kysymykseen kenelle? Opettele pronominivartalot sen sijaan, että lisäisit päätteen suoraan muotoon minä tai sinä.",
    "sv": "Använd mottagarstammen minu-, sinu- eller häne- och lägg till -lle. Mottagaren svarar på kenelle? Lär dig pronomenstammarna i stället för att sätta ändelsen direkt på minä eller sinä."
  },
  "category": "nouns_cases",
  "aliases": {
    "en": [
      "Mark the recipient",
      "Allative of personal pronouns"
    ],
    "fi": [
      "Ilmaise vastaanottaja",
      "Persoonapronominien allatiivi"
    ],
    "sv": [
      "Markera mottagaren",
      "Allativ av personliga pronomen"
    ]
  },
  "forms": [
    "minulle",
    "sinulle",
    "hänelle"
  ],
  "relatedConceptIds": [
    "grammar.fi-ext-housing.outer-triplets"
  ],
  "referenceBlocks": [
    {
      "kind": "text",
      "text": {
        "en": "Use the recipient stem minu-, sinu- or häne- and attach -lle. The recipient answers kenelle? Learn the pronoun stems rather than adding the ending directly to minä or sinä.",
        "fi": "Käytä vastaanottajan vartaloa minu-, sinu- tai häne- ja lisää -lle. Vastaanottaja vastaa kysymykseen kenelle? Opettele pronominivartalot sen sijaan, että lisäisit päätteen suoraan muotoon minä tai sinä.",
        "sv": "Använd mottagarstammen minu-, sinu- eller häne- och lägg till -lle. Mottagaren svarar på kenelle? Lär dig pronomenstammarna i stället för att sätta ändelsen direkt på minä eller sinä."
      }
    },
    {
      "kind": "word_transformation",
      "original": "sinä",
      "result": "sinulle",
      "segments": [
        {
          "text": "sinu",
          "emphasis": "stem"
        },
        {
          "text": "lle",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "you",
        "fi": "sinä",
        "sv": "du"
      },
      "resultMeaning": {
        "en": "to you",
        "fi": "sinulle",
        "sv": "till dig"
      },
      "stemChange": {
        "en": "sinä → sinu-",
        "fi": "sinä → sinu-",
        "sv": "sinä → sinu-"
      }
    },
    {
      "kind": "word_transformation",
      "original": "hän",
      "result": "hänelle",
      "segments": [
        {
          "text": "häne",
          "emphasis": "stem"
        },
        {
          "text": "lle",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "he/she",
        "fi": "hän",
        "sv": "han/hon"
      },
      "resultMeaning": {
        "en": "to him/her",
        "fi": "hänelle",
        "sv": "till honom/henne"
      },
      "stemChange": {
        "en": "hän → häne-",
        "fi": "hän → häne-",
        "sv": "hän → häne-"
      }
    }
  ],
  "commonMistakes": [],
  "teaching": [
    {
      "stepId": "step.fi-ext-work.ask-who-it-is-for.language-in-use",
      "blocks": [
        {
          "kind": "text",
          "text": {
            "en": "Use the recipient stem minu-, sinu- or häne- and attach -lle. The recipient answers kenelle? Learn the pronoun stems rather than adding the ending directly to minä or sinä.",
            "fi": "Käytä vastaanottajan vartaloa minu-, sinu- tai häne- ja lisää -lle. Vastaanottaja vastaa kysymykseen kenelle? Opettele pronominivartalot sen sijaan, että lisäisit päätteen suoraan muotoon minä tai sinä.",
            "sv": "Använd mottagarstammen minu-, sinu- eller häne- och lägg till -lle. Mottagaren svarar på kenelle? Lär dig pronomenstammarna i stället för att sätta ändelsen direkt på minä eller sinä."
          }
        },
        {
          "kind": "word_transformation",
          "original": "sinä",
          "result": "sinulle",
          "segments": [
            {
              "text": "sinu",
              "emphasis": "stem"
            },
            {
              "text": "lle",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "you",
            "fi": "sinä",
            "sv": "du"
          },
          "resultMeaning": {
            "en": "to you",
            "fi": "sinulle",
            "sv": "till dig"
          },
          "stemChange": {
            "en": "sinä → sinu-",
            "fi": "sinä → sinu-",
            "sv": "sinä → sinu-"
          }
        },
        {
          "kind": "word_transformation",
          "original": "hän",
          "result": "hänelle",
          "segments": [
            {
              "text": "häne",
              "emphasis": "stem"
            },
            {
              "text": "lle",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "he/she",
            "fi": "hän",
            "sv": "han/hon"
          },
          "resultMeaning": {
            "en": "to him/her",
            "fi": "hänelle",
            "sv": "till honom/henne"
          },
          "stemChange": {
            "en": "hän → häne-",
            "fi": "hän → häne-",
            "sv": "hän → häne-"
          }
        }
      ]
    }
  ],
  "assistance": []
},
{
  "language": "fi",
  "conceptId": "grammar.fi-ext-work.say-who-it-is-from",
  "title": {
    "en": "Mark the sender",
    "fi": "Ilmaise lähettäjä",
    "sv": "Markera avsändaren"
  },
  "terminology": {
    "en": "Ablative of personal pronouns",
    "fi": "Persoonapronominien ablatiivi",
    "sv": "Ablativ av personliga pronomen"
  },
  "description": {
    "en": "Use the same pronoun stems as for recipients but choose -lta or -ltä for the source: sinu- + lta, häne- + ltä. Compare sinulle (to you) and sinulta (from you).",
    "fi": "Käytä samoja pronominivartaloita kuin vastaanottajasta puhuttaessa, mutta valitse lähtöä ilmaiseva -lta tai -ltä: sinu- + lta, häne- + ltä. Vertaa sinulle ja sinulta.",
    "sv": "Använd samma pronomenstammar som för mottagare, men välj -lta eller -ltä för källan: sinu- + lta, häne- + ltä. Jämför sinulle (till dig) och sinulta (från dig)."
  },
  "category": "nouns_cases",
  "aliases": {
    "en": [
      "Mark the sender",
      "Ablative of personal pronouns"
    ],
    "fi": [
      "Ilmaise lähettäjä",
      "Persoonapronominien ablatiivi"
    ],
    "sv": [
      "Markera avsändaren",
      "Ablativ av personliga pronomen"
    ]
  },
  "forms": [
    "minulta",
    "sinulta",
    "häneltä"
  ],
  "relatedConceptIds": [
    "grammar.fi-ext-work.ask-who-it-is-for"
  ],
  "referenceBlocks": [
    {
      "kind": "text",
      "text": {
        "en": "Use the same pronoun stems as for recipients but choose -lta or -ltä for the source: sinu- + lta, häne- + ltä. Compare sinulle (to you) and sinulta (from you).",
        "fi": "Käytä samoja pronominivartaloita kuin vastaanottajasta puhuttaessa, mutta valitse lähtöä ilmaiseva -lta tai -ltä: sinu- + lta, häne- + ltä. Vertaa sinulle ja sinulta.",
        "sv": "Använd samma pronomenstammar som för mottagare, men välj -lta eller -ltä för källan: sinu- + lta, häne- + ltä. Jämför sinulle (till dig) och sinulta (från dig)."
      }
    },
    {
      "kind": "word_transformation",
      "original": "sinä",
      "result": "sinulta",
      "segments": [
        {
          "text": "sinu",
          "emphasis": "stem"
        },
        {
          "text": "lta",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "you",
        "fi": "sinä",
        "sv": "du"
      },
      "resultMeaning": {
        "en": "from you",
        "fi": "sinulta",
        "sv": "från dig"
      },
      "stemChange": {
        "en": "sinä → sinu-",
        "fi": "sinä → sinu-",
        "sv": "sinä → sinu-"
      }
    },
    {
      "kind": "word_transformation",
      "original": "hän",
      "result": "häneltä",
      "segments": [
        {
          "text": "häne",
          "emphasis": "stem"
        },
        {
          "text": "ltä",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "he/she",
        "fi": "hän",
        "sv": "han/hon"
      },
      "resultMeaning": {
        "en": "from him/her",
        "fi": "häneltä",
        "sv": "från honom/henne"
      },
      "stemChange": {
        "en": "hän → häne-",
        "fi": "hän → häne-",
        "sv": "hän → häne-"
      }
    }
  ],
  "commonMistakes": [],
  "teaching": [
    {
      "stepId": "step.fi-ext-work.say-who-it-is-from.language-in-use",
      "blocks": [
        {
          "kind": "text",
          "text": {
            "en": "Use the same pronoun stems as for recipients but choose -lta or -ltä for the source: sinu- + lta, häne- + ltä. Compare sinulle (to you) and sinulta (from you).",
            "fi": "Käytä samoja pronominivartaloita kuin vastaanottajasta puhuttaessa, mutta valitse lähtöä ilmaiseva -lta tai -ltä: sinu- + lta, häne- + ltä. Vertaa sinulle ja sinulta.",
            "sv": "Använd samma pronomenstammar som för mottagare, men välj -lta eller -ltä för källan: sinu- + lta, häne- + ltä. Jämför sinulle (till dig) och sinulta (från dig)."
          }
        },
        {
          "kind": "word_transformation",
          "original": "sinä",
          "result": "sinulta",
          "segments": [
            {
              "text": "sinu",
              "emphasis": "stem"
            },
            {
              "text": "lta",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "you",
            "fi": "sinä",
            "sv": "du"
          },
          "resultMeaning": {
            "en": "from you",
            "fi": "sinulta",
            "sv": "från dig"
          },
          "stemChange": {
            "en": "sinä → sinu-",
            "fi": "sinä → sinu-",
            "sv": "sinä → sinu-"
          }
        },
        {
          "kind": "word_transformation",
          "original": "hän",
          "result": "häneltä",
          "segments": [
            {
              "text": "häne",
              "emphasis": "stem"
            },
            {
              "text": "ltä",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "he/she",
            "fi": "hän",
            "sv": "han/hon"
          },
          "resultMeaning": {
            "en": "from him/her",
            "fi": "häneltä",
            "sv": "från honom/henne"
          },
          "stemChange": {
            "en": "hän → häne-",
            "fi": "hän → häne-",
            "sv": "hän → häne-"
          }
        }
      ]
    }
  ],
  "assistance": []
},
{
  "language": "fi",
  "conceptId": "grammar.fi-ext-arrangements.choose-the-object-form",
  "title": {
    "en": "Compare object forms",
    "fi": "Vertaa objektin muotoja",
    "sv": "Jämför objektsformer"
  },
  "terminology": {
    "en": "Restricted partitive and total-object contrast",
    "fi": "Rajattu partitiivi- ja totaaliobjektin ero",
    "sv": "Avgränsad kontrast mellan partitiv och totalobjekt"
  },
  "description": {
    "en": "In the taught active singular examples, use kirjaa when reading has no stated endpoint or the sentence is negative. Use kirjan when the intended reading covers the whole book. This is a limited contrast, not the complete Finnish object-case system.",
    "fi": "Opituissa aktiivin yksikköesimerkeissä käytä muotoa kirjaa, kun lukemisen päätepistettä ei ilmaista tai lause on kielteinen. Käytä muotoa kirjan, kun tarkoitus on lukea koko kirja. Tämä on rajattu vertailu, ei koko suomen objektin sijajärjestelmä.",
    "sv": "I de inlärda aktiva exemplen i singular använder du kirjaa när läsningen inte har en angiven slutpunkt eller satsen är nekad. Använd kirjan när avsikten är att läsa hela boken. Detta är en avgränsad kontrast, inte hela finskans objektkasussystem."
  },
  "category": "nouns_cases",
  "aliases": {
    "en": [
      "Compare object forms",
      "Restricted partitive and total-object contrast"
    ],
    "fi": [
      "Vertaa objektin muotoja",
      "Rajattu partitiivi- ja totaaliobjektin ero"
    ],
    "sv": [
      "Jämför objektsformer",
      "Avgränsad kontrast mellan partitiv och totalobjekt"
    ]
  },
  "forms": [
    "kirjaa",
    "kirjan"
  ],
  "relatedConceptIds": [
    "grammar.partitive-food-drinks",
    "grammar.people.genitive-restricted"
  ],
  "referenceBlocks": [
    {
      "kind": "text",
      "text": {
        "en": "In the taught active singular examples, use kirjaa when reading has no stated endpoint or the sentence is negative. Use kirjan when the intended reading covers the whole book. This is a limited contrast, not the complete Finnish object-case system.",
        "fi": "Opituissa aktiivin yksikköesimerkeissä käytä muotoa kirjaa, kun lukemisen päätepistettä ei ilmaista tai lause on kielteinen. Käytä muotoa kirjan, kun tarkoitus on lukea koko kirja. Tämä on rajattu vertailu, ei koko suomen objektin sijajärjestelmä.",
        "sv": "I de inlärda aktiva exemplen i singular använder du kirjaa när läsningen inte har en angiven slutpunkt eller satsen är nekad. Använd kirjan när avsikten är att läsa hela boken. Detta är en avgränsad kontrast, inte hela finskans objektkasussystem."
      }
    },
    {
      "kind": "word_transformation",
      "original": "kirja",
      "result": "kirjaa",
      "segments": [
        {
          "text": "kirja"
        },
        {
          "text": "a",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "book",
        "fi": "kirja",
        "sv": "bok"
      },
      "resultMeaning": {
        "en": "book (partitive)",
        "fi": "kirjaa",
        "sv": "bok (partitiv)"
      }
    },
    {
      "kind": "word_transformation",
      "original": "kirja",
      "result": "kirjan",
      "segments": [
        {
          "text": "kirja"
        },
        {
          "text": "n",
          "emphasis": "ending"
        }
      ],
      "originalMeaning": {
        "en": "book",
        "fi": "kirja",
        "sv": "bok"
      },
      "resultMeaning": {
        "en": "whole book (in this frame)",
        "fi": "kirjan",
        "sv": "hela boken (i detta mönster)"
      }
    },
    {
      "kind": "example",
      "text": "En lue kirjaa.",
      "translation": {
        "en": "I am not reading the book.",
        "fi": "En lue kirjaa.",
        "sv": "Jag läser inte boken."
      }
    }
  ],
  "commonMistakes": [],
  "teaching": [
    {
      "stepId": "step.fi-ext-arrangements.choose-the-object-form.language-in-use",
      "blocks": [
        {
          "kind": "text",
          "text": {
            "en": "In the taught active singular examples, use kirjaa when reading has no stated endpoint or the sentence is negative. Use kirjan when the intended reading covers the whole book. This is a limited contrast, not the complete Finnish object-case system.",
            "fi": "Opituissa aktiivin yksikköesimerkeissä käytä muotoa kirjaa, kun lukemisen päätepistettä ei ilmaista tai lause on kielteinen. Käytä muotoa kirjan, kun tarkoitus on lukea koko kirja. Tämä on rajattu vertailu, ei koko suomen objektin sijajärjestelmä.",
            "sv": "I de inlärda aktiva exemplen i singular använder du kirjaa när läsningen inte har en angiven slutpunkt eller satsen är nekad. Använd kirjan när avsikten är att läsa hela boken. Detta är en avgränsad kontrast, inte hela finskans objektkasussystem."
          }
        },
        {
          "kind": "word_transformation",
          "original": "kirja",
          "result": "kirjaa",
          "segments": [
            {
              "text": "kirja"
            },
            {
              "text": "a",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "book",
            "fi": "kirja",
            "sv": "bok"
          },
          "resultMeaning": {
            "en": "book (partitive)",
            "fi": "kirjaa",
            "sv": "bok (partitiv)"
          }
        },
        {
          "kind": "word_transformation",
          "original": "kirja",
          "result": "kirjan",
          "segments": [
            {
              "text": "kirja"
            },
            {
              "text": "n",
              "emphasis": "ending"
            }
          ],
          "originalMeaning": {
            "en": "book",
            "fi": "kirja",
            "sv": "bok"
          },
          "resultMeaning": {
            "en": "whole book (in this frame)",
            "fi": "kirjan",
            "sv": "hela boken (i detta mönster)"
          }
        },
        {
          "kind": "example",
          "text": "En lue kirjaa.",
          "translation": {
            "en": "I am not reading the book.",
            "fi": "En lue kirjaa.",
            "sv": "Jag läser inte boken."
          }
        }
      ]
    }
  ],
  "assistance": []
}
];

export function validateGrammarEnrichments(input: unknown): GrammarEnrichment[] {
  const entries = z.array(grammarEnrichmentSchema).parse(input);
  const seen = new Set<string>();
  for (const entry of entries) {
    const { language, conceptId } = entry;
    const lessons = courseLessons(language);
    const introduced = new Set(lessons.flatMap((u) => u.lesson.steps.flatMap((s) => introductionForms(u, s).map((f) => f.target))));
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
          s.id === t.stepId && s.kind === 'grammar_explanation' && s.linked.includes(conceptId)))))
      // A teaching step may explicitly link a related concept instead of the primary concept.
      // Keep that relationship explicit, never infer it from text.
      {
        if (new Set(entry.teaching.map((t) => t.stepId)).size !== entry.teaching.length ||
            entry.teaching.some((t) => !lessons.some((u) => u.lesson.steps.some((s) =>
              s.id === t.stepId && s.kind === 'grammar_explanation' &&
              s.linked.some((id) => id === conceptId || entry.relatedConceptIds.includes(id))))))
          throw Error('Invalid grammar teaching step: ' + key);
      }
    if (new Set(entry.assistance.map((a) => a.exerciseId)).size !== entry.assistance.length ||
        entry.assistance.some((a) => !lessons.some((u) => u.lesson.exercises.some((e) =>
          e.id === a.exerciseId && e.linked.includes(conceptId)))))
      throw Error('Invalid grammar assistance exercise: ' + key);
  }
  return entries;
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
