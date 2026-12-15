import { courseLessons, introductionForms } from '@/domain/course';
import { referenceIndex } from '@/domain/course/references';
import { grammarCategory, grammarComparison, grammarComparisonsFor, grammarGroups, validateGrammarComparisons } from '@/domain/course/grammar-library';
import { grammarEnrichment, validateGrammarEnrichments } from '@/domain/course/grammar-enrichment';

it.each(['fi', 'sv'] as const)('keeps every canonical %s grammar concept visible and derives introduction status from encounters', (language) => {
  const expected = new Set(courseLessons(language).flatMap((u) => u.lesson.steps.flatMap((s) =>
    introductionForms(u, s).filter((f) => f.target.startsWith('grammar.')).map((f) => f.target))));
  const refs = referenceIndex(language, [], new Set());
  const all = grammarGroups(refs, '', 'all').flatMap((g) => g.refs);
  expect(new Set(all.map((r) => r.id))).toEqual(expected);
  expect(all).toHaveLength(expected.size);
  expect(all.every((r) => !r.met && r.language === language)).toBe(true);
  expect(grammarGroups(refs, '', 'introduced')).toEqual([]);
  expect(grammarGroups(refs, '', 'unintroduced').flatMap((g) => g.refs)).toEqual(all);
  const first = all[0];
  const unit = courseLessons(language).find((u) => u.lesson.id === first.origin!.lessonId)!;
  const step = unit.lesson.steps.find((s) => s.id === first.origin!.stepId)!;
  const encounter = introductionForms(unit, step).find((f) => f.target === first.id)!;
  const live = referenceIndex(language, [{ lessonId: unit.lesson.id, stepId: step.id, ...encounter }], new Set());
  expect(grammarGroups(live, '', 'introduced').flatMap((g) => g.refs).map((r) => r.id)).toEqual([first.id]);
  expect(grammarCategory(first)).toBeDefined();
});
it('searches localised aliases, exact diacritics and explicit forms without hiding legacy references', () => {
  const fi = referenceIndex('fi', [], new Set());
  const sv = referenceIndex('sv', [], new Set());
  for (const q of ['inessive', 'INESSIIVI', '-ssä', '-ssa', 'in the house'])
    expect(grammarGroups(fi, q, 'all').flatMap((g) => g.refs).some((r) => r.id === 'grammar.inessive-ssa-ssa')).toBe(true);
  for (const q of ['V2', 'ordföljd', 'sanajärjestys'])
    expect(grammarGroups(sv, q, 'all').flatMap((g) => g.refs).some((r) => r.id === 'grammar.time-first-main-clause')).toBe(true);
  expect(grammarGroups(fi, 'harmony', 'introduced')).toEqual([]);
  expect(grammarGroups(fi, 'unmatchable-xyz', 'all')).toEqual([]);
  expect(grammarGroups(fi, 'harmony', 'all').flatMap((g) => g.refs).some((r) => r.id === 'grammar.vowel-harmony-awareness')).toBe(true);
});
it('validates actual comparison membership and complete Finnish forms', () => {
  const fi = grammarComparison('fi', 'fi-interior-location')!;
  const sv = grammarComparison('sv', 'sv-main-clause-order')!;
  expect(grammarComparisonsFor('fi', 'grammar.inessive-ssa-ssa')).toEqual([fi]);
  expect(grammarComparison('sv', fi.id)).toBeUndefined();
  expect(fi.blocks.flatMap((b) => b.kind === 'form_comparison' ? b.forms.map((f) => f.form) : [])).toEqual([
    'talossa', 'talosta', 'taloon', 'kylässä', 'kylästä', 'kylään', 'kaupassa', 'kaupasta', 'kauppaan',
  ]);
  expect(fi.blocks[1]).toMatchObject({ kind: 'form_comparison', layout: 'stacked' });
  expect(sv.blocks.some((b) => b.kind === 'sentence_comparison')).toBe(true);
  expect(() => validateGrammarComparisons([fi, fi])).toThrow();
  expect(() => validateGrammarComparisons([{ ...fi, conceptIds: [fi.conceptIds[0], sv.conceptIds[0]] }])).toThrow();
  expect(() => validateGrammarComparisons([{ ...fi, conceptIds: [fi.conceptIds[0], fi.conceptIds[0]] }])).toThrow();
});
it('keeps common mistakes separate from evaluator metadata and rejects duplicate or identical forms', () => {
  const fixture = grammarEnrichment('fi', 'grammar.inessive-ssa-ssa')!;
  expect(fixture.commonMistakes?.[0]).toMatchObject({ incorrect: 'kauppassa', correct: 'kaupassa' });
  expect(() => validateGrammarEnrichments([{ ...fixture, commonMistakes: [
    { ...fixture.commonMistakes![0], incorrect: fixture.commonMistakes![0].correct },
  ] }])).toThrow();
});

it('distinguishes verb-first questions from inverted and negated Swedish statements', () => {
  const block = grammarComparison('sv', 'sv-statement-question')!.blocks[0];
  if (block.kind !== 'sentence_comparison') throw Error('Expected sentence comparison');
  expect(block.sentences.map(s => s.constituents.map(c => c.role))).toEqual([
    ['subject', 'finite_verb', 'time'],
    ['finite_verb', 'subject', 'time'],
    ['subject', 'finite_verb', 'negation', 'time'],
    ['time', 'finite_verb', 'subject', 'negation'],
  ]);
});
