import type { LearningLanguage } from '../languages';
import { getVocabularyItem } from '../vocabulary/registry';
import { introductionForms, courseLessons, unitLessons } from './index';
import type { CourseUnit } from './schema';
import { grammarEnrichment, type GrammarEnrichment } from './grammar-enrichment';

export const categories = {
  grammar: 'Grammar',
  vocabulary: 'Vocabulary',
  expressions: 'Useful expressions',
  spoken: 'Spoken-language notes',
} as const;
export type Category = keyof typeof categories;
export function isCategory(value: unknown): value is Category {
  return typeof value === 'string' && Object.hasOwn(categories, value);
}
export type Encounter = {
  lessonId: string;
  stepId: string;
  target: string;
  form: string;
  sense: string;
};
type ReadingStep = Extract<CourseUnit['lesson']['steps'][number], { blocks: unknown }>;
type Source = { lessonId: string; title: string; unit: string; unitId?: string };
export type Reference = {
  language: LearningLanguage;
  id: string;
  category: Category;
  title: string;
  meaning: string;
  met: boolean;
  wordId?: string;
  role?: 'recognition' | 'production';
  origin?: { lessonId: string; unitId: string; stepId: string };
  blocks: ReadingStep['blocks'];
  sources: Source[];
  grammar?: GrammarEnrichment;
};
const titles: Record<string, string> = {
  'grammar.direct-yes-no-question': 'Asking a direct question',
  'grammar.subject-first-negation': 'Using inte after the verb',
  'step.personal-profiles.stress-the-missing-detail': 'Stress on the missing detail',
  'grammar.demonstratives-tama-tuo-se': 'Pointing and referring back',
  'grammar.kuka-mika-distinction': 'Asking who or what',
  'grammar.han-person-reference': 'Referring to a person with hän',
  'grammar.yes-no-ko-ko': 'Three yes/no question forms',
  'grammar.negative-en': 'Saying what you do not do',
  'step.people-and-things.this-that-it.spoken-tama-tuo': 'Everyday tää and toi',
  'step.people-and-things.who-is-that.spoken-han-se': 'Se in casual conversation',
  'grammar.personal-pronouns-mina-sina': 'Personal pronouns',
  'grammar.olla-present-1sg-2sg': 'The present forms of olla',
  'grammar.subject-omission-awareness': 'When the pronoun can be left out',
  'grammar.vowel-length-awareness': 'Written vowel length',
  'grammar.vowel-harmony-awareness': 'A first look at vowel harmony',
  'step.hello.i-am-you-are.spoken-recognition': 'Everyday spoken forms',
  'step.first-meetings.notice-length': 'Sound length in tack',
  'step.first-meetings.stress-in-heter': 'Stress in heter',
  'step.first-meetings.two-question-melodies': 'Two friendly questions',
  'step.first-meetings.letters-on-a-badge': 'Letters on a name badge',
};
// Several concepts share one teaching step. Select the relevant authored paragraphs
// and their preceding examples so each reference answers a distinct question.
function grammarBlocks(unit: CourseUnit, step: ReadingStep, target: string) {
  const prior = (suffix: string) =>
    unit.lesson.steps.flatMap((s) =>
      s.id === 'step.hello.i-am-you-are.' + suffix && 'blocks' in s ? s.blocks : [],
    );
  switch (target) {
    case 'grammar.han-person-reference':
      return unit.lesson.steps.flatMap((s) =>
        s.id.endsWith('.who-and-one-person') && 'blocks' in s ? s.blocks : [],
      );
    case 'grammar.personal-pronouns-mina-sina':
      return prior('people-words');
    case 'grammar.olla-present-1sg-2sg':
      return [...prior('meet-olla'), ...step.blocks.slice(0, 2)];
    case 'grammar.subject-omission-awareness':
      return step.blocks.slice(2);
    default:
      return step.blocks;
  }
}
function occurrence(target: string, form: string, sense: string) {
  return JSON.stringify([target, form, sense]);
}

export function referenceIndex(
  language: LearningLanguage,
  encounters: Encounter[],
  readSteps: Set<string>,
  lessons = courseLessons(language),
) {
  const refs = new Map<string, Reference>();
  const seen = new Set(
    encounters.map((e) =>
      JSON.stringify([e.lessonId, e.stepId, occurrence(e.target, e.form, e.sense)]),
    ),
  );
  for (const unit of lessons) {
    const { lesson } = unit;
    function add(
      id: string,
      category: Category,
      title: string,
      meaning: string,
      met: boolean,
      stepId: string,
      blocks: ReadingStep['blocks'],
      wordId?: string,
      role?: Reference['role'],
    ) {
      const ref =
        refs.get(id) ??
        ({
          id,
          language,
          category,
          title,
          meaning,
          met,
          blocks: [],
          sources: [],
          origin: { lessonId: lesson.id, unitId: unit.unitId, stepId },
          wordId,
          role,
          ...(category === 'grammar' && grammarEnrichment(language, id) ? { grammar: grammarEnrichment(language, id) } : {}),
        } as Reference);
      if (met && role) ref.role = role;
      ref.met ||= met;
      if (!ref.sources.some((s) => s.lessonId === lesson.id))
        ref.sources.push({ lessonId: lesson.id, title: lesson.title, unit: unit.unitTitle, unitId: unit.unitId });
      for (const block of blocks)
        if (!ref.blocks.some((b) => b.text === block.text && b.translation === block.translation))
          ref.blocks.push(block);
      refs.set(id, ref);
    }
    for (const step of lesson.steps) {
      if (!('blocks' in step)) continue;
      if (step.kind === 'spoken_note')
        add(
          step.id,
          'spoken',
          titles[step.id] ?? lesson.title,
          '',
          readSteps.has(step.id),
          step.id,
          step.blocks,
        );
      for (const { target, form, sense, role } of introductionForms(unit, step)) {
        const key = occurrence(target, form, sense);
        const met = seen.has(JSON.stringify([lesson.id, step.id, key]));
        const word = unit.vocabulary.find((w) => w.wordId === target);
        if (word && met && role !== 'support' && getVocabularyItem(word))
          add(key, 'vocabulary', form, sense, true, step.id, step.blocks, target, role);
        if (target.startsWith('grammar.'))
          add(
            target,
            'grammar',
            titles[target] ?? form,
            form + ' · ' + sense,
            met,
            step.id,
            grammarBlocks(unit, step, target),
          );
        if (target.startsWith('phrase.'))
          add(
            target,
            'expressions',
            form,
            sense,
            met,
            step.id,
            step.blocks,
            undefined,
            role === 'support' ? undefined : role,
          );
      }
    }
    // Reuse is part of the source trail even when an exercise introduces no new reference.
    const linked = new Set(
      lesson.exercises
        .flatMap((e) => e.linked)
        .concat(lesson.steps.flatMap((s) => ('linked' in s ? s.linked : []))),
    );
    for (const ref of refs.values())
      if (!ref.wordId && linked.has(ref.id) && !ref.sources.some((s) => s.lessonId === lesson.id))
        ref.sources.push({ lessonId: lesson.id, title: lesson.title, unit: unit.unitTitle, unitId: unit.unitId });
  }
  return [...refs.values()].sort((a, b) => Number(b.met) - Number(a.met));
}
export const normalizeSearch = (value: string) =>
  value.replace(/\*\*/g, '').normalize('NFC').trim().toLowerCase();
export function searchReferences(
  refs: Reference[], query: string, category?: Category,
  aliases?: (reference: Reference) => string[],
) {
  const needle = normalizeSearch(query);
  return refs.filter(
    (r) =>
      (!category || r.category === category) &&
      [
        r.title,
        r.meaning,
        ...aliases?.(r) ?? [],
        ...(r.grammar ? [
          ...Object.values(r.grammar.title), ...Object.values(r.grammar.terminology),
          ...Object.values(r.grammar.description), ...Object.values(r.grammar.aliases).flat(), ...r.grammar.forms,
        ] : []),
        ...r.blocks.flatMap((b) => [b.text, b.translation ?? '', b.context ?? '']),
      ].some((t) => normalizeSearch(t).includes(needle)),
  );
}
export function reachedWords(language: LearningLanguage, unitId: string, encounters: Encounter[]) {
  const units = unitLessons(language, unitId);
  const ids = new Set(units.map((u) => u.lesson.id));
  const words = new Map<
    string,
    { item: NonNullable<ReturnType<typeof getVocabularyItem>>; forms: Reference[] }
  >();
  for (const ref of referenceIndex(
    language,
    encounters.filter((e) => ids.has(e.lessonId)),
    new Set(),
    units,
  )) {
    if (!ref.wordId) continue;
    const item = getVocabularyItem({ languageId: language, wordId: ref.wordId });
    if (!item) continue;
    const row = words.get(item.wordId) ?? { item, forms: [] };
    row.forms.push(ref);
    words.set(item.wordId, row);
  }
  return [...words.values()];
}
