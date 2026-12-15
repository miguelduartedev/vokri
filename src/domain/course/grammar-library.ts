import { z } from 'zod';
import type { LearningLanguage } from '../languages';
import { referenceIndex, searchReferences, type Reference } from './references';
import { educationalBlockSchema, grammarEnrichment } from './grammar-enrichment';

export const grammarCategories = ['sounds', 'verbs', 'nouns_cases', 'word_formation', 'sentence_structure', 'other'] as const;
export type GrammarCategory = typeof grammarCategories[number];
export type GrammarFilter = 'all' | 'introduced' | 'unintroduced';

// Explicit stable-ID assignments; unmapped canonical concepts remain discoverable.
const assignments: Record<Exclude<GrammarCategory, 'other'>, string[]> = {
  sounds: ['vowel-length-awareness', 'vowel-harmony-awareness', 'vowel-harmony-location'],
  verbs: ['olla-present-1sg-2sg', 'negative-en', 'first-person-forms', 'verb-type-1-preview', 'verb-plus-infinitive',
    'daily-life.first-person-forms', 'fi-ext-verbs.present-person', 'fi-ext-verbs.present-negatives', 'fi-ext-verbs.infinitive-after-modal',
    'fi-ext-past.first-person-past', 'fi-ext-past.third-person-past', 'fi-ext-past.negative-past',
    'like-an-activity', 'ska-plus-infinitive', 'vill-plus-infinitive', 'kan-plus-infinitive', 'notice-familiar-present-and-past-pairs',
    'report-a-completed-event', 'locate-a-person-in-the-past', 'negate-a-finished-event', 'sharing-experiences.perfect', 'sharing-experiences.dated-event',
    'route-changes.necessity', 'study-and-work-plans.future-readings'],
  nouns_cases: ['inessive-ssa-ssa', 'location-vs-destination', 'partitive-food-drinks', 'quantity-plus-partitive', 'numeral-singular-partitive',
    'getting-around.location-destination', 'getting-around.location-source', 'getting-around.transport-method',
    'people.genitive-restricted', 'people.kanssa-genitive', 'fi-ext-housing.inessive', 'fi-ext-housing.inner-triplets', 'fi-ext-housing.outer-triplets',
    'fi-ext-shopping.singular-labels', 'fi-ext-shopping.counts-and-stock', 'fi-ext-shopping.genitive-prices', 'fi-ext-past.visited-place',
    'fi-ext-arrangements.choose-the-object-form', 'fi-ext-visits.food-amount', 'fi-ext-visits.genitive-landmark',
    'singular-article-pair', 'known-singular-reference', 'follow-object-reference', 'adjective-before-a-familiar-noun',
    'possessive-agreement', 'adjective-after-vara', 'point-with-a-known-noun', 'count-buns-and-eggs', 'choosing-goods.known-plural', 'choosing-goods.comparison'],
  word_formation: ['fi-ext-verbs.type-four', 'fi-ext-verbs.type-five'],
  sentence_structure: ['personal-pronouns-mina-sina', 'subject-omission-awareness', 'demonstratives-tama-tuo-se', 'kuka-mika-distinction',
    'han-person-reference', 'yes-no-ko-ko', 'getting-around.here-there-movement', 'getting-around.direction-instruction',
    'people.possession-positive', 'people.possession-negative', 'people.predicative-singular', 'people.colour-statement', 'daily-life.frequency-placement',
    'fi-ext-verbs.yes-no-question', 'fi-ext-visits.reason-with-koska', 'direct-yes-no-question', 'subject-first-negation',
    'subject-first-routine', 'time-first-main-clause', 'guided-subject-relative', 'subject-and-object-in-an-exchange',
    'describe-activity-frequency', 'sharing-experiences.status-word-order', 'route-changes.place-first', 'route-changes.route-question',
    'route-changes.ordered-directions', 'weather-and-dates.weather-det', 'study-and-work-plans.relative-adverbs',
    'shared-occasions.temporal-nar', 'shared-occasions.subject-relative-som', 'shared-occasions.place-relative-dar',
    'shared-occasions.reported-speaker', 'invitation-replies.embedded-time', 'invitation-replies.embedded-whether', 'invitation-replies.condition-om'],
};
export function grammarCategory(ref: Reference): GrammarCategory {
  if (ref.grammar) return ref.grammar.category;
  return grammarCategories.find((c) => c !== 'other' && assignments[c].includes(ref.id.slice('grammar.'.length))) ?? 'other';
}

export function grammarGroups(refs: Reference[], query: string, filter: GrammarFilter, aliases?: (ref: Reference) => string[]) {
  const matching = searchReferences(refs, query, 'grammar', aliases).filter((r) =>
    filter === 'all' || r.met === (filter === 'introduced'));
  return grammarCategories.map((category) => ({
    category, refs: matching.filter((r) => grammarCategory(r) === category),
  })).filter((group) => group.refs.length);
}

const text = z.string().trim().min(1);
const copy = z.strictObject({ en: text, fi: text, sv: text });
export const grammarComparisonSchema = z.strictObject({
  id: text, language: z.enum(['fi', 'sv']), title: copy, terminology: copy, description: copy,
  category: z.enum(grammarCategories),
  conceptIds: z.array(text).min(2), blocks: z.array(educationalBlockSchema).min(1),
});
export type GrammarComparison = z.infer<typeof grammarComparisonSchema>;
const tr = (en: string, fi: string, sv: string) => ({ en, fi, sv });
const labels = [
  tr('Where? · Missä? · Inessive', 'Missä? · Inessiivi', 'Var? · Missä? · Inessiv'),
  tr('From where? · Mistä? · Elative', 'Mistä? · Elatiivi', 'Varifrån? · Mistä? · Elativ'),
  tr('To where? · Mihin? · Illative', 'Mihin? · Illatiivi', 'Vart? · Mihin? · Illativ'),
];
const locationForms = [
  { title: tr('House · talo', 'Talo', 'Hus · talo'), rows: [
    ['talossa', 'talo', 'ssa', tr('in the house', 'talossa', 'i huset')],
    ['talosta', 'talo', 'sta', tr('out of the house', 'talosta', 'ut ur huset')],
    ['taloon', 'talo', 'on', tr('into the house', 'taloon', 'in i huset')],
  ] as const },
  { title: tr('Village · kylä', 'Kylä', 'By · kylä'), rows: [
    ['kylässä', 'kylä', 'ssä', tr('in the village', 'kylässä', 'i byn')],
    ['kylästä', 'kylä', 'stä', tr('out of the village', 'kylästä', 'ut ur byn')],
    ['kylään', 'kylä', 'än', tr('into the village', 'kylään', 'in i byn')],
  ] as const },
  { title: tr('Shop · kauppa', 'Kauppa', 'Butik · kauppa'), rows: [
    ['kaupassa', 'kaupa', 'ssa', tr('in the shop', 'kaupassa', 'i butiken')],
    ['kaupasta', 'kaupa', 'sta', tr('out of the shop', 'kaupasta', 'ut ur butiken')],
    ['kauppaan', 'kauppa', 'an', tr('into the shop', 'kauppaan', 'in i butiken')],
  ] as const },
];
const fixtures: unknown[] = [
  {
    id: 'fi-place-families', language: 'fi', category: 'nouns_cases',
    title: tr('Inside or at?', 'Sisällä vai luona?', 'Inne i eller vid?'),
    terminology: tr('Internal and external cases', 'Sisä- ja ulkopaikallissijat', 'Inre och yttre lokalkasus'),
    description: tr('First choose the usual case family for this meaning. Then decide whether you are staying, leaving or arriving.',
      'Valitse ensin merkitykseen sopiva paikallissijojen ryhmä. Mieti sitten, oletko paikalla, lähdössä vai tulossa.',
      'Välj först den kasusgrupp som passar betydelsen. Avgör sedan om du är på plats, på väg därifrån eller på väg dit.'),
    conceptIds: ['grammar.fi-ext-housing.inner-triplets', 'grammar.fi-ext-housing.outer-triplets'],
    blocks: [
      { kind: 'text', text: tr('Use asemalla for “at the station” and asemarakennuksessa for “inside the station building”. Learn the usual case with the place.',
        'Asemalla tarkoittaa aseman alueella ja asemarakennuksessa nimenomaan rakennuksen sisällä. Opettele tavallinen sija paikan mukana.',
        'Använd asemalla för ”vid stationen” och asemarakennuksessa för ”inne i stationsbyggnaden”. Lär dig det vanliga kasuset tillsammans med platsen.') },
      ...[
        [tr('Where?', 'Missä?', 'Var?'), 'ssa', 'lla', tr('in the library', 'kirjastossa', 'på biblioteket'), tr('at the station', 'asemalla', 'vid stationen')],
        [tr('From where?', 'Mistä?', 'Varifrån?'), 'sta', 'lta', tr('from the library', 'kirjastosta', 'från biblioteket'), tr('from the station', 'asemalta', 'från stationen')],
        [tr('To where?', 'Minne?', 'Vart?'), 'on', 'lle', tr('to the library', 'kirjastoon', 'till biblioteket'), tr('to the station', 'asemalle', 'till stationen')],
      ].map(([label, inner, outer, a, b]) => ({ kind: 'form_comparison', forms: [
        { label, form: 'kirjasto' + inner, segments: [{ text: 'kirjasto' }, { text: inner, emphasis: 'ending' }], translation: a },
        { label, form: 'asema' + outer, segments: [{ text: 'asema' }, { text: outer, emphasis: 'ending' }], translation: b },
      ] })),
    ],
  },
  {
    id: 'fi-present-past-negative', language: 'fi', category: 'verbs',
    title: tr('Now or yesterday?', 'Nyt vai eilen?', 'Nu eller i går?'),
    terminology: tr('Negative present and past', 'Kielteinen preesens ja imperfekti', 'Nekande presens och preteritum'),
    description: tr('The negative verb shows who. The main verb distinguishes the tenses.',
      'Kieltoverbi ilmaisee persoonan. Pääverbin muoto erottaa aikamuodot.', 'Det nekande verbet visar personen. Huvudverbets form skiljer tidsformerna åt.'),
    conceptIds: ['grammar.negative-en', 'grammar.fi-ext-verbs.present-negatives', 'grammar.fi-ext-past.negative-past'],
    blocks: [{ kind: 'form_comparison', forms: [
      { label: tr('Today', 'Tänään', 'I dag'), form: 'en mene', segments: [{ text: 'en ', emphasis: 'cue' }, { text: 'mene' }], translation: tr('I’m not going', 'en mene', 'jag går inte') },
      { label: tr('Yesterday', 'Eilen', 'I går'), form: 'en mennyt', segments: [{ text: 'en ', emphasis: 'cue' }, { text: 'men' }, { text: 'nyt', emphasis: 'ending' }], translation: tr('I didn’t go', 'en mennyt', 'jag gick inte') },
    ] }],
  },
  {
    id: 'sv-statement-question', language: 'sv', category: 'sentence_structure',
    title: tr('A statement or a question?', 'Väite vai kysymys?', 'Påstående eller fråga?'),
    terminology: tr('Main clauses', 'Päälauseet', 'Huvudsatser'),
    description: tr('In these subject-first statements the finite verb comes second, followed by inte for negation. In a direct yes/no question the finite verb comes first. With a time phrase first in a statement, the subject can come between the verb and inte.',
      'Näissä subjektilla alkavissa väitelauseissa finiittiverbi on toisena ja kieltosana inte tulee sen jälkeen. Suorassa kyllä–ei-kysymyksessä finiittiverbi on ensimmäisenä. Jos väitelause alkaa ajanilmauksella, subjekti voi tulla verbin ja inte-sanan väliin.',
      'I de här påståendena med subjektet först står det finita verbet på andra plats, följt av inte vid negation. I en direkt ja- eller nej-fråga står verbet först. Börjar påståendet med tid kan subjektet stå mellan verbet och inte.'),
    conceptIds: ['grammar.direct-yes-no-question', 'grammar.subject-first-negation', 'grammar.time-first-main-clause'],
    blocks: [{ kind: 'sentence_comparison', sentences: [
      { text: 'Du jobbar idag.', constituents: [
        { role: 'subject', text: 'Du' }, { role: 'finite_verb', text: 'jobbar', emphasized: true }, { role: 'time', text: 'idag.' },
      ], translation: tr('You work today.', 'Olet tänään töissä.', 'Du jobbar idag.') },
      { text: 'Jobbar du idag?', constituents: [
        { role: 'finite_verb', text: 'Jobbar', emphasized: true }, { role: 'subject', text: 'du' }, { role: 'time', text: 'idag?' },
      ], translation: tr('Are you working today?', 'Oletko tänään töissä?', 'Jobbar du idag?') },
      { text: 'Du jobbar inte idag.', constituents: [
        { role: 'subject', text: 'Du' }, { role: 'finite_verb', text: 'jobbar', emphasized: true },
        { role: 'negation', text: 'inte', emphasized: true }, { role: 'time', text: 'idag.' },
      ], translation: tr('You are not working today.', 'Et ole tänään töissä.', 'Du jobbar inte idag.') },
      { text: 'Idag jobbar du inte.', constituents: [
        { role: 'time', text: 'Idag' }, { role: 'finite_verb', text: 'jobbar', emphasized: true },
        { role: 'subject', text: 'du' }, { role: 'negation', text: 'inte.', emphasized: true },
      ], translation: tr('Today you are not working.', 'Tänään et ole töissä.', 'Idag jobbar du inte.') },
    ] }],
  },

  {
    id: 'fi-interior-location', language: 'fi', category: 'nouns_cases',
    title: tr('Location and direction', 'Paikka ja suunta', 'Plats och riktning'),
    terminology: tr('Interior location cases', 'Sisäpaikallissijat', 'Inre lokalkasus'),
    description: tr('Distinguish where something is, where it comes from and where it is going.', 'Erota, missä jokin on, mistä se tulee ja minne se menee.', 'Skilj mellan var något är, varifrån det kommer och vart det är på väg.'),
    conceptIds: ['grammar.inessive-ssa-ssa', 'grammar.fi-ext-housing.inner-triplets', 'grammar.location-vs-destination'],
    blocks: [
      ...locationForms.flatMap((group, groupIndex) => [
        { kind: 'text', text: group.title },
        { kind: 'form_comparison', ...(groupIndex === 0 ? { layout: 'stacked' } : {}), forms: group.rows.map(([form, stem, ending, translation], i) => ({
          label: labels[i], form, translation,
          segments: [...(stem === 'kaupa' ? [{ text: 'kau' }, { text: 'p', emphasis: 'stem' }, { text: 'a' }]
            : stem === 'kauppa' ? [{ text: 'kau' }, { text: 'pp', emphasis: 'stem' }, { text: 'a' }] : [{ text: stem }]),
            { text: ending, emphasis: 'ending' }],
          ...(stem === 'kaupa' ? { note: tr('pp → p', 'pp → p', 'pp → p') } : {}),
        })) },
      ]),
      { kind: 'example', text: 'Olen talossa.', translation: tr('I am in the house.', 'Olen talossa.', 'Jag är i huset.') },
      { kind: 'example', text: 'Tulen talosta.', translation: tr('I come out of the house.', 'Tulen talosta.', 'Jag kommer ut ur huset.') },
      { kind: 'example', text: 'Menen taloon.', translation: tr('I go into the house.', 'Menen taloon.', 'Jag går in i huset.') },
      { kind: 'text', text: tr('Think about location, source or destination. The verb and construction matter; exterior location cases are a separate pattern. Illative forms have several endings, so learn the complete forms.', 'Mieti paikkaa, lähtöpaikkaa tai määränpäätä. Verbi ja rakenne vaikuttavat sijan valintaan; ulkopaikallissijat ovat eri rakenne. Illatiivilla on useita päätteitä, joten opettele kokonaiset muodot.', 'Tänk på plats, utgångspunkt eller mål. Verbet och konstruktionen spelar roll; yttre lokalkasus är ett annat mönster. Illativ har flera ändelser, så lär dig hela formerna.') },
    ],
  },
  {
    id: 'sv-main-clause-order', language: 'sv', category: 'sentence_structure',
    title: tr('Subject first or time first?', 'Subjekti vai ajanilmaus ensin?', 'Subjekt eller tid först?'),
    terminology: tr('Main-clause word order', 'Päälauseen sanajärjestys', 'Ordföljd i huvudsats'),
    description: tr('Compare two ordinary statements: the finite verb stays in second constituent position.', 'Vertaa kahta tavallista väitelausetta: finiittiverbi säilyy toisella lauseenjäsenen paikalla.', 'Jämför två vanliga påståenden: det finita verbet står kvar på andra satsledsplatsen.'),
    conceptIds: ['grammar.subject-first-routine', 'grammar.time-first-main-clause'],
    blocks: grammarEnrichment('sv', 'grammar.time-first-main-clause')!.referenceBlocks,
  },
];
export function validateGrammarComparisons(input: unknown): GrammarComparison[] {
  const values = z.array(grammarComparisonSchema).parse(input);
  const seen = new Set<string>();
  for (const value of values) {
    const key = value.language + '/' + value.id;
    const refs = new Set(referenceIndex(value.language, [], new Set()).filter((r) => r.category === 'grammar').map((r) => r.id));
    if (seen.has(key) || new Set(value.conceptIds).size !== value.conceptIds.length ||
        value.conceptIds.some((id) => !refs.has(id))) throw Error('Invalid grammar comparison: ' + key);
    seen.add(key);
  }
  return values;
}
export const comparisons = validateGrammarComparisons(fixtures);
export const grammarComparison = (language: LearningLanguage, id: string) =>
  comparisons.find((c) => c.language === language && c.id === id);
export const grammarComparisonsFor = (language: LearningLanguage, conceptId: string) =>
  comparisons.filter((c) => c.language === language && c.conceptIds.includes(conceptId));
