import { finnishReport } from '../domain/course/extension';
import { type Exercise } from '../domain/course/interaction';
import type { EvidenceRow, ProgressPresentation } from '../domain/course/progress';
import { translator } from './messages';
import type { CourseUnit } from '../domain/course/schema';
import type { Reference } from '../domain/course/references';
import type { AppLocale } from './locale';
import type { LearningLanguage } from '../domain/languages';
import fiExtensionVerbs from './course/finnish/extension/fi-ext-verbs.json';
import fiExtensionHousing from './course/finnish/extension/fi-ext-housing.json';
import fiExtensionShopping from './course/finnish/extension/fi-ext-shopping.json';
import fiExtensionPast from './course/finnish/extension/fi-ext-past.json';
import fiExtensionWork from './course/finnish/extension/fi-ext-work.json';
import fiExtensionArrangements from './course/finnish/extension/fi-ext-arrangements.json';
import fiExtensionVisits from './course/finnish/extension/fi-ext-visits.json';
import fiExtensionDates from './course/finnish/extension/fi-ext-dates.json';
import { finnishFoundations, finnishFoundationsReport } from './course/finnish';
import foodPreferences from './course/sv-food-and-preferences.json';
import restaurantRequests from './course/sv-at-the-restaurant.json';
import workingDay from './course/sv-work-and-professions.json';
import workHistory from './course/sv-talking-about-the-past-at-work.json';
import occasions from './course/sv-holidays-and-traditions.json';
import studyPlans from './course/sv-study-and-work-plans.json';
import smallTalk from './course/sv-small-talk-and-personal-belongings.json';
import invitations from './course/sv-invitations-and-etiquette.json';
import first_meetings from './course/foundations/first-meetings.json';
import personal_profiles from './course/foundations/personal-profiles.json';
import belongings from './course/foundations/belongings.json';
import daily_timetable from './course/foundations/daily-timetable.json';
import cafe_and_market from './course/foundations/cafe-and-market.json';
import leisure_plans from './course/foundations/leisure-plans.json';
import finished_events from './course/foundations/finished-events.json';
import people_close_to_me from './course/foundations/people-close-to-me.json';
import then_and_now from './course/foundations/then-and-now.json';

import choosingGoods from './course/extension/choosing-goods.json';
import sharingExperiences from './course/extension/sharing-experiences.json';
import weatherAndDates from './course/extension/weather-and-dates.json';
import transportChoices from './course/extension/transport-choices.json';
import routeChanges from './course/extension/route-changes.json';
import publicNotices from './course/extension/public-notices.json';
import keepingInTouch from './course/extension/keeping-in-touch.json';

type Copy = { sv: string; fi: string };
type LocalCopy = Readonly<Record<string, Copy | undefined>>;
type CounterpartCopy = Partial<Copy>;
type CounterpartCopies = Readonly<Record<string, CounterpartCopy | undefined>>;
type BlockCopy = { text?: Copy; translation?: CounterpartCopy; context?: Copy;
  exampleGlosses?: {
    templates: Record<AppLocale, string>;
    counterparts: Record<string, { en: string; fi?: string; sv?: string }>;
  };
};
type ExerciseCopy = {
  instruction: Copy;
  hint?: Copy;
  choices?: CounterpartCopies;
  legacyChoiceIds?: readonly string[];
  stimulus?: CounterpartCopy;
  preserve?: Copy;
  cueInstruction?: Copy;
  instructionWithSwedishCounterpart?: string;
  retainedEnglishCue?: boolean;
  cue?: { english: string; finnish?: string; swedish?: string; instructionEnglish: string };
  pairs?: Record<string, { leftText?: CounterpartCopy; rightText?: CounterpartCopy; feedback?: Copy; confirmation?: Copy; reveal?: Copy }>;
  checklist?: LocalCopy;
  feedback: { correct?: Copy; notSure?: Copy; other?: Copy; specific?: LocalCopy; near?: LocalCopy; contains?: LocalCopy; otherValidForm?: LocalCopy };
};
type CheckpointCopy = { heading: Copy; instruction: Copy; routes?: LocalCopy; repairs?: LocalCopy; repairLabels?: LocalCopy; context?: LocalCopy; facts?: LocalCopy };
type LessonCopy = {
  title: Copy;
  objective: Copy;
  completion: Copy;
  completionHeading?: Copy;
  nextRetrieval?: Copy;
  blocks: Record<string, Record<string, BlockCopy>>;
  exercises: Record<string, ExerciseCopy>;
  checkpoints: Record<string, CheckpointCopy>;
  senses?: Record<string, CounterpartCopies>;
};
type UnitCopy = {
  unitTitle: Copy;
  completion: { heading: Copy; body: Copy; fresh?: Copy; practice?: Copy; independentTurns?: LocalCopy;
    references?: Record<string, { title: Copy; lines?: LocalCopy }>;
  };
  lessons: Record<string, LessonCopy>;
  references: Record<string, { title?: Copy; meaning?: Copy }>;

};

const foundationsUnits: Readonly<Record<string, UnitCopy | undefined>> = {
  'unit.first-meetings': first_meetings,
  'unit.personal-profiles': personal_profiles,
  'unit.belongings': belongings,
  'unit.daily-timetable': daily_timetable,
  'unit.cafe-and-market': cafe_and_market,
  'unit.leisure-plans': leisure_plans,
  'unit.finished-events': finished_events,
  'unit.people-close-to-me': people_close_to_me,
  'unit.then-and-now': then_and_now,
};

const extensionUnits: Readonly<Record<string, UnitCopy | undefined>> = {
  'unit.choosing-goods': choosingGoods,
  'unit.sharing-experiences': sharingExperiences,
  'unit.weather-and-dates': weatherAndDates,
  'unit.transport-choices': transportChoices,
  'unit.route-changes': routeChanges,
  'unit.public-notices': publicNotices,
  'unit.keeping-in-touch': keepingInTouch,
};

export const authoredUnits: Readonly<Record<string, UnitCopy | undefined>> = {
  ...foundationsUnits,
  ...finnishFoundations,
  'unit.fi-ext-verbs': fiExtensionVerbs,
  'unit.fi-ext-housing': fiExtensionHousing,
  'unit.fi-ext-shopping': fiExtensionShopping,
  'unit.fi-ext-dates': fiExtensionDates,
  'unit.fi-ext-past': fiExtensionPast,
  'unit.fi-ext-visits': fiExtensionVisits,
  'unit.fi-ext-work': fiExtensionWork,
  'unit.fi-ext-arrangements': fiExtensionArrangements,
  ...extensionUnits,
  'unit.food-preferences': foodPreferences,
  'unit.restaurant-requests': restaurantRequests,
  'unit.working-day': workingDay,
  'unit.work-history': workHistory,
  'unit.shared-occasions': occasions,
  'unit.invitation-replies': invitations,
  'unit.small-talk': smallTalk,
  'unit.study-and-work-plans': studyPlans,
};

const pick = (locale: AppLocale, copy?: CounterpartCopy) => locale === 'en' ? undefined : copy?.[locale];

export function authoredEncounterSense(unitId: string, lessonId: string, stepId: string, wordId: string, locale: AppLocale, form?: string, sense?: string) {
  const senses = authoredUnits[unitId]?.lessons[lessonId]?.senses?.[stepId];
  return pick(locale, form && sense ? senses?.[JSON.stringify([wordId, form, sense])] ?? senses?.[wordId] : senses?.[wordId]);
}

type TeachingBlock = Extract<CourseUnit['lesson']['steps'][number], { blocks: unknown }>['blocks'][number];

function blockPresentation(block: TeachingBlock, copies: Record<string, BlockCopy> | undefined, locale: AppLocale, counterpart: AppLocale) {
  const local = block.id ? copies?.[block.id] : undefined;
  const translated = pick(counterpart, local?.translation);
  const translationLocale = translated ? counterpart : block.translation ? 'en' as const : undefined;
  if (!local) return { ...block, translationLocale };
  const translation = translated ?? block.translation;
  const examples = local.exampleGlosses;
  const text = examples && (locale !== 'en' || counterpart !== 'en')
    ? examples.templates[locale].replace(/\s*\{\{(\d+)\}\}\s*/gu, (_, id, offset, template: string) => {
        const word = examples.counterparts[id]?.[counterpart] ?? examples.counterparts[id]?.en;
        const left = offset > 0 && !/[(\s]/u.test(template[offset - 1]) ? ' ' : '';
        const end = offset + _.length;
        const right = end < template.length && !/[).,;:!?\s]/u.test(template[end]) ? ' ' : '';
        return left + '“' + word + '”' + right;
      })
    : pick(locale, local.text) ?? block.text;
  return { ...block, text,
    context: pick(locale, local.context) ?? block.context, translation, translationLocale };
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
  const safeCounterpart = counterpart === unit.language ? 'en' : counterpart;
  return {
    foundations: !!finnishFoundations[unit.unitId as keyof typeof finnishFoundations] || !!foundationsUnits[unit.unitId],
    title: pick(locale, lesson.title),
    objective: pick(locale, lesson.objective),
    completion: pick(locale, lesson.completion),
    completionHeading: pick(locale, lesson.completionHeading),
    nextRetrieval: pick(locale, lesson.nextRetrieval),
    unitCompletion: {
      heading: pick(locale, source.completion.heading),
      body: pick(locale, source.completion.body),
      turn: (id: string) => pick(locale, source.completion.independentTurns?.[id]),
      fresh: pick(locale, source.completion.fresh),
      practice: pick(locale, source.completion.practice),
      reference(title: string, value?: string) {
        const ref = source.completion.references?.[title];
        return value ? pick(locale, ref?.lines?.[value]) : pick(locale, ref?.title);
      },
    },
    blocks(stepId: string, blocks: TeachingBlock[]) {
      return blocks.map((block) => blockPresentation(block, lesson.blocks[stepId], locale, safeCounterpart));
    },
    sense(stepId: string, wordId: string, form?: string, sense?: string) {
      const senses = lesson.senses?.[stepId];
      const key = form && sense ? JSON.stringify([wordId, form, sense]) : wordId;
      const copy = senses?.[key] ?? senses?.[wordId];
      // Concept copy explains the forms in the interface language.
      if (wordId.startsWith('grammar.') || wordId.startsWith('spoken.'))
        return pick(locale, source.references[wordId]?.meaning) ?? pick(locale, copy) ?? sense;
      return pick(safeCounterpart, copy);
    },
    exercise(id: string, cueLocale: AppLocale = 'en', legacyChoiceLabels = false, expandedFoundationsCues = false) {
      const exercise = lesson.exercises[id];
      if (!exercise) return;
      const safeCue = cueLocale === unit.language ? 'en' : cueLocale;
      const retainsInlineCue = !!exercise.retainedEnglishCue && !(expandedFoundationsCues && safeCue === 'fi');
      const separateCue = retainsInlineCue ? undefined : exercise.cue;
      const translatedCue = safeCue === 'fi' ? separateCue?.finnish
        : safeCue === 'sv' ? separateCue?.swedish : undefined;
      return {
        instruction: separateCue
          ? pick(locale, exercise.cueInstruction) ?? separateCue.instructionEnglish
          : pick(locale, exercise.instruction) ?? (safeCue === 'sv' ? exercise.instructionWithSwedishCounterpart : undefined),
        retainedEnglishCue: retainsInlineCue,
        inlineTargetLanguage: exercise.retainedEnglishCue && translatedCue ? unit.language : undefined,
        cue: separateCue && { text: translatedCue ?? separateCue.english,
          locale: translatedCue ? safeCue : 'en' as const },
        stimulus: pick(safeCue, exercise.stimulus),
        stimulusLocale: exercise.stimulus ? safeCue : undefined,
        preserve: pick(locale, exercise.preserve),
        pair: (id: string, field: 'leftText' | 'rightText' | 'feedback' | 'confirmation' | 'reveal') =>
          pick(field === 'leftText' || field === 'rightText' ? safeCue : locale, exercise.pairs?.[id]?.[field]),
        hint: pick(locale, exercise.hint),
        choice: (id: string) => pick(
          legacyChoiceLabels && exercise.legacyChoiceIds?.includes(id) ? locale : safeCue,
          exercise.choices?.[id],
        ),
        checklist: (id: string) => pick(locale, exercise.checklist?.[id]),
        feedback(kind: keyof ExerciseCopy['feedback'], key?: string) {
          const field = exercise.feedback[kind];
          return pick(locale, key === undefined ? field as Copy | undefined : (field as LocalCopy | undefined)?.[key]);
        },
      };
    },
    checkpoint(id: string) {
      const checkpoint = lesson.checkpoints?.[id];
      if (!checkpoint) return;
      return {
        heading: pick(locale, checkpoint.heading), instruction: pick(locale, checkpoint.instruction),
        route: (route: string) => pick(locale, checkpoint.routes?.[route]),
        repair: (exercise: string) => pick(locale, checkpoint.repairs?.[exercise]),
        repairLabel: (exercise: string) => pick(locale, checkpoint.repairLabels?.[exercise]),
        context: (variant: string, cueLocale: AppLocale) => pick(cueLocale, checkpoint.context?.[variant]),
        fact: (exercise: string, cueLocale: AppLocale) => pick(cueLocale, checkpoint.facts?.[exercise]),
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
  const safeCounterpart = counterpart === ref.language ? 'en' : counterpart;
  const meaningLocale = ref.language === 'fi' && ref.category === 'expressions' ? safeCounterpart : locale;
  const meaning = copy
    ? pick(meaningLocale, copy.meaning)
    : ref.wordId ? authoredEncounterSense(origin.unitId, origin.lessonId, origin.stepId, ref.wordId, safeCounterpart, ref.title, ref.meaning) : undefined;
  return {
    ...ref,
    title: pick(locale, copy?.title) ?? ref.title,
    meaning: meaning ?? ref.meaning,
    blocks: ref.blocks.map((block) => {
      const current = lesson.blocks[origin.stepId];
      const id = block.id;
      const source = ref.language === 'fi' && id && !current?.[id]
        ? Object.values(lesson.blocks).find((step) => Object.hasOwn(step, id))
        : current;
      return blockPresentation(block, source, locale, safeCounterpart);
    }),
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
  if (locale === 'en') return;
  const presentation = authoredPresentation(unit, locale, 'en');
  const copy = presentation?.exercise(exercise.id);
  if (!copy) return;
  const { outcome } = row;
  if (outcome.pair) {
    const pair = exercise.kind === 'matching' && exercise.pairs.find(({ id }) => id === outcome.pair?.id);
    if (pair) {
      for (const field of ['feedback', 'confirmation', 'reveal'] as const) {
        if (pair[field] === outcome.feedback) return copy.pair(pair.id, field);
      }
    }
  }
  for (const kind of ['correct', 'notSure', 'other'] as const) {
    if (exercise.feedback[kind] === outcome.feedback) return copy.feedback(kind);
  }
  for (const kind of ['specific', 'near', 'contains', 'otherValidForm'] as const) {
    const key = Object.keys(exercise.feedback[kind] ?? {}).find((id) => exercise.feedback[kind]?.[id] === outcome.feedback);
    if (key) return copy.feedback(kind, key);
  }
}

type ReportRow = { turn: string; dimension?: string; detail: string; label: string; modelOpened: boolean };

export function foundationsReportLabel(locale: AppLocale, row: ReportRow, language: LearningLanguage = 'sv') {
  return writingReportLabel(locale, row, language === 'fi' ? finnishFoundationsReport : then_and_now.report);
}

export function extensionReportLabel(locale: AppLocale, row: ReportRow & { id?: string }, language: LearningLanguage = 'sv') {
  const sample = language === 'fi' ? finnishReport.samples.find(({ id }) => id === row.id) : undefined;
  const key = row.dimension ? row.turn + '/' + row.dimension : row.turn;
  return writingReportLabel(locale, row, sample ? { [key]: sample.task } : keepingInTouch.report, sample?.revisitLessonId);
}

function writingReportLabel(locale: AppLocale, row: ReportRow, report: LocalCopy, revisitLessonId?: string) {
  const { detail, label, turn, dimension, modelOpened } = row;
  const translation = pick(locale, report[dimension ? turn + '/' + dimension : turn] ?? report[turn]);
  const { t } = translator(locale);
  const names: Record<string, string> = {
    'With support': t('course.foundationWithSupport'),
    'Understood in writing': t('course.foundationUnderstood'),
    'Communicated independently in writing': t('course.foundationIndependent'),
    'Worth revisiting': t('course.foundationRevisit'),
    'Not yet verified': t('course.foundationUnverified'),
  };
  return {
    detail: modelOpened && translation ? t('course.foundationModelOpened', { task: translation }) : translation || detail,
    label: names[label] ?? label,
    revisit: label === 'Worth revisiting',
    ...(revisitLessonId ? { revisitLessonId } : {}),
  };
}
