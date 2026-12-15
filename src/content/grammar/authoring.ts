import type { EducationalBlock, GrammarEnrichment } from '../../domain/course/grammar-enrichment';

export const tr = (en: string, fi: string, sv: string) => ({ en, fi, sv });
type Copy = ReturnType<typeof tr>;
export const example = (text: string, en: string, sv: string): EducationalBlock =>
  ({ kind: 'example', text, translation: tr(en, text, sv) });

// Authors supply the actual stem. A pair of bars marks the precise changed letters.
function marked(value: string) {
  const parts = value.split('|');
  if (parts.length !== 1 && parts.length !== 3) throw Error('Unpaired stem marks in ' + value);
  return parts.map((text, i) => ({ text, ...(i === 1 ? { emphasis: 'stem' as const } : {}) })).filter(s => s.text);
}
export function word(base: string, stem: string, ending: string, en: string, resultEn: string,
  sv: string, resultSv: string, change?: string): EducationalBlock {
  const original = base.replaceAll('|', '');
  const result = stem.replaceAll('|', '') + ending;
  return {
    kind: 'word_transformation', original, result,
    originalMeaning: tr(en, original, sv), resultMeaning: tr(resultEn, result, resultSv),
    originalSegments: marked(base), segments: [...marked(stem), { text: ending, emphasis: 'ending' }],
    ...(change ? { stemChange: tr(change, change, change) } : {}),
  };
}
export function pattern(id: string, step: string, category: GrammarEnrichment['category'], title: Copy,
  terminology: Copy, description: Copy, forms: string[], related: string[], examples: EducationalBlock[]): GrammarEnrichment {
  const blocks: EducationalBlock[] = [{ kind: 'text', text: description }, ...examples];
  return {
    language: 'fi', conceptId: 'grammar.' + id, title, terminology, description, category, forms,
    aliases: { en: [title.en, terminology.en], fi: [title.fi, terminology.fi], sv: [title.sv, terminology.sv] },
    relatedConceptIds: related.map(key => 'grammar.' + key), referenceBlocks: blocks,
    teaching: [{ stepId: 'step.' + step, blocks }], assistance: [],
  };
}
