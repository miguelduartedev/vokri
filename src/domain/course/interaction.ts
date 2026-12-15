import { extensionLinks } from '../../content/grammar/fi-exercises';
import { z } from 'zod';
import { assessProfile } from './profile-answer';
import { assessPlan } from './plan-answer';
import { checkpointVariant, type CourseUnit } from './schema';

export type Lesson = CourseUnit['lesson'];
export type Exercise = Lesson['exercises'][number];
const id = z.string().min(1).max(200);
const shortIds = z.array(id).max(64);
export const endpoint = z.strictObject({ side: z.enum(['left', 'right']), id });
export const pairAnswer = z.strictObject({ first: endpoint, second: id.nullable() });
export type Endpoint = z.infer<typeof endpoint>;
export const grammarHelpSource = z.enum(['hint', 'reference']);
export type GrammarHelpSource = z.infer<typeof grammarHelpSource>;

// Only written turns with explicitly linked grammar are eligible for the current assistance flow.
export function supportsGrammarHelp(ex: Exercise | undefined) {
  return !!ex && (ex.kind === 'text_input' || ex.kind === 'transform') &&
    (ex.linked.some((id) => id.startsWith('grammar.')) || extensionLinks.some(link => link.exerciseId === ex.id));
}
export const checkpointSchema = z.strictObject({
  version: z.union([z.literal(1), z.literal(2)]),
  edits: z.int().nonnegative().optional(),
  tokens: shortIds.optional(),
  board: z
    .strictObject({
      right: shortIds,
      resolved: shortIds,
      helped: shortIds,
      selected: endpoint.nullable(),
    })
    .optional(),
  variant: checkpointVariant.optional(),
  foundationsCounterpart: z.enum(['fi-v1', 'fi-v2', 'extension-fi-v1', 'confidence-fi-v1', 'confidence-en-v1', 'finnish-a1-sv-v1', 'finnish-extension-sv-v1']).optional(),
  practice: z.literal(true).optional(),
  priceLookup: z.literal(true).optional(),
  grammarHelp: grammarHelpSource.optional(),
  disclosed: shortIds.optional(),
  stepId: z.string().min(1).max(200),
  child: z.int().min(0).max(100),
  order: z.array(z.string().max(200)).max(64),
  draft: z.string().max(2000),
  responses: z.int().nonnegative(),
  pending: z.boolean(),
  acknowledged: z.array(z.string().max(200)).max(256),
  skipped: z.array(z.string().max(200)).max(256),
});
export type Checkpoint = z.infer<typeof checkpointSchema>;

export const counterpartCueSets = {
  'fi-v1': { language: 'sv', stage: 'stage.a1-foundations', counterpart: 'fi' },
  'fi-v2': { language: 'sv', stage: 'stage.a1-foundations', counterpart: 'fi' },
  'extension-fi-v1': { language: 'sv', stage: 'stage.a1-everyday', counterpart: 'fi' },
  'confidence-fi-v1': { language: 'sv', stage: 'stage.a2-confidence', counterpart: 'fi' },
  'confidence-en-v1': { language: 'sv', stage: 'stage.a2-confidence', counterpart: 'en' },
  'finnish-a1-sv-v1': { language: 'fi', stage: 'stage.a1-foundations', counterpart: 'sv' },
  'finnish-extension-sv-v1': { language: 'fi', stage: 'stage.a1-everyday', counterpart: 'sv' },
} as const satisfies Record<NonNullable<Checkpoint['foundationsCounterpart']>, {
  language: CourseUnit['language'];
  stage: CourseUnit['stageId'];
  counterpart: 'en' | 'fi' | 'sv';
}>;


type CheckpointStep = Extract<Lesson['steps'][number], { kind: 'checkpoint' }>;
export function isCheckpointStation(step: Lesson['steps'][number]): step is CheckpointStep {
  return step.kind === 'checkpoint' && step.station === true;
}

export function checkpointRoutes(step: CheckpointStep) {
  if (!step.routes) throw Error('Missing checkpoint route configuration.');
  return step.routes;
}
export function parallelRoute(
  step: Lesson['steps'][number] | undefined,
  variant: Checkpoint['variant'],
) {
  return (
    step?.kind === 'checkpoint' && !!step.parallel && variant === checkpointRoutes(step).parallel.id
  );
}

export function nextPracticeRoute(step: CheckpointStep, previous: Checkpoint['variant']) {
  const routes = checkpointRoutes(step);
  return routes.alternateInPractice && previous === routes.parallel.id
    ? routes.primary
    : routes.parallel;
}

export function exerciseAt(
  lesson: Lesson,
  stepId: string,
  child: number,
  variant?: Checkpoint['variant'],
) {
  const step = lesson.steps.find((s) => s.id === stepId);
  const id =
    step?.kind === 'exercise'
      ? step.exerciseId
      : step?.kind === 'checkpoint'
        ? (parallelRoute(step, variant) ? step.parallel : step.children)?.[child]
        : undefined;
  return id ? lesson.exercises.find((e) => e.id === id) : undefined;
}

export function updateAnswerLine(draft: string, count: number, position: number, value: string) {
  const lines = draft.split('\n');
  return Array.from({ length: count }, (_, index) =>
    index === position ? value.replace(/[\r\n]+/gu, ' ') : (lines[index] ?? ''),
  ).join('\n');
}

// Substitute only the authored boundary characters. Internal apostrophes, letters and length survive.
export function normalizeResponse(raw: string, profile: Lesson['normalization']) {
  const canonical = raw.normalize(profile.unicode).toLowerCase();
  return Array.from(canonical, (c) => (profile.punctuationAsBoundary.includes(c) ? ' ' : c))
    .join('')
    .trim()
    .replace(/\s+/gu, ' ');
}

const classification = z.enum([
  'accepted',
  'near',
  'conflict',
  'alternative',
  'unresolved',
  'not_sure',
]);
const modality = z.enum([
  'written_recognition',
  'cued_retrieval',
  'independent_retrieval',
  'supported_recognition',
  'supported_production',
  'guided_construction',
  'transformation',
]);
export const outcomeSchema = z.strictObject({
  classification,
  feedback: z.string().max(4096),
  model: z.string().max(2000),
  modality,
  assisted: z.boolean(),
  revision: z.int().positive(),
  scorer: z.union([z.literal(1), z.literal(2)]),
  capability: z
    .strictObject({
      turn: id,
      result: z.enum(['demonstrated', 'difficulty', 'unverified']),
      assisted: z.boolean(),
    })
    .optional(),
  awareness: z.boolean().optional(),
  assistedDimensions: shortIds.optional(),
  dimensions: z.record(id, z.enum(['demonstrated', 'difficulty', 'unverified'])).optional(),
  pair: z.strictObject({ id, sense: id, forced: z.boolean() }).optional(),
  observations: z
    .array(
      z.strictObject({
        target: z.string().max(200),
        form: id.optional(),
        evidence: z.enum(['demonstrated', 'difficulty', 'unverified']),
        modality,
        assisted: z.boolean(),
      }),
    )
    .max(32),
  canRetry: z.boolean(),
  canContinue: z.literal(true),
});
export type Outcome = z.infer<typeof outcomeSchema>;

function meetingReply(
  raw: string,
  facts: NonNullable<Extract<Exercise, { kind: 'text_input' }>['meetingReply']>,
) {
  let input = raw
    .normalize('NFC')
    .toLowerCase()
    .replace(/\b(\d{1,2})[.:](\d{2})\b/g, '$1∶$2')
    .replace(/[.,!?;:]/g, ' ')
    .replace(/∶/g, ':')
    .trim()
    .replace(/\s+/g, ' ');
  if (facts.naturalStart) {
    input = input.replace(/^vi börjar (?:på )?/u, '').replace(/ på /u, ' ');
  }
  const hours = [...facts.hour, ...facts.otherHour].flatMap((hour) =>
    ['', 'kl ', 'klockan '].map((prefix) => [prefix + hour, facts.hour.includes(hour)] as const),
  );
  const places = [facts.street, facts.otherStreet].flatMap((street) =>
    [...facts.number, ...facts.otherNumber].map((number) => ({
      label: street.toLowerCase() + ' ' + number,
      street: street === facts.street,
      number: facts.number.includes(number),
    })),
  );
  const place = places.find(
    ({ label }) => input === label || input.startsWith(label + ' ') || input.endsWith(' ' + label),
  );
  const timeText = !place
    ? input
    : input.startsWith(place.label)
      ? input.slice(place.label.length).trim()
      : input.slice(0, -place.label.length).trim();
  const hour = hours.find(([label]) => label === timeText)?.[1];
  if (!place && hour === undefined) return undefined;
  const correctPlace = place && place.street && place.number;
  const evidence = (correct?: boolean) =>
    correct === undefined
      ? ('unverified' as const)
      : correct
        ? ('demonstrated' as const)
        : ('difficulty' as const);
  return {
    dimensions: {
      Street: evidence(place?.street),
      'Building number': evidence(place?.number),
      Place: evidence(correctPlace),
      Hour: evidence(hour),
      ...(facts.naturalStart ? { 'Written number word': evidence(place?.number && facts.number.some((n) => /^\p{L}+$/u.test(n) && place.label.endsWith(' ' + n)) || undefined) } : {}),
    },
    wrongPlace: correctPlace === false ? place?.label : undefined,
    wrongHour: hour === false ? timeText.replace(/^(?:klockan|kl) /, '').replace(':', '.') : undefined,
  };
}

export function evaluate(
  lesson: Pick<Lesson, 'id' | 'normalization'>,
  exercise: Exercise,
  revision: number,
  expectedId: string,
  raw: string | null,
  previousFeedback: boolean,
  priorSupport = false,
  suppliedDimensions: readonly string[] = [],
  scorer: Outcome['scorer'] = exercise.kind === 'text_input' && (exercise.planSuggestion || exercise.profileReply) ? 2 : 1,
): Outcome {
  if (expectedId !== exercise.id || exercise.lessonId !== lesson.id)
    throw new Error('This exercise has changed.');
  if (exercise.kind === 'matching') throw Error('Select a pair.');
  const boundedAnswer = exercise.kind === 'text_input' && !!(exercise.planSuggestion || exercise.profileReply);
  if (scorer === 2 && !boundedAnswer) throw Error('Unexpected answer scorer.');
  const choice = exercise.kind === 'multiple_choice';
  const tokens =
    exercise.kind === 'token_build' && raw !== null
      ? z.array(id).max(64).parse(JSON.parse(raw))
      : null;
  if (
    exercise.kind === 'token_build' &&
    tokens &&
    (!exercise.sequences.some((s) => tokens.length >= s.length) ||
      new Set(tokens).size !== tokens.length ||
      tokens.some((t) => !exercise.tokens.some((x) => x.id === t)))
  )
    throw Error('Finish the construction.');

  const normalize = (v: string) => {
    if (choice) return v;
    if (exercise.kind === 'text_input' && exercise.lineCount) {
      return v
        .trim()
        .split(/\r\n|[\r\n]/u)
        .map((line) => normalizeResponse(line, lesson.normalization))
        .join('\n');
    }
    const answer = normalizeResponse(v, lesson.normalization);
    if (!exercise.purchaseOrder) return answer;
    return answer
      .replace(/^hej /, '')
      .replace(/ tack$/, '')
      .replace(/\b[23]\b/g, (digit) => (digit === '2' ? 'två' : 'tre'));
  };
  if (
    raw !== null &&
    (raw.length > 2000 ||
      !normalize(raw) ||
      (choice && !exercise.choices.some((c) => c.id === raw)))
  )
    throw new Error('Enter or choose an answer.');
  if (exercise.kind === 'text_input' && exercise.selfCheck) {
    if (exercise.requireDraft && raw === null) throw Error('Enter or choose an answer.');
    const assisted = raw === null || previousFeedback;
    return {
      classification: raw === null ? 'not_sure' : 'unresolved',
      feedback: 'Compare your message with one possible model using the checklist.',
      model: exercise.accepted[0],
      modality: assisted ? 'supported_production' : 'independent_retrieval',
      assisted,
      revision,
      scorer,
      observations: [],
      canRetry: false,
      canContinue: true,
    };
  }
  const answer = raw === null ? '' : normalize(raw);
  const meeting =
    raw !== null && exercise.kind === 'text_input' && exercise.meetingReply
      ? meetingReply(raw, exercise.meetingReply)
      : undefined;
  const plan =
    raw !== null && exercise.kind === 'text_input' && exercise.planSuggestion
      ? assessPlan(
          scorer === 1 ? answer : normalize(raw.replace(/∶/gu, ' ').replace(/(\d)[.:](?=00\b)/gu, '$1∶')).replace(/∶/gu, ':'),
          exercise.planSuggestion,
          scorer === 1,
        )
      : undefined;
  const profile = raw !== null && exercise.kind === 'text_input' && exercise.profileReply
    ? assessProfile(raw, exercise.profileReply, normalize, scorer === 1)
    : undefined;
  const keyed = (map?: Record<string, string>, value = answer) =>
    Object.entries(map ?? {}).find(([k]) => normalize(k) === value)?.[1];
  const fb = exercise.feedback;
  const meetingCorrection = [meeting?.wrongPlace, meeting?.wrongHour]
    .filter((part): part is string => !!part)
    .map((part) => keyed(fb.specific, normalize(part)))
    .find(Boolean);
  const component = Object.entries(fb.contains ?? {}).find(([key]) =>
    tokens ? tokens.includes(key) : answer.split(' ').includes(key),
  )?.[1];
  const model = choice
    ? exercise.choices.find((c) => c.id === exercise.accepted[0])!.text
    : exercise.accepted[0];
  const slots = exercise.kind === 'text_input' ? exercise.labelSlots : undefined;
  const labels =
    slots && raw !== null
      ? raw
          .trim()
          .replace(/\.$/u, '')
          .split(/\s*\.\s*|\s*\n\s*/u)
          .map(normalize)
      : [];
  const slotEvidence = new Map(
    slots?.map((slot, i) => [
      slot.target,
      {
        form: slot.form,
        evidence:
          labels.length <= slots.length && labels[i] === normalize(slot.form)
            ? ('demonstrated' as const)
            : ('unverified' as const),
      },
    ]),
  );
  const lineKeys = exercise.kind === 'text_input' ? exercise.lineKeys : undefined;
  const lines = answer.split('\n');
  const matchesKey = lineKeys
    ? lines.length === lineKeys.length && lineKeys.every((keys, index) => keys.some((key) => normalize(key) === lines[index]))
    : (exercise.kind !== 'text_input' ||
      !exercise.lineCount ||
      answer.split('\n').length === exercise.lineCount) &&
    exercise.accepted.some((key) => normalize(key) === answer);
  let kind: Outcome['classification'], feedback: string;
  if (raw === null) {
    kind = 'not_sure';
    feedback = fb.notSure;
  } else if (
    exercise.kind === 'token_build'
      ? exercise.sequences.some((seq) => JSON.stringify(seq) === JSON.stringify(tokens))
      : slots
        ? [...slotEvidence.values()].every((slot) => slot.evidence === 'demonstrated')
        : meeting
          ? meeting.dimensions.Place === 'demonstrated' && meeting.dimensions.Hour === 'demonstrated'
          : plan?.accepted || profile?.accepted || ((scorer === 1 || !boundedAnswer) && matchesKey)
  ) {
    kind = 'accepted';
    feedback = fb.correct;
  } else if (slots) {
    kind = 'conflict';
    feedback = fb.other ?? model;
  } else if (keyed(fb.near)) {
    kind = 'near';
    feedback = keyed(fb.near)!;
  } else if (keyed(fb.otherValidForm)) {
    kind = 'alternative';
    feedback = keyed(fb.otherValidForm)!;
  } else if (
    keyed(fb.specific) ||
    component ||
    choice ||
    meeting ||
    plan ||
    profile ||
    exercise.kind === 'token_build'
  ) {
    kind = 'conflict';
    feedback =
      keyed(fb.specific) ??
      (plan?.feedbackKey ? keyed(fb.specific, normalize(plan.feedbackKey)) : undefined) ??
      meetingCorrection ??
      component ??
      fb.other ??
      model;
  } else {
    kind = 'unresolved';
    feedback = fb.other ?? model;
  }
  const assisted = raw === null || previousFeedback || (choice && !!exercise.suppliedCue);
  const mode = choice
    ? assisted
      ? 'supported_recognition'
      : 'written_recognition'
    : assisted
      ? 'supported_production'
      : exercise.kind === 'token_build' || (exercise.kind === 'text_input' && exercise.guidedInput)
        ? 'guided_construction'
        : exercise.kind === 'transform'
          ? 'transformation'
          : exercise.suppliedCue || ['cued recall', 'cued_recall'].includes(exercise.demand)
            ? 'cued_retrieval'
            : 'independent_retrieval';
  const evidence =
    kind === 'accepted'
      ? 'demonstrated'
      : kind === 'near' || kind === 'conflict'
        ? 'difficulty'
        : 'unverified';
  const parts = exercise.kind === 'text_input' ? exercise.answerParts : undefined;
  let partEvidence: Outcome['dimensions'];
  if (parts && raw !== null) {
    const replies = parts.separator === 'word'
      ? answer.split(' ')
      : raw.trim().replace(/\.$/u, '').split(/\s*\.\s*|\s*\r?\n\s*/u).map(normalize);
    partEvidence = {};
    for (const [index, slot] of parts.slots.entries()) {
      const supplied = replies[index];
      partEvidence[slot.axis] = supplied === normalize(slot.form)
        ? 'demonstrated' : supplied ? 'difficulty' : 'unverified';
      for (const check of slot.checks ?? []) {
        const word = supplied?.split(' ').at(check.index);
        partEvidence[check.axis] = word === normalize(check.form)
          ? 'demonstrated' : word ? 'difficulty' : 'unverified';
      }
    }
    partEvidence['All parts'] = kind === 'accepted' ? 'demonstrated' : 'unverified';
  }
  const lineEvidence = exercise.kind === 'text_input' ? exercise.lineEvidence : undefined;
  const lineDimensions = lineEvidence && lines.length <= lineEvidence.length
    ? Object.assign({}, ...lineEvidence.map((keys, index) => keys[lines[index]]))
    : undefined;
  const dimensions: Outcome['dimensions'] =
    raw === null
      ? undefined
      : (meeting?.dimensions ?? exercise.dimensionsByAnswer?.[answer] ?? plan?.dimensions ?? profile?.dimensions ?? lineDimensions ?? partEvidence);
  const supportedDimensions = [
    ...new Set([
      ...suppliedDimensions,
      // Earlier planning receipts predate source-word assistance.
      ...(scorer === 1 && exercise.kind === 'text_input' && exercise.planSuggestion
        ? []
        : exercise.providedDimensions ?? []),
      ...(priorSupport ? [exercise.supportFrom?.dimension ?? 'Known noun form'] : []),
    ]),
  ].filter((dimension) => dimensions?.[dimension] === 'demonstrated');
  return {
    classification: kind,
    feedback,
    model,
    modality: mode,
    assisted,
    revision,
    scorer,
    ...(exercise.capability
      ? {
          capability: {
            turn: exercise.capability,
            result: dimensions?.[exercise.capabilityDimension ?? ''] ?? evidence,
            assisted,
          },
        }
      : {}),
    ...(exercise.awareness ? { awareness: true } : {}),
    ...(slots
      ? {
          dimensions: Object.fromEntries(
            [...slotEvidence.values()].map((slot) => [slot.form, slot.evidence]),
          ),
        }
      : dimensions
        ? { dimensions }
        : {}),
    ...(supportedDimensions.length ? { assistedDimensions: supportedDimensions } : {}),
    observations: exercise.scored.map((target) => ({
      target,
      evidence:
        dimensions?.[exercise.targetDimensions?.[target] ?? exercise.scoredDimension ?? ''] ??
        evidence,
      ...(exercise.targetForms?.[target] || exercise.scoredForm
        ? { form: exercise.targetForms?.[target] ?? exercise.scoredForm }
        : {}),
      ...slotEvidence.get(target),
      modality: mode,
      assisted: assisted || suppliedDimensions.includes(exercise.targetDimensions?.[target] ?? ''),
    })),
    canRetry: kind !== 'accepted',
    canContinue: true,
  };
}

export function shuffle<T>(items: T[]) {
  const order = [...items];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}
export function enterStep(
  lesson: Lesson,
  stepId: string,
  child = 0,
  acknowledged: string[] = [],
  skipped: string[] = [],
  variant?: Checkpoint['variant'],
  practice?: true,
  foundationsCounterpart?: Checkpoint['foundationsCounterpart'],
): Checkpoint {
  const step = lesson.steps.find((s) => s.id === stepId)!;
  const route =
    step.kind === 'checkpoint' && step.parallel
      ? (variant ?? checkpointRoutes(step).primary.id)
      : undefined;
  const ex = exerciseAt(lesson, stepId, child, route);
  const cp: Checkpoint = {
    version: lesson.revision ? 2 : 1,
    stepId,
    child,
    order: [],
    draft: '',
    responses: 0,
    pending: false,
    acknowledged,
    skipped,
  };
  if (route) cp.variant = route;
  if (practice) cp.practice = true;
  if (foundationsCounterpart) cp.foundationsCounterpart = foundationsCounterpart;
  if (step.kind === 'checkpoint' && (route || step.facts)) {
    cp.disclosed = (parallelRoute(step, route) ? step.parallel! : step.children).slice(0, child);
  }
  if (ex?.kind === 'multiple_choice') cp.order = shuffle(ex.choices.map((c) => c.id));
  if (ex?.kind === 'token_build') {
    cp.order = ex.tokens.map((t) => t.id);
    cp.tokens = [];
  }
  if (ex?.kind === 'matching') {
    cp.order = [];
    const right: string[] = [];
    for (let i = 0; i < ex.pairs.length; i += ex.capacity) {
      const page = ex.pairs.slice(i, i + ex.capacity);
      cp.order.push(...shuffle(page.map((p) => p.left)));
      right.push(...shuffle(page.map((p) => p.right)));
    }
    cp.board = { right, resolved: [], helped: [], selected: null };
  }
  return cp;
}
export type Matching = Extract<Exercise, { kind: 'matching' }>;
export function boardPage(ex: Matching, cp: Checkpoint, pendingPair?: string) {
  const board = cp.board!;
  const first = cp.order.findIndex((left) => {
    const id = ex.pairs.find((p) => p.left === left)!.id;
    return pendingPair ? id === pendingPair : !board.resolved.includes(id);
  });
  const start = ex.capacity * Math.floor((first < 0 ? cp.order.length - 1 : first) / ex.capacity);
  return {
    left: cp.order.slice(start, start + ex.capacity),
    right: board.right.slice(start, start + ex.capacity),
  };
}
// Some manuscripts attach mismatch feedback and evidence to the highlighted left item.
export function assessedPair(ex: Matching, first: Endpoint, second: string | null) {
  return ex.feedbackSide === 'left' && first.side === 'right' && second !== null
    ? ex.pairs.find((p) => p.left === second)
    : ex.pairs.find((p) => p[first.side] === first.id);
}
export function evaluatePair(
  ex: Matching,
  cp: Checkpoint,
  raw: string,
  revision: number,
  priorHelp = false,
): Outcome {
  const { first, second } = pairAnswer.parse(JSON.parse(raw)),
    board = cp.board!;
  const page = boardPage(ex, cp),
    other = first.side === 'left' ? 'right' : 'left';
  const selected = ex.pairs.find((p) => p[first.side] === first.id);
  const pair = assessedPair(ex, first, second);
  if (
    !pair ||
    !selected ||
    !page[first.side].includes(first.id) ||
    board.resolved.includes(selected.id)
  )
    throw Error('Unavailable pair');
  if (
    second !== null &&
    (!page[other].includes(second) ||
      ex.pairs.some((p) => p[other] === second && board.resolved.includes(p.id)))
  )
    throw Error('Unavailable endpoint');
  const forced =
    page.left.filter((left) => !board.resolved.includes(ex.pairs.find((p) => p.left === left)!.id))
      .length === 1;
  const kind = second === null ? 'not_sure' : selected[other] === second ? 'accepted' : 'conflict';
  const assisted = forced || second === null || priorHelp || board.helped.includes(pair.id);
  const mode = assisted ? 'supported_recognition' : 'written_recognition';
  return {
    classification: kind,
    model: pair.leftText + ' — ' + pair.rightText,
    feedback:
      kind === 'accepted'
        ? (pair.confirmation ?? ex.feedback.correct)
        : kind === 'not_sure'
          ? (pair.reveal ?? pair.feedback)
          : pair.feedback,
    modality: mode,
    assisted,
    revision,
    scorer: 1,
    pair: { id: pair.id, sense: pair.sense, forced },
    observations: (pair.target ? [pair.target, ...(pair.additionalTargets ?? [])] : []).map(
      (target) => ({
        target,
        ...(pair.form && target === pair.target ? { form: pair.form } : {}),
        assisted,
        modality: mode,
        evidence:
          kind === 'accepted'
            ? 'demonstrated'
            : kind === 'not_sure' || target !== pair.target
              ? 'unverified'
              : 'difficulty',
      }),
    ),
    canRetry: kind === 'conflict',
    canContinue: true,
  };
}
export function applyPair(ex: Matching, cp: Checkpoint, result: Outcome) {
  const board = cp.board!,
    id = result.pair!.id;
  const helped = new Set(board.helped);
  if (result.classification !== 'accepted') {
    helped.add(id);
    // The model names both endpoints. With two choices left it also identifies the other relation.
    const page = boardPage(ex, cp);
    const remaining = ex.pairs.filter(
      (p) => page.left.includes(p.left) && !board.resolved.includes(p.id),
    );
    if (remaining.length === 2) for (const p of remaining) helped.add(p.id);
  }
  return {
    ...board,
    selected: null,
    resolved: result.classification === 'conflict' ? board.resolved : [...board.resolved, id],
    helped: [...helped],
  };
}
