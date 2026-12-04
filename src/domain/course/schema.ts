import { z } from 'zod';
import { getVocabularyItem } from '../vocabulary/registry';

const text = z.string().trim().min(1);
const ids = z.array(text);
export const checkpointVariant = z.enum([
  'workshop',
  'library',
  'ceramics-studio',
  'library-volunteers',
  'concert-hall',
  'swimming-pool',
  'pottery-studio',
  'evening-rehearsal',
  'community-cafe',
  'farm-stand',
  'cinema-courtyard',
  'games-cafe',
  'missed-screening',
  'free-evening',
  'directory',
  'foundations-primary',
  'foundations-parallel',
  'listing-primary',
  'listing-parallel',
  'experience-primary',
  'experience-parallel',
  'weather-primary',
  'weather-parallel',
  'transport-primary',
  'transport-parallel',
  'directions-primary',
  'directions-parallel',
  'notice-primary',
  'notice-parallel',
  'extension-primary',
  'extension-parallel',
  'meal-plan-primary',
  'meal-plan-parallel',
  'restaurant-primary',
  'restaurant-parallel',
  'shift-primary',
  'shift-parallel',
  'handover-primary',
  'handover-parallel',
  'occasion-primary',
  'occasion-parallel',
  'invite-primary',
  'invite-parallel',
  'belongings-primary',
  'belongings-parallel',
  'a2-confidence-primary',
  'a2-confidence-parallel',
  'fi-verbs-primary',
  'fi-verbs-parallel',
  'fi-housing-primary',
  'fi-housing-parallel',
  'fi-shopping-primary',
  'fi-shopping-parallel',
  'fi-dates-primary',
  'fi-dates-parallel',
  'fi-past-primary',
  'fi-past-parallel',
  'fi-visits-primary',
  'fi-visits-parallel',
  'fi-work-primary',
  'fi-work-parallel',
  'fi-extension-primary',
  'fi-extension-parallel',
]);
const namedRoute = z.object({ id: checkpointVariant, label: text });
const block = z.object({
  id: text.optional(),
  kind: z.enum(['heading', 'example', 'text']),
  text,
  translation: text.optional(),
  context: text.optional(),
});
const stepBase = z.object({ id: text, required: z.boolean() });
const step = z.discriminatedUnion('kind', [
  stepBase.extend({
    kind: z.enum([
      'explanation',
      'example_set',
      'vocabulary_intro',
      'phrase_intro',
      'spoken_note',
      'grammar_explanation',
    ]),
    blocks: z.array(block).min(1),
    linked: ids,
    encounters: ids,
    promotions: ids.optional(),
  }),
  stepBase.extend({ kind: z.literal('exercise'), exerciseId: text }),
  stepBase.extend({
    kind: z.literal('checkpoint'),
    heading: text,
    instruction: text,
    linked: ids,
    children: ids.min(1),
    parallel: ids.min(1).optional(),
    routes: z
      .object({
        primary: namedRoute,
        parallel: namedRoute,
        alternateInPractice: z.literal(true).optional(),
      })
      .optional(),
    station: z.literal(true).optional(),
    context: z.record(text, text).optional(),
    repeatableReply: z.record(text, text).optional(),
    visitorRepairs: z.record(text, z.object({ selectionId: text, person: text, correction: text })).optional(),
    freshTurns: ids.min(1).optional(),
    facts: z.record(text, text).optional(),
    purchaseBaskets: z
      .record(text, z.object({ orderExerciseId: text, basket: text, correction: text }))
      .optional(),
  }),
]);
const answerDimensions = z.record(text, z.record(text, z.enum(['demonstrated', 'difficulty', 'unverified'])));
const exercise = z.object({
  id: text,
  lessonId: text,
  intent: z.enum(['recognition', 'recall', 'grammar', 'phrase', 'cumulative']),
  capability: text.optional(),
  capabilityDimension: text.optional(),
  purchaseOrder: z.literal(true).optional(),
  providedDimensions: ids.optional(),
  dimensionSupport: z.array(z.object({ exerciseId: text, dimensions: ids.min(1) })).optional(),
  nounSupportFrom: text.optional(),
  supportFrom: z.object({ exerciseId: text, dimension: text }).optional(),
  awareness: z.boolean().optional(),
  scoredForm: text.optional(),
  scoredDimension: text.optional(),
  targetForms: z.record(text, text).optional(),
  targetDimensions: z.record(text, text).optional(),
  dimensionsByAnswer: answerDimensions.optional(),
  demand: text,
  difficulty: text.optional(),
  suppliedCue: z.literal(true).optional(),
  cue: z.object({ language: z.literal('en'), text }).optional(),
  prompt: text,
  stimulus: text.nullable(),
  hint: text.nullable(),
  accepted: ids.min(1),
  linked: ids,
  scored: ids,
  reviewCandidate: z.boolean(),
  eligibility: z
    .array(
      z.enum([
        'originating_encounter',
        'source_lesson_attempted',
        'approved_editorial_state',
        'selected_due_target',
      ]),
    )
    .optional(),
  feedback: z.object({
    correct: text,
    notSure: text,
    specific: z.record(text, text),
    contains: z.record(text, text).optional(),

    near: z.record(text, text).optional(),
    otherValidForm: z.record(text, text).optional(),
    other: text.optional(),
  }),
});
const tile = z.object({ id: text, text });
const concept = z.object({
  id: text,
  expression: text,
  english: text,
  role: z.enum(['recognition', 'production', 'support']),
});
export const exerciseSchema = z.discriminatedUnion('kind', [
  exercise.extend({
    kind: z.literal('multiple_choice'),
    choices: z.array(tile).min(2),
    priceLookup: z.literal(true).optional(),
  }),
  exercise.extend({
    kind: z.literal('text_input'),
    requireDraft: z.literal(true).optional(),
    selfCheck: z.array(z.union([text, z.object({ id: text, text })])).min(2).max(5).optional(),
    answerParts: z.object({
      separator: z.enum(['word', 'sentence']),
      slots: z.array(z.object({
        axis: text,
        form: text,
        checks: z.array(z.object({ axis: text, index: z.int(), form: text })).optional(),
      })).min(2),
    }).optional(),
    profileReply: z.enum(['vera', 'asta', 'elin']).optional(),
    lineKeys: z.array(ids.min(1)).min(2).max(3).optional(),
    lineEvidence: z.array(answerDimensions).length(2).optional(),
    lineCount: z.int().min(2).max(6).optional(),
    guidedInput: z.literal(true).optional(),
    planSuggestion: z
      .object({
        activity: z.enum(['film', 'games']),
        day: z.enum(['fredag', 'lördag']),
        hour: z.union([z.literal(19), z.literal(20)]),
        implicitHour: z.boolean(),
        statementOnly: z.literal(true).optional(),
        reportConstruction: z.literal(true).optional(),
      })
      .optional(),
    meetingReply: z
      .object({
        street: text,
        number: ids.min(1),
        hour: ids.min(1),
        otherStreet: text,
        otherNumber: ids.min(1),
        otherHour: ids.min(1),
        naturalStart: z.literal(true).optional(),
      })
      .optional(),
    labelSlots: z
      .array(z.object({ target: text, form: text }))
      .length(2)
      .optional(),
  }),
  exercise.extend({ kind: z.literal('transform'), preserve: text, dimensions: ids.min(1) }),
  exercise.extend({
    kind: z.literal('token_build'),
    capitalizeFirst: z.literal(true).optional(),
    tokens: z.array(tile).min(2),
    sequences: z.array(ids.min(1)).min(1),
  }),
  exercise.extend({
    kind: z.literal('matching'),
    feedbackSide: z.literal('left').optional(),
    showBoardSummary: z.boolean().optional(),
    capacity: z.int().min(1).max(12),
    pairs: z
      .array(
        z.object({
          id: text,
          left: text,
          right: text,
          leftText: text,
          rightText: text,
          target: text.nullable(),
          additionalTargets: ids.optional(),
          sense: text,
          form: text.optional(),
          feedback: text,
          confirmation: text.optional(),
          reveal: text.optional(),
        }),
      )
      .min(2)
      .max(24),
  }),
]);
export const unitSchema = z.object({
  language: z.enum(['fi', 'sv']),
  courseId: text,
  stageId: z.enum(['stage.a1-foundations', 'stage.a1-everyday', 'stage.a2-confidence']),
  stageTitle: text,
  unitId: text,
  unitTitle: text,
  foundationsUnits: z.int().positive(),
  laterLessonTitles: ids,
  source: z.object({
    manuscript: text,
    manuscriptRevision: text,
    contentRevision: z.number().int().positive(),
    editorialStatus: z.literal('needs_review'),
    reviewedBy: text.nullable(),
    reviewedAt: text.nullable(),
    attribution: text,
  }),
  vocabulary: z.array(
    z.object({
      languageId: z.enum(['fi', 'sv']),
      wordId: text,
      teachingForms: z
        .array(
          z.object({
            form: text,
            sense: text,
            stepId: text.optional(),
            fromRevision: z.int().positive().optional(),
            role: z.enum(['recognition', 'production']).optional(),
          }),
        )
        .optional(),
      sense: text,
      form: text,
      role: z.enum(['recognition', 'production', 'support']),
    }),
  ),
  phrases: z.array(concept),
  concepts: z.array(concept).optional(),
  lesson: z.object({
    revision: z.int().positive().optional(),
    compatibleRecoveryRevision: z.int().positive().optional(),
    id: text,
    title: text,
    objective: text,
    minutes: z.tuple([z.number().int().positive(), z.number().int().positive()]),
    availability: z.enum(['preview', 'playable']),
    prerequisites: ids,
    steps: z.array(step).min(1),
    exercises: z.array(exerciseSchema),
    normalization: z.object({
      profile: text,
      unicode: z.literal('NFC'),
      caseSensitive: z.literal(false),
      trimAndCollapseWhitespace: z.literal(true),
      punctuationAsBoundary: ids,
      ignoreTerminalPunctuation: z.boolean(),
      preserveLetters: z.literal(true),
    }),
    participation: z.object({
      notSureLabel: text,
      allowModel: z.literal(true),
      modelHeading: text.optional(),
      modelAcknowledgement: text.optional(),
      supportedFeedback: text.optional(),
      unverifiedFeedback: text.optional(),
      nearHeading: text.optional(),
      incorrectHeading: text.optional(),
      otherValidFormHeading: text.optional(),
      retryAfterFeedback: z.literal('supported'),
      firstResponseOnly: z.literal(true),
    }),
    completion: z.object({
      require: z.literal('acknowledge_required_steps_and_responses'),
      notSureCounts: z.literal(true),
      body: text,
      heading: text.optional(),
      nextLabel: text.optional(),
      returnLabel: text.optional(),
      nextRetrieval: text.optional(),
      references: z.array(z.object({ title: text, lines: ids.min(1) })).optional(),
    }),
  }),
});
export type CourseUnit = z.infer<typeof unitSchema>;

function unique(values: string[], label: string) {
  const set = new Set(values);
  if (values.length !== set.size) throw new Error('Duplicate ' + label);
  return set;
}

// Validate packaged references before release. Navigation never opens the learner database to validate content.
export function validateUnit(unit: CourseUnit) {
  const { language, lesson } = unit;
  const unitKey = unit.unitId.replace(/^unit\./, '');
  if (
    unit.courseId !== 'course.' + language ||
    (language === 'fi' && unit.stageId === 'stage.a2-confidence') ||
    !unit.unitId.startsWith('unit.') ||
    !lesson.id.startsWith('lesson.' + unitKey + '.') ||
    lesson.minutes[0] > lesson.minutes[1] ||
    (lesson.compatibleRecoveryRevision !== undefined &&
      lesson.compatibleRecoveryRevision >= unit.source.contentRevision)
  )
    throw new Error('Invalid course scope or lesson ownership');
  for (const word of unit.vocabulary) {
    const item = getVocabularyItem(word);
    if (word.languageId !== language || !item)
      throw new Error('Invalid vocabulary reference ' + word.wordId);
    const forms = [item.lemma, item.displayForm];
    if (item.languageId === 'sv' && item.verb?.present) forms.push(item.verb.present);
    forms.push(...(word.teachingForms ?? []).map((f) => f.form));
    if (!forms.includes(word.form)) throw new Error('Unknown taught form ' + word.form);
  }
  const targets = unique(
    [
      ...unit.vocabulary.map((w) => w.wordId),
      ...unit.phrases.map((p) => p.id),
      ...(unit.concepts ?? []).map((c) => c.id),
    ],
    'target',
  );
  const support = new Set(unit.vocabulary.filter((w) => w.role === 'support').map((w) => w.wordId));
  const exercises = unique(
    lesson.exercises.map((e) => e.id),
    'exercise',
  );
  unique(
    lesson.steps.map((s) => s.id),
    'step',
  );
  const used: string[] = [];

  for (const s of lesson.steps) {
    if (!s.id.startsWith('step.' + unitKey + '.'))
      throw new Error('Invalid step ownership ' + s.id);
    if (
      !s.required &&
      s.kind !== 'spoken_note' &&
      s.kind !== 'explanation' &&
      s.kind !== 'phrase_intro'
    )
      throw new Error('Unexpected optional step ' + s.id);
    if ('linked' in s && s.linked.some((id) => !targets.has(id)))
      throw new Error('Unknown teaching target ' + s.id);
    if (
      'encounters' in s &&
      s.encounters.some(
        (id) => !s.linked.includes(id) || (support.has(id) && !s.promotions?.includes(id)),
      )
    )
      throw new Error('Invalid encounter ' + s.id);

    if (
      'promotions' in s &&
      s.promotions?.some(
        (id) =>
          !s.encounters.includes(id) ||
          !(
            unit.vocabulary.some((w) => w.wordId === id && w.role !== 'production') ||
            unit.phrases.some((p) => p.id === id && p.role === 'recognition')
          ),
      )
    )
      throw Error('Invalid encounter promotion ' + s.id);
    if (s.kind === 'checkpoint') {
      if (s.parallel && s.parallel.length !== s.children.length)
        throw Error('Unequal checkpoint routes');
      if (!!s.routes !== !!s.parallel || (s.routes && s.routes.primary.id === s.routes.parallel.id))
        throw Error('Invalid checkpoint routes');
      const stationRoute = unit.stageId === 'stage.a1-foundations' ? 'foundations'
        : unit.stageId === 'stage.a1-everyday' ? (language === 'fi' ? 'fi-extension' : 'extension')
        : unit.stageId === 'stage.a2-confidence' ? 'a2-confidence' : undefined;
      if (s.station && (!stationRoute || !s.parallel || !s.routes?.alternateInPractice ||
          s.routes.primary.id !== stationRoute + '-primary' || s.routes.parallel.id !== stationRoute + '-parallel'))
        throw Error('Invalid stage station routes');
      for (const [current, previous] of Object.entries(s.repeatableReply ?? {})) {
        const route = [s.children, s.parallel ?? []].find((ids) => ids.includes(current));
        if (!route || route[route.indexOf(current) - 1] !== previous)
          throw Error('Invalid staged repeat');
      }
      for (const [question, repair] of Object.entries(s.visitorRepairs ?? {})) {
        const route = [s.children, s.parallel ?? []].find((ids) => ids.includes(question));
        if (!route || route[route.indexOf(question) - 1] !== repair.selectionId)
          throw Error('Invalid visitor correction boundary');
      }
      if (s.freshTurns) {
        unique(s.freshTurns, 'completion turn');
        for (const route of [s.children, ...(s.parallel ? [s.parallel] : [])]) {
          const turns = route.map((id) => lesson.exercises.find((e) => e.id === id)?.capability);
          if (!s.freshTurns.every((turn) => turns.filter((t) => t === turn).length === 1))
            throw Error('Unresolved checkpoint completion turn');
        }
      }
      const routeIds = [...s.children, ...(s.parallel ?? [])];
      if (Object.keys(s.facts ?? {}).some((id) => !routeIds.includes(id)))
        throw Error('Unknown disclosure turn');
      for (const [price, basket] of Object.entries(s.purchaseBaskets ?? {})) {
        const route = [s.children, s.parallel ?? []].find((ids) => ids.includes(price));
        if (
          !route ||
          route[route.indexOf(price) - 1] !== basket.orderExerciseId ||
          !lesson.exercises.some((e) => e.id === basket.orderExerciseId && e.purchaseOrder)
        )
          throw Error('Invalid checkout order before quote');
      }
    }
    if (s.kind === 'exercise') used.push(s.exerciseId);
    if (s.kind === 'checkpoint') used.push(...s.children, ...(s.parallel ?? []));
  }

  if (unique(used, 'exercise use').size !== exercises.size || used.some((id) => !exercises.has(id)))
    throw new Error('Unresolved lesson or checkpoint exercise');
  for (const e of lesson.exercises) {
    if (e.lessonId !== lesson.id || !e.id.startsWith('ex.' + unitKey + '.'))
      throw new Error('Invalid exercise ownership ' + e.id);
    if (
      e.linked.some((id) => !targets.has(id)) ||
      e.scored.some(
        (id) =>
          !e.linked.includes(id) ||
          (support.has(id) &&
            !lesson.steps.some((s) => 'promotions' in s && s.promotions?.includes(id))),
      )
    )
      throw new Error('Invalid exercise target ' + e.id);
    if (
      e.scoredForm &&
      (e.scored.length !== 1 ||
        (!unit.vocabulary
          .find((w) => w.wordId === e.scored[0])
          ?.teachingForms?.some((f) => f.form === e.scoredForm) &&
          !unit.vocabulary.some((w) => w.wordId === e.scored[0] && w.form === e.scoredForm)))
    )
      throw Error('Invalid scored form ' + e.id);
    if (e.kind === 'text_input' && e.labelSlots) {
      unique(
        e.labelSlots.map((slot) => slot.target),
        'form slot',
      );
      for (const slot of e.labelSlots)
        if (
          !e.scored.includes(slot.target) ||
          !unit.vocabulary.some(
            (w) => w.wordId === slot.target && w.teachingForms?.some((f) => f.form === slot.form),
          )
        )
          throw Error('Invalid taught label in ' + e.id);
    }
    const legacySupport = e.supportFrom?.exerciseId ?? e.nounSupportFrom;
    const supportSources = [
      ...(legacySupport ? [legacySupport] : []),
      ...(e.dimensionSupport ?? []).map((rule) => rule.exerciseId),
    ];
    const checkpointSteps = lesson.steps.filter((step) => step.kind === 'checkpoint');
    const invalidSupport = supportSources.some((source) => {
      const current = checkpointSteps.findIndex((step) =>
        step.children.includes(e.id) || step.parallel?.includes(e.id),
      );
      const related = checkpointSteps.findIndex((step) =>
        step.children.includes(source) || step.parallel?.includes(source),
      );
      if (current < 0 || related < 0 || related > current) return true;
      const before = checkpointSteps[related];
      const after = checkpointSteps[current];
      if (current === related) {
        return ![after.children, after.parallel ?? []].some((route) =>
          route.includes(source) && route.indexOf(e.id) > route.indexOf(source),
        );
      }
      return !(before.station && after.station &&
        before.children.includes(source) === after.children.includes(e.id));
    });
    if (invalidSupport) throw Error('Invalid support source ' + e.id);
    for (const [target, form] of Object.entries(e.targetForms ?? {})) {
      const word = unit.vocabulary.find((w) => w.wordId === target);
      if (
        !e.scored.includes(target) ||
        !word ||
        !(word.form === form || word.teachingForms?.some((f) => f.form === form))
      )
        throw Error('Invalid target form ' + e.id);
    }
    const plan = e.kind === 'text_input' ? e.planSuggestion : undefined;
    const planDimensions = plan ? ['Activity', 'Day', 'Hour', 'Feasible suggestion'] : [];
    if (plan?.reportConstruction) planDimensions.push('Plan construction');
    if (plan?.statementOnly) planDimensions.push('Plan statement', 'Base action');
    const hasDimension = (dimension: string) =>
      planDimensions.includes(dimension) ||
      (e.kind === 'text_input' && !!e.profileReply && ['Current home', 'Current work', 'Usable update', 'Named person'].includes(dimension)) ||
      (e.kind === 'text_input' && !!e.answerParts && (dimension === 'All parts' ||
        e.answerParts.slots.some((slot) => slot.axis === dimension || slot.checks?.some((check) => check.axis === dimension)))) ||
      Object.values(e.dimensionsByAnswer ?? {}).some((d) => dimension in d) ||
      (e.kind === 'text_input' && e.lineEvidence?.some((keys) =>
        Object.values(keys).some((d) => dimension in d)));
    for (const [target, dimension] of Object.entries(e.targetDimensions ?? {})) {
      if (!e.scored.includes(target) || !hasDimension(dimension))
        throw Error('Invalid target dimension ' + e.id);
    }
    if (e.capabilityDimension && (!e.capability || !hasDimension(e.capabilityDimension)))
      throw Error('Invalid capability dimension ' + e.id);
    if (e.dimensionSupport?.some((rule) => rule.dimensions.some((d) => !hasDimension(d))))
      throw Error('Invalid supported dimension ' + e.id);
    if (e.kind === 'text_input' && e.lineEvidence &&
      (e.lineKeys?.length !== e.lineEvidence.length || e.dimensionsByAnswer || e.answerParts))
      throw Error('Invalid line evidence in ' + e.id);
    if (e.kind === 'text_input' && e.lineKeys && (e.lineCount !== e.lineKeys.length || e.scored.length))
      throw Error('Invalid scoped writing contract ' + e.id);
    if (e.kind === 'text_input' && e.lineCount) {
      if (e.accepted.some((answer) => answer.split(/\r\n|[\r\n]/u).length !== e.lineCount))
        throw Error('Invalid number of accepted lines ' + e.id);
      if (e.guidedInput && e.scored.length)
        throw Error('Guided multiline answers cannot score lexical targets ' + e.id);
    }
    if (e.kind === 'text_input' && e.requireDraft && !e.selfCheck)
      throw Error('A required draft needs a model comparison');
    if (e.kind === 'text_input' && e.selfCheck &&
      (e.accepted.length !== 1 || e.intent !== 'recall' || e.scored.length || e.capability ||
        e.dimensionsByAnswer || e.answerParts || e.lineCount || e.lineKeys || e.lineEvidence ||
        e.labelSlots || e.planSuggestion || e.profileReply || e.meetingReply ||
        e.reviewCandidate || e.guidedInput || e.suppliedCue || e.hint))
      throw Error('Invalid model-based writing practice ' + e.id);
    if (e.awareness && e.scored.length) throw Error('Awareness cannot award knowledge evidence');
    if (e.kind === 'token_build') {
      const bank = unique(
        e.tokens.map((t) => t.id),
        'token occurrence',
      );
      if (
        e.sequences.some(
          (seq) => new Set(seq).size !== seq.length || seq.some((id) => !bank.has(id)),
        )
      )
        throw Error('Invalid token sequence');
    }
    if (e.kind === 'matching') {
      for (const key of ['id', 'left', 'right'] as const)
        unique(
          e.pairs.map((p) => p[key]),
          'matching endpoint',
        );
      if (
        e.pairs.some((p) =>
          [p.target, ...(p.additionalTargets ?? [])].some(
            (target) => target && !e.scored.includes(target),
          ),
        )
      )
        throw Error('Invalid pair target');
    }
    if (e.kind === 'multiple_choice') {
      const choices = unique(
        e.choices.map((c) => c.id),
        'choice',
      );
      if (
        e.accepted.some((id) => !choices.has(id)) ||
        Object.keys(e.feedback.specific).some((id) => !choices.has(id))
      )
        throw new Error('Invalid choice key ' + e.id);
    }
  }
}
