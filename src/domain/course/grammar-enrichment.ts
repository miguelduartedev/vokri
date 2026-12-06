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
const fixtures: unknown[] = [
  {
    language: 'fi', conceptId: 'grammar.inessive-ssa-ssa',
    title: tr('Saying where something is', 'Paikan ilmaiseminen', 'Att säga var något är'),
    terminology: tr('Inessive case', 'Inessiivi', 'Inessiv'),
    description: tr('Express being inside a place with a noun form.', 'Ilmaise paikassa olemista substantiivin muodolla.', 'Uttryck att något befinner sig på en plats med en substantivform.'),
    category: 'nouns_cases', forms: ['-ssa', '-ssä'],
    aliases: { en: ['inessive', 'location', 'inside'], fi: ['inessiivi', 'paikka', 'sisällä'], sv: ['inessiv', 'plats', 'inuti'] },
    relatedConceptIds: ['grammar.vowel-harmony-location', 'grammar.location-vs-destination'],
    referenceBlocks: [
      { kind: 'text', text: tr('The inessive often expresses being in a place. Vowel harmony determines whether the ending is -ssa or -ssä. Some nouns also change their stem.', 'Inessiivi ilmaisee usein paikassa olemista. Vokaalisointu määrää, onko pääte -ssa vai -ssä. Joidenkin substantiivien vartalo myös muuttuu.', 'Inessiv uttrycker ofta befintlighet på en plats. Vokalharmonin avgör om ändelsen är -ssa eller -ssä. Vissa substantiv ändrar också stam.') },
      house, village,
      { kind: 'example', text: 'Olen talossa.', translation: tr('I am in the house.', 'Olen talossa.', 'Jag är i huset.') },
      { kind: 'example', text: 'Asun kylässä.', translation: tr('I live in the village.', 'Asun kylässä.', 'Jag bor i byn.') },
    ],
    teaching: [
      { stepId: 'step.where-are-you.saying-in.inessive', blocks: [house] },
      { stepId: 'step.where-are-you.saying-in.front-vowels', blocks: [village] },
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
    referenceBlocks: [
      { kind: 'text', text: tr('In ordinary Swedish main-clause statements, the finite verb occupies the second constituent position. A multiword time expression fills one position, not several.', 'Ruotsin tavallisessa päälauseen väitelauseessa finiittiverbi on toisella lauseenjäsenen paikalla. Monisanainen ajanilmaus täyttää yhden paikan.', 'I vanliga svenska huvudsatser som är påståenden står det finita verbet på andra satsledsplatsen. Ett tidsuttryck med flera ord upptar en plats.') },
      order,
    ],
    teaching: [{ stepId: 'step.daily-timetable.time-takes-one-place', blocks: [order] }],
    assistance: [{ exerciseId: 'ex.daily-timetable.type-a-new-time-led-entry', blocks: [order],
      explanation: tr('Treat the entire opening time expression as one group. Put the finite verb next, then the subject.', 'Käsittele koko alun ajanilmausta yhtenä ryhmänä. Sijoita seuraavaksi finiittiverbi ja sitten subjekti.', 'Behandla hela tidsuttrycket i början som ett satsled. Placera därefter det finita verbet och sedan subjektet.') }],
  },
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
export const grammarAssistance = (language: LearningLanguage, exerciseId: string) =>
  entries.filter((e) => e.language === language).flatMap((e) => e.assistance.filter((a) => a.exerciseId === exerciseId).map((a) => ({
    conceptId: e.conceptId, explanation: a.explanation, blocks: a.blocks,
  })));
