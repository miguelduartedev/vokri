import finnish from '../../content/course/fi-hello.json';
import swedish from '../../content/course/sv-hello.json';
import fiHello from '../../content/course/fi-hello-unit.json';
import svHello from '../../content/course/sv-hello-unit.json';
import fiPeople from '../../content/course/fi-people-and-things.json';
import svProfiles from '../../content/course/sv-who-are-you.json';
import fiActions from '../../content/course/fi-everyday-actions.json';
import svBelongings from '../../content/course/sv-people-and-things.json';
import fiLocations from '../../content/course/fi-where-are-you.json';
import svTimetable from '../../content/course/sv-your-everyday-life.json';
import fiExtensionVerbs from '../../content/course/fi-ext-verbs.json';
import fiExtensionHousing from '../../content/course/fi-ext-housing.json';
import fiExtensionShopping from '../../content/course/fi-ext-shopping.json';
import fiExtensionPast from '../../content/course/fi-ext-past.json';
import fiExtensionWork from '../../content/course/fi-ext-work.json';
import fiExtensionArrangements from '../../content/course/fi-ext-arrangements.json';
import fiExtensionVisits from '../../content/course/fi-ext-visits.json';
import fiExtensionDates from '../../content/course/fi-ext-dates.json';
import { extensionStages } from './extension';
import fiDirections from '../../content/course/fi-getting-around.json';
import fiDescriptions from '../../content/course/fi-people-and-descriptions.json';
import fiDailyLife from '../../content/course/fi-daily-life.json';
import fiFood from '../../content/course/fi-food-and-quantities.json';
import svStage from '../../content/course/sv-people-then-and-now.json';
import svFamily from '../../content/course/sv-family-and-relationships.json';
import svFinishedEvents from '../../content/course/sv-what-did-you-do.json';
import svFreeTime from '../../content/course/sv-free-time.json';
import svShopping from '../../content/course/sv-shopping-and-fika.json';
import svListings from '../../content/course/sv-shopping-and-comparisons.json';
import svExperiences from '../../content/course/sv-experiences-and-memories.json';
import svWeather from '../../content/course/sv-weather-and-dates.json';
import svTransport from '../../content/course/sv-getting-around.json';
import svDirectionsPlanning from '../../content/course/sv-directions-and-travel-planning.json';
import svNotices from '../../content/course/sv-sweden-in-everyday-notices.json';
import svFriends from '../../content/course/sv-friends-and-digital-life.json';
import svFoodPreferences from '../../content/course/sv-food-and-preferences.json';
import svRestaurant from '../../content/course/sv-at-the-restaurant.json';
import svWork from '../../content/course/sv-work-and-professions.json';
import svWorkHistory from '../../content/course/sv-talking-about-the-past-at-work.json';
import svOccasions from '../../content/course/sv-holidays-and-traditions.json';
import svStudyPlans from '../../content/course/sv-study-and-work-plans.json';
import svSmallTalk from '../../content/course/sv-small-talk-and-personal-belongings.json';
import svInvitationReplies from '../../content/course/sv-invitations-and-etiquette.json';
import type { LearningLanguage } from '../languages';
import { unitSchema, exerciseSchema, type CourseUnit } from './schema';

const openings = { fi: finnish, sv: swedish };
const hello = { fi: fiHello, sv: svHello };
const manifests = {
  fi: { revision: 13, following: [fiPeople, fiActions, fiLocations, fiFood, fiDailyLife, fiDescriptions, fiDirections, fiExtensionVerbs, fiExtensionHousing, fiExtensionShopping, fiExtensionDates, fiExtensionPast, fiExtensionVisits, fiExtensionWork, fiExtensionArrangements] },
  sv: { revision: 17, following: [svProfiles, svBelongings, svTimetable, svShopping, svFreeTime, svFinishedEvents, svFamily, svStage, svListings, svExperiences, svWeather, svTransport, svDirectionsPlanning, svNotices, svFriends, svFoodPreferences, svRestaurant, svWork, svWorkHistory, svOccasions, svInvitationReplies, svSmallTalk, svStudyPlans] },
};
type Completion = {
  heading: string;
  body: string;
  fresh?: string;
  practice?: string;
  independentTurn?: { turn: string; copy: string };
  independentTurns?: { turn: string; copy: string; dimension?: string }[];
  references?: { title: string; lines: string[] }[];
};
type UnitPackage = {
  unitId: string;
  unitTitle: string;
  stageId: CourseUnit['stageId'];
  stageTitle: string;
  lessons: CourseUnit[];
  completion: Completion;
  reviewBank: ReturnType<typeof exerciseSchema.parse>[];
};
export const a2FoundationsPlan = {
  stageId: 'stage.a2-confidence',
  units: 8,
  lessons: 44,
} as const;

const swedishStageTitles: Partial<Record<CourseUnit['stageId'], string>> = {
  [a2FoundationsPlan.stageId]: 'A2 Foundations — Building confidence',
};

const cache = new Map<LearningLanguage, UnitPackage[]>();

function lookup<T>(registry: Map<string, T>, id: string) {
  const target = registry.get(id);
  if (!target) throw Error('Unknown reused course target ' + id);
  return target;
}

export function courseUnits(language: LearningLanguage): UnitPackage[] {
  const cached = cache.get(language);
  if (cached) return cached;
  const first = unitSchema.parse(openings[language]);
  const initial = {
    ...hello[language],
    unitId: first.unitId,
    unitTitle: first.unitTitle,
    language,
    stageId: first.stageId,
    courseId: first.courseId,
    source: first.source,
    reuseVocabulary: [] as string[],
    reusePhrases: [] as string[],
    participation: {},
  };
  const built: UnitPackage[] = [];
  const vocabulary = new Map(first.vocabulary.map((w) => [w.wordId, w]));
  const concepts = new Map((first.concepts ?? []).map((c) => [c.id, c]));
  const phrases = new Map(first.phrases.map((p) => [p.id, p]));

  // The original opening lessons retain their own recovery contract. Later packages
  // reference previously defined targets by ID and contribute their own new definitions.
  for (const pkg of [initial, ...manifests[language].following]) {
    const extensions = ('teachingFormExtensions' in pkg ? pkg.teachingFormExtensions : {}) as Record<
      string,
      CourseUnit['vocabulary'][number]['teachingForms']
    >;
    const reusedWords = pkg.reuseVocabulary.map((id) => {
      const word = lookup(vocabulary, id);
      return extensions[id]
        ? { ...word, teachingForms: [...(word.teachingForms ?? []), ...extensions[id]] }
        : word;
    });
    const words = [...pkg.vocabulary, ...reusedWords];
    const expressions = [...pkg.phrases, ...pkg.reusePhrases.map((id) => lookup(phrases, id))];
    const lessons = pkg.lessons.map((lesson) =>
      unitSchema.parse({
        language: pkg.language,
        courseId: pkg.courseId,
        stageId: pkg.stageId,
        stageTitle: pkg.stageId === 'stage.a1-everyday' ? extensionStages[language].title
          : swedishStageTitles[pkg.stageId as CourseUnit['stageId']] ?? first.stageTitle,
        foundationsUnits: first.foundationsUnits,
        unitId: pkg.unitId,
        unitTitle: pkg.unitTitle,
        laterLessonTitles: pkg === initial ? first.laterLessonTitles : [],
        vocabulary: words,
        phrases: expressions,
        concepts: [
          ...pkg.concepts,
          ...('reuseConcepts' in pkg ? pkg.reuseConcepts : []).map((id) => lookup(concepts, id)),
        ],
        source: { ...pkg.source, contentRevision: lesson.revision },
        lesson: {
          ...lesson,
          normalization: first.lesson.normalization,
          participation: { ...first.lesson.participation, ...pkg.participation },
        },
      }),
    );
    for (const c of lessons[0].concepts ?? []) concepts.set(c.id, c);
    for (const w of lessons[0].vocabulary) vocabulary.set(w.wordId, w);
    for (const p of lessons[0].phrases) phrases.set(p.id, p);
    if (pkg === initial) lessons.unshift(first);
    built.push({
      unitId: pkg.unitId,
      unitTitle: pkg.unitTitle,
      stageId: lessons[0].stageId,
      stageTitle: lessons[0].stageTitle,
      lessons,
      completion: pkg.completion,
      reviewBank: pkg.reviewBank.map((e) => exerciseSchema.parse(e)),
    });
  }
  cache.set(language, built);
  return built;
}

export const unitLessons = (language: LearningLanguage, id = openings[language].unitId) =>
  courseUnits(language).find((u) => u.unitId === id)?.lessons ?? [];
export const courseLessons = (language: LearningLanguage) =>
  courseUnits(language).flatMap((u) => u.lessons);
export const foundationsUnits = (language: LearningLanguage) =>
  courseUnits(language).filter(({ stageId }) => stageId === 'stage.a1-foundations');
export const finalFoundationsLesson = (language: LearningLanguage) =>
  foundationsUnits(language).at(-1)!.lessons.at(-1)!;
export const openingUnit = (language: LearningLanguage) => unitLessons(language)[0];
export function resolveLesson(language: LearningLanguage, id: string) {
  const unit = courseLessons(language).find((u) => u.lesson.id === id);
  if (!unit) throw Error('Unknown lesson for this language.');
  return unit;
}
export function lessonNumber(unit: CourseUnit) {
  const units = courseUnits(unit.language);
  const i = units.findIndex((u) => u.unitId === unit.unitId);
  return {
    unit: i + 1,
    lesson: units[i].lessons.findIndex((u) => u.lesson.id === unit.lesson.id) + 1,
  };
}
export const packageRevision = (language: LearningLanguage) => manifests[language].revision;
export const unitCompletionCopy = (
  language: LearningLanguage,
  unitId = openings[language].unitId,
) => courseUnits(language).find((u) => u.unitId === unitId)!.completion;
export const reviewBank = (language: LearningLanguage, unitId?: string) =>
  courseUnits(language)
    .filter((u) => !unitId || u.unitId === unitId)
    .flatMap((u) => u.reviewBank);

export function canResumeLesson(unit: CourseUnit, revision: number) {
  return revision === unit.source.contentRevision || revision === unit.lesson.compatibleRecoveryRevision;
}

export function introductionForms(
  unit: CourseUnit,
  step: CourseUnit['lesson']['steps'][number],
  revision = unit.source.contentRevision,
) {
  if (!('encounters' in step)) return [];
  return step.encounters.flatMap((target) => {
    const promoted = step.promotions?.includes(target);
    const word = unit.vocabulary.find((w) => w.wordId === target);
    if (word) {
      const forms = word.teachingForms ?? [{ form: word.form, sense: word.sense }];
      const bound = forms.filter((f) => f.stepId === step.id && (!f.fromRevision || f.fromRevision <= revision));
      return (bound.length ? bound : forms.filter((f) => !f.stepId))
        .map((f) => ({
          form: f.form,
          sense: f.sense,
          target,
          role: f.role ?? (promoted ? 'production' : word.role),
        }));
    }
    const ref = [...unit.phrases, ...(unit.concepts ?? [])].find((p) => p.id === target);
    if (!ref || ref.role === 'support') throw Error('Unknown course introduction.');
    return [
      {
        target,
        form: ref.expression,
        sense: ref.english,
        role: promoted ? ('production' as const) : ref.role,
      },
    ];
  });
}
