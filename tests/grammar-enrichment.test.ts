import { courseLessons, packageRevision } from '@/domain/course';
import { educationalBlockSchema, grammarAssistance, grammarEnrichment, grammarTeaching, validateGrammarEnrichments } from '@/domain/course/grammar-enrichment';
import { referenceIndex, searchReferences } from '@/domain/course/references';
import { evaluate } from '@/domain/course/interaction';

const fi = 'grammar.inessive-ssa-ssa';
const sv = 'grammar.time-first-main-clause';

it('enriches existing references without requiring encounters or changing course packages', () => {
  for (const [language, id, terms] of [
    ['fi', fi, ['inessive', 'location', '-ssa', '-ssä', 'inessiivi', 'inessiv']],
    ['sv', sv, ['V2', 'verb second', 'word order', 'sanajärjestys', 'ordföljd']],
  ] as const) {
    const refs = referenceIndex(language, [], new Set());
    const ref = refs.find((r) => r.id === id)!;
    expect(ref.met).toBe(false);
    expect(ref.grammar).toEqual(grammarEnrichment(language, id));
    for (const term of terms)
      expect(searchReferences(refs, term, 'grammar').some((r) => r.id === id)).toBe(true);
    for (const related of ref.grammar!.relatedConceptIds)
      expect(refs.some((r) => r.id === related)).toBe(true);
    expect(refs.some((r) => r.category === 'grammar' && !r.grammar)).toBe(true);
  }
  expect(grammarEnrichment('sv', fi)).toBeUndefined();
  expect(grammarEnrichment('fi', sv)).toBeUndefined();
  expect(packageRevision('fi')).toBe(13);
  expect(packageRevision('sv')).toBe(17);
});

it('validates morphology and multiword constituents, including stem alternation', () => {
  const block = grammarTeaching('fi', 'step.where-are-you.saying-in.inessive')[0];
  expect(block).toMatchObject({ kind: 'word_transformation', result: 'talossa' });
  if (block.kind !== 'word_transformation') throw Error('Expected transformation');
  expect(educationalBlockSchema.safeParse({ ...block, original: 'kauppa', result: 'kaupassa',
    segments: [{ text: 'kau' }, { text: 'p', emphasis: 'stem' }, { text: 'a' }, { text: 'ssa', emphasis: 'ending' }],
  }).success).toBe(true);
  expect(educationalBlockSchema.safeParse({ ...block, result: 'wrong' }).success).toBe(false);
  const comparison = grammarTeaching('sv', 'step.daily-timetable.time-takes-one-place')[0];
  if (comparison.kind !== 'sentence_comparison') throw Error('Expected comparison');
  expect(comparison.sentences[1].constituents[0].text).toBe('Klockan åtta');
  expect(comparison.sentences[1].constituents[1].role).toBe('finite_verb');
  expect(educationalBlockSchema.safeParse({ ...comparison, sentences: [
    { ...comparison.sentences[0], text: 'wrong' }, comparison.sentences[1],
  ] }).success).toBe(false);
});

it('rejects invalid ownership, references, duplicate entries and incomplete translations', () => {
  const fixture = grammarEnrichment('fi', fi)!;
  expect(() => validateGrammarEnrichments([fixture, fixture])).toThrow();
  expect(() => validateGrammarEnrichments([{ ...fixture, language: 'sv' }])).toThrow();
  expect(() => validateGrammarEnrichments([{ ...fixture, relatedConceptIds: [sv] }])).toThrow();
  expect(() => validateGrammarEnrichments([{ ...fixture, title: { en: 'Only English' } }])).toThrow();
  expect(() => validateGrammarEnrichments([{ ...fixture, assistance: [{ ...fixture.assistance[0], exerciseId: 'missing' }] }])).toThrow();
});

it('resolves non-revealing assistance without modifying exercise evaluation or hint contracts', () => {
  for (const [language, conceptId, exerciseId] of [
    ['fi', fi, 'ex.where-are-you.location-review.final-in-shop'],
    ['sv', sv, 'ex.daily-timetable.type-a-new-time-led-entry'],
  ] as const) {
    const unit = courseLessons(language).find((u) => u.lesson.exercises.some((e) => e.id === exerciseId))!;
    const exercise = unit.lesson.exercises.find((e) => e.id === exerciseId)!;
    const before = JSON.stringify(exercise);
    const assistance = grammarAssistance(language, exerciseId);
    expect(assistance).toHaveLength(1);
    expect(assistance[0].conceptId).toBe(conceptId);
    for (const text of Object.values(assistance[0].explanation))
      for (const answer of exercise.accepted)
        expect(text.toLowerCase()).not.toContain(answer.toLowerCase().replace(/\.$/u, ''));
    expect(exercise.hint).toBeNull();
    expect(evaluate(unit.lesson, exercise, unit.source.contentRevision, exercise.id, exercise.accepted[0], false).classification).toBe('accepted');
    expect(JSON.stringify(exercise)).toBe(before);
  }
  expect(grammarAssistance('fi', 'missing')).toEqual([]);
});
