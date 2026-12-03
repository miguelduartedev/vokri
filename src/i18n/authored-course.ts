import { normalizeResponse, type Exercise } from '../domain/course/interaction';
import type { EvidenceRow, ProgressPresentation } from '../domain/course/progress';
import { translator } from './messages';
import type { CourseUnit } from '../domain/course/schema';
import type { Reference } from '../domain/course/references';
import type { AppLocale } from './locale';
import occasions from './course/sv-holidays-and-traditions.json';
import studyPlans from './course/sv-study-and-work-plans.json';
import smallTalk from './course/sv-small-talk-and-personal-belongings.json';
import invitations from './course/sv-invitations-and-etiquette.json';

type Copy = { sv: string; fi: string };
type LocalCopy = Readonly<Record<string, Copy | undefined>>;
type BlockCopy = { text?: Copy; translation?: Copy; context?: Copy };
type ExerciseCopy = {
  instruction: Copy;
  hint?: Copy;
  choices?: LocalCopy;
  checklist?: LocalCopy;
  feedback: { correct: Copy; notSure: Copy; other: Copy; specific: LocalCopy };
};
type CheckpointCopy = { heading: Copy; instruction: Copy; routes: LocalCopy; repairs: LocalCopy };
type LessonCopy = {
  title: Copy;
  objective: Copy;
  completion: Copy;
  blocks: Record<string, Record<string, BlockCopy>>;
  exercises: Record<string, ExerciseCopy>;
  checkpoints: Record<string, CheckpointCopy>;
  senses: Record<string, LocalCopy>;
};
type UnitCopy = {
  unitTitle: Copy;
  completion: { heading: Copy; body: Copy; independentTurns: LocalCopy };
  lessons: Record<string, LessonCopy>;
  references: Record<string, { title: Copy; meaning: Copy; lesson: string; step: string }>;
  vocabulary: Record<string, { fi: { meaning: string } }>;
};

export const authoredUnits: Readonly<Record<string, UnitCopy | undefined>> = {
  'unit.shared-occasions': occasions,
  'unit.invitation-replies': invitations,
  'unit.small-talk': smallTalk,
  'unit.study-and-work-plans': studyPlans,
};

const pick = (locale: AppLocale, copy?: Copy) => locale === 'en' ? undefined : copy?.[locale];

export function authoredEncounterSense(unitId: string, lessonId: string, stepId: string, wordId: string, locale: AppLocale) {
  return pick(locale, authoredUnits[unitId]?.lessons[lessonId]?.senses[stepId]?.[wordId]);
}

type TeachingBlock = Extract<CourseUnit['lesson']['steps'][number], { blocks: unknown }>['blocks'][number];

function blockPresentation(block: TeachingBlock, copies: Record<string, BlockCopy> | undefined, locale: AppLocale, counterpart: AppLocale) {
  const local = block.id ? copies?.[block.id] : undefined;
  if (!local) return block;
  // A Swedish example retains its original words. Only a distinct counterpart can translate it.
  const translation = counterpart === 'fi' ? local.translation?.fi ?? block.translation : block.translation;
  return { ...block, text: pick(locale, local.text) ?? block.text,
    context: pick(locale, local.context) ?? block.context, translation };
}

export function unitTitle(unit: Pick<CourseUnit, 'unitId' | 'unitTitle'>, locale: AppLocale) {
  return pick(locale, authoredUnits[unit.unitId]?.unitTitle) ?? unit.unitTitle;
}

export function authoredLessonTitle(lessonId: string, locale: AppLocale) {
  for (const unit of Object.values(authoredUnits)) {
    const title = pick(locale, unit?.lessons[lessonId]?.title);
    if (title) return title;
  }
}

export function authoredPresentation(unit: CourseUnit, locale: AppLocale, counterpart: AppLocale) {
  const source = authoredUnits[unit.unitId];
  const lesson = source?.lessons[unit.lesson.id];
  if (!source || !lesson) return;
  return {
    title: pick(locale, lesson.title),
    objective: pick(locale, lesson.objective),
    completion: pick(locale, lesson.completion),
    unitCompletion: {
      heading: pick(locale, source.completion.heading),
      body: pick(locale, source.completion.body),
      turn: (id: string) => pick(locale, source.completion.independentTurns[id]),
    },
    blocks(stepId: string, blocks: TeachingBlock[]) {
      return blocks.map((block) => blockPresentation(block, lesson.blocks[stepId], locale, counterpart));
    },
    sense: (stepId: string, wordId: string) => pick(counterpart, lesson.senses[stepId]?.[wordId]),
    exercise(id: string) {
      const exercise = lesson.exercises[id];
      if (!exercise) return;
      return {
        instruction: pick(locale, exercise.instruction),
        hint: pick(locale, exercise.hint),
        choice: (id: string) => pick(locale, exercise.choices?.[id]),
        checklist: (id: string) => pick(locale, exercise.checklist?.[id]),
        feedback(kind: keyof ExerciseCopy['feedback'], key?: string) {
          return pick(locale, kind === 'specific' ? exercise.feedback.specific[key ?? ''] : exercise.feedback[kind]);
        },
      };
    },
    checkpoint(id: string) {
      const checkpoint = lesson.checkpoints[id];
      if (!checkpoint) return;
      return {
        heading: pick(locale, checkpoint.heading), instruction: pick(locale, checkpoint.instruction),
        route: (route: string) => pick(locale, checkpoint.routes[route]),
        repair: (exercise: string) => pick(locale, checkpoint.repairs[exercise]),
      };
    },
  };
}

export function authoredReference(ref: Reference, locale: AppLocale, counterpart: AppLocale): Reference {
  const origin = ref.origin;
  const unit = origin && authoredUnits[origin.unitId];
  const lesson = origin && unit?.lessons[origin.lessonId];
  if (!origin || !unit || !lesson) return ref;
  const copy = unit.references[ref.id];
  const meaning = copy
    ? pick(locale, copy.meaning)
    : ref.wordId ? authoredEncounterSense(origin.unitId, origin.lessonId, origin.stepId, ref.wordId, counterpart) : undefined;
  return {
    ...ref,
    title: pick(locale, copy?.title) ?? ref.title,
    meaning: meaning ?? ref.meaning,
    blocks: ref.blocks.map((block) => blockPresentation(block, lesson.blocks[origin.stepId], locale, counterpart)),
    sources: ref.sources.map((row) => ({
      ...row,
      title: authoredLessonTitle(row.lessonId, locale) ?? row.title,
      unit: row.unitId ? unitTitle({ unitId: row.unitId, unitTitle: row.unit }, locale) : row.unit,
    })),
  };
}

const dimensionNames: LocalCopy = {
  Actor: { sv: 'Person', fi: 'Henkilö' },
  Owner: { sv: 'Ägare', fi: 'Omistaja' },
  Object: { sv: 'Sak', fi: 'Tavara' },
  Number: { sv: 'Singular eller plural', fi: 'Yksikkö tai monikko' },
  Reflexive: { sv: 'Reflexivt possessiv', fi: 'Refleksiivinen possessiivi' },
  Agreement: { sv: 'Böjning', fi: 'Taivutus' },
  Intention: { sv: 'Avsikt', fi: 'Aikomus' },
  Schedule: { sv: 'Schema', fi: 'Aikataulu' },
  Action: { sv: 'Handling', fi: 'Toimi' },
  Date: { sv: 'Datum', fi: 'Päivämäärä' },
  Feasibility: { sv: 'Genomförbarhet', fi: 'Toteutettavuus' },
  Requirement: { sv: 'Krav', fi: 'Vaatimus' },
  Optional: { sv: 'Frivillig uppgift', fi: 'Vapaaehtoinen tieto' },
  Preference: { sv: 'Val', fi: 'Valinta' },
  Task: { sv: 'Arbetsuppgift', fi: 'Työtehtävä' },
  'Time question': { sv: 'Fråga om tid', fi: 'Aikaa koskeva kysymys' },
  'Place question': { sv: 'Fråga om plats', fi: 'Paikkaa koskeva kysymys' },
  Place: { sv: 'Plats', fi: 'Paikka' },
  Time: { sv: 'Tid', fi: 'Aika' },
  Venue: { sv: 'Mötesplats', fi: 'Tapaamispaikka' },
  'Reported construction': { sv: 'Återgivet tal', fi: 'Referointi' },
  'Place relative': { sv: 'Relativ platsbisats', fi: 'Paikkaa kuvaava relatiivilause' },
  'Temporal clause': { sv: 'Tidsbisats', fi: 'Ajan sivulause' },
  'Subject relative': { sv: 'Relativ bisats med som som subjekt', fi: 'Som relatiivilauseen subjektina' },
  Acceptance: { sv: 'Tacka ja', fi: 'Kutsun hyväksyminen' },
  'Offered action': { sv: 'Erbjuden hjälp', fi: 'Tarjottu apu' },
  'Reason clause': { sv: 'Orsaksbisats', fi: 'Perustelua ilmaiseva sivulause' },
  Inquiry: { sv: 'Fråga', fi: 'Kysymys' },
  'Embedded order': { sv: 'Bisatsordföljd', fi: 'Sivulauseen sanajärjestys' },
  Condition: { sv: 'Villkor', fi: 'Ehto' },
  Decision: { sv: 'Besked', fi: 'Päätös' },
  Reason: { sv: 'Skäl', fi: 'Syy' },
  'Alternative time': { sv: 'Alternativ tid', fi: 'Vaihtoehtoinen aika' },
  'Confirmation status': { sv: 'Bekräftelse', fi: 'Vahvistuksen tila' },
  'Next action': { sv: 'Nästa steg', fi: 'Seuraava vaihe' },
  'Plan status': { sv: 'Planens status', fi: 'Suunnitelman tila' },
  'Group size': { sv: 'Antal gäster', fi: 'Vieraiden määrä' },
};

export function authoredProgress(
  item: ProgressPresentation, unit: CourseUnit, exercise: Exercise, row: EvidenceRow, locale: AppLocale,
): ProgressPresentation {
  if (locale === 'en') return item;
  const presentation = authoredPresentation(unit, locale, 'en');
  const copy = presentation?.exercise(exercise.id);
  if (!copy) return item;
  const { t } = translator(locale);
  const { outcome, raw } = row;
  let description;
  if (exercise.kind === 'text_input' && exercise.selfCheck) {
    description = raw == null ? t('course.practiceModelOpened') : t('course.practiceCompared', { answer: raw });
  } else {
    const feedback = authoredFeedbackFor(unit, exercise, row, locale) ?? item.description;
    const displayed = raw != null && exercise.kind === 'multiple_choice' ? copy.choice(raw) ??
      exercise.choices.find(({ id }) => id === raw)?.text : raw;
    description = displayed && exercise.kind !== 'token_build'
      ? t('course.progressWithResponse', { answer: displayed, feedback })
      : feedback;
  }
  return {
    ...item, description, prompt: copy.instruction ?? item.prompt,
    source: presentation?.title ?? item.source,
    title: pick(locale, dimensionNames[exercise.capabilityDimension ?? '']) ?? presentation?.title ?? item.title,
    dimensions: Object.entries(outcome.dimensions ?? {}).map(([axis, result]) => t('course.localDimensionResult', {
      dimension: pick(locale, dimensionNames[axis]) ?? axis,
      result: t(result === 'demonstrated' && outcome.assistedDimensions?.includes(axis)
        ? 'course.localSupported' : `course.localResult.${result}`),
    })),
  };
}

export function authoredFeedbackFor(unit: CourseUnit, exercise: Exercise, row: Pick<EvidenceRow, 'outcome' | 'raw'>, locale: AppLocale) {
  const copy = authoredPresentation(unit, locale, 'en')?.exercise(exercise.id);
  if (!copy) return;
  const { raw, outcome } = row;
  if (outcome.classification === 'accepted') return copy.feedback('correct');
  if (outcome.classification === 'not_sure') return copy.feedback('notSure');
  if (outcome.classification === 'conflict' && raw !== null) {
    const key = exercise.kind === 'multiple_choice' ? raw :
      Object.keys(exercise.feedback.specific).find((key) =>
        normalizeResponse(key, unit.lesson.normalization) === normalizeResponse(raw, unit.lesson.normalization));
    const specific = copy.feedback('specific', key);
    if (specific) return specific;
  }
  return copy.feedback('other');
}
