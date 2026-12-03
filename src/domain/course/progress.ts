import type { LearningLanguage } from '../languages';
import type { Outcome, Exercise } from './interaction';
import { courseLessons } from './index';

export interface EvidenceRow {
  lessonId: string;
  exerciseId: string;
  raw: string | null;
  outcome: Outcome;
  createdAt: number;
}
const capabilityNames: Record<string, string> = {
  'belonging-log': 'Introduce a found object',
  'belonging-locate': 'Locate the known item',
  'belonging-read': 'Read an availability message',
  'belonging-owner': 'Identify the claimant',
  'belonging-availability': 'Report available and missing items',
  'check-dont-know': 'Say you do not know',
  'check-want-go': 'Say you want to go',
  'check-permission': 'Ask for permission',
  'check-need-help': 'Recognise a request for help',
  'check-coming': 'Interpret movement towards a friend',
  'check-negative': 'Make a negative language statement',
  'check-study': 'Write what you study',
  'check-can-ask': 'Recognise an ability expression',
  'check-full-reply': 'Connect two statements with mutta',
  'profile-ask': 'Ask for a missing personal detail',
  'profile-read': 'Read a volunteer’s reply',
  'profile-introduce': 'Introduce a volunteer to a colleague',
  'profile-replace': 'Correct a profile field',
  'profile-deny': 'Deny the old profile entry',
  'two-fact-introduction': 'Write a language and location introduction',
  'checkpoint-refer-back': 'Refer back to a known item',
  'checkpoint-who': 'Build a person question',
  'checkpoint-woman': 'Recall a word for a person',
  'checkpoint-speak': 'Write a taught language expression',
  'checkpoint-live': 'Write a taught location expression',
  'checkpoint-ask-language': 'Ask whether someone speaks Finnish',
  'checkpoint-negative': 'Make a familiar statement negative',
  'checkpoint-integrated-intro': 'Arrange a four-sentence introduction',
  'greet-and-introduce': 'Greet and introduce yourself',
  'polite-thanks': 'Thank someone',
  'person-distinction': 'Distinguish the speaker and listener',
  'number-in-context': 'Use a number in context',
  'understand-name-question': 'Recognise a name question',
  'polite-interruption': 'Interrupt politely',
  'affirmative-response': 'Give an affirmative reply',
  welcome: 'Welcome a visitor',
  'your-badge': 'Give your name',
  'ask-the-visitor': 'Ask a visitor’s name',
  'read-the-reply': 'Read a reply',
  'recover-the-detail': 'Ask for a missing detail',
  'identify-the-person': 'Identify the visitor',
  'leave-the-table': 'Say goodbye',
  'listing-inquiry': 'Ask about a jacket in the right size',
  'stock-chair': 'Ask whether a chair is available',
  'stock-status': 'Report whether any chairs are left',
  'known-jackets': 'Ask about a known set of jackets',
  'seller-selection': 'Choose a listing that fits',
  'seller-inquiry': 'Ask a seller about a listing',
  'seller-reply': 'Interpret the seller’s reply',
  'compare-two-chairs': 'Compare two prices',
  'compare-costlier-chair': 'Identify the more expensive chair',
  'price-comparison': 'Communicate a price comparison',
  'ask-experience': 'Ask about an experience',
  'report-current-status': 'Report what is already done',
  'place-status-adverb': 'Place the negative word in a status update',
  'ask-when': 'Ask when a past event happened',
  'experience-read-record': 'Identify evidence of a finished event',
  'experience-question': 'Ask about a film or visit',
  'experience-reply': 'Interpret the experience reply',
  'experience-dated-report': 'Report who did what and when',
  'forecast-choice': 'Choose a day from the forecast',
  'forecast-statement': 'Write a weather update',
  'pass-on-date': 'Pass on a calendar date',
  'destination-update': 'Say where you are heading',
  'rescheduling-weather': 'Read the original forecast',
  'rescheduling-slot': 'Choose a feasible new meeting',
  'rescheduling-confirmation': 'Send the new date and place',
  'rescheduling-ordinal': 'Write an ordinal for a day of the month',
  'rescheduling-static': 'Say where you are',
  'rescheduling-direction': 'Give a destination from the stated viewpoint',
  'travel-plan': 'Say how you will travel',
  'timetable-departure': 'Read a scheduled departure',
  'timetable-feasible': 'Choose a service that arrives in time',
  'travel-log': 'Distinguish a trip from a plan',
  'timetable-service-probe': 'Write a departure statement',
  'read-boarding-point': 'Read where to board',
  'meeting-at-stop': 'Give the stop as a meeting point',
  'request-ticket': 'Ask for a ticket',
  'read-transfer': 'Read a transfer instruction',
  'write-alighting': 'Tell someone where to get off',
  'journey-feasible': 'Choose a feasible line',
  'journey-handover': 'Report the line and alighting stop',
  'journey-arrival': 'Read the scheduled arrival',
  'timetable-service-message': 'Report the scheduled departure',
  'give-waiting-landmark': 'Say where someone is waiting',
  'place-first-probe': 'Begin with the complete place group',
  'ask-for-route': 'Ask how to get to the stop',
  'read-route-reply': 'Read the route reply',
  'read-ordered-directions': 'Read two directions in order',
  'write-one-turn': 'Give the turn and landmark',
  'send-delay-update': 'Update arrival time and place',
  'interval-word': 'Write time until a future moment',
  'read-meeting-route': 'Follow the revised itinerary',
  'relay-meeting-turn': 'Give the turn for the revised route',
  'relay-delay-update': 'Report the revised arrival',
  'relay-meeting-point': 'Tell someone where to wait',
  'directions-interval': 'Write an arrival interval',
  'directions-place-first': 'Report a location starting with the place',
  'notice-audience': 'Identify a notice’s intended group',
  'notice-locate': 'Tell a visitor where to go',
  'notice-hours': 'Read the opening hours',
  'notice-cost': 'Read the cost',
  'notice-access': 'Identify a registration rule',
  'notice-closing-reminder': 'Send a closing-time reminder',
  'notice-compare-choice': 'Choose a visit within the date and budget',
  'notice-recommend': 'Recommend a date and give the reason',
  'notice-book-question': 'Ask to reserve a place',
  'notice-book-status': 'Say that booking is complete',
  'notice-check-choice': 'Choose a feasible visit from two sources',
  'notice-check-hours': 'Read when the venue closes',
  'notice-check-cost': 'Read the visit price',
  'notice-check-access': 'Identify the visit’s booking requirement',
  'notice-check-message': 'Confirm when to go and what to book',
  'chat-identify-item': 'Identify which chat item was sent',
  'chat-request-link': 'Ask for the same link again',
  'chat-firmness': 'Interpret a tentative reply',
  'chat-negative-agree': 'Share a negative preference',
  'chat-positive-agree': 'Share a positive preference',
  'chat-find-constraint': 'Read the scheduling constraint',
  'chat-propose-alternative': 'Suggest a feasible alternative',
  'chat-confirmed-reply': 'Identify a confirmed arrangement',
  'chat-share-new-plan': 'Share the changed place and time',
  'extension-chat-proposal': 'Propose the workable chat option',
  'extension-chat-reply': 'Interpret the firmness of the reply',
  'extension-visit-choice': 'Choose a visit within the deadline and budget',
  'extension-visit-access': 'Identify the visit’s booking rule',
  'extension-visit-proposal': 'Propose the visit date and time',
  'extension-service': 'Select the feasible line',
  'extension-meeting-question': 'Ask where to meet before the visit',
  'extension-meeting-read': 'Read the pre-visit meeting location',
  'extension-booking-update': 'Write the booking status and meeting details',
  'extension-time-first': 'Write a note beginning with the time',
};
function describe(row: EvidenceRow, ex: Exercise) {
  const o = row.outcome,
    model = '“' + o.model.replace(/\*\*/g, '') + '”',
    written = '“' + row.raw + '”';
  if (ex.kind === 'text_input' && ex.selfCheck) {
    return row.raw === null
      ? 'You opened a model for self-assessment.'
      : 'You wrote ' + written + '. A model was shown for comparison.';
  }
  if (o.classification === 'not_sure') return 'You revealed the example ' + model + '.';
  if (o.classification === 'alternative')
    return 'You wrote ' + written + '. ' + o.feedback.replace(/\*\*/g, '');
  if (o.classification === 'unresolved')
    return (
      'Your response ' + written + ' was unverified for this task. The example was ' + model + '.'
    );
  if (o.classification !== 'accepted') {
    const choice =
      ex.kind === 'multiple_choice' ? ex.choices.find((c) => c.id === row.raw)?.text : undefined;
    const answer = choice ?? (ex.kind === 'text_input' || ex.kind === 'transform' ? row.raw : null);
    const context = answer
      ? 'You answered “' + answer + '”. '
      : o.pair
        ? 'This pair needed another look. '
        : '';
    return context + o.feedback.replace(/\*\*/g, '');
  }
  if (o.awareness)
    return 'You noticed a pattern in a written example' + (o.assisted ? ' with support.' : '.');
  if (o.capability?.turn === 'profile-introduce' && !o.assisted)
    return 'You wrote ' + written + ' using the displayed profile and reply.';
  if (o.capability?.turn === 'profile-replace' && !o.assisted)
    return 'You supplied ' + written + ' for the incorrect field using the profile.';
  if (o.pair?.forced) return 'You completed the last available pair, ' + model + '.';
  if (o.capability?.turn === 'your-badge' && ex.kind === 'text_input')
    return (
      'You used the name supplied on your badge and wrote ' +
      written +
      (o.assisted ? ' after feedback.' : '.')
    );
  const selected =
    ex.kind === 'multiple_choice' ? ex.choices.find((c) => c.id === row.raw)?.text : undefined;
  const identified = selected ? '“' + selected.replace(/\*\*/g, '') + '”' : model;
  switch (o.modality) {
    case 'written_recognition':
      return 'You identified ' + identified + ' in a written exercise.';
    case 'cued_retrieval':
      return 'You wrote ' + written + ' with a cue.';
    case 'independent_retrieval':
      return 'You wrote ' + written + ' without a hint.';
    case 'guided_construction':
      return (
        'You constructed ' +
        model +
        (ex.capability === 'checkpoint-integrated-intro'
          ? ' using four supplied sentences.'
          : ' using supplied words.')
      );
    case 'transformation':
      return 'You adapted the supplied sentence and wrote ' + written + '.';
    case 'supported_recognition':
      return 'You identified ' + identified + ' with support.';
    case 'supported_production':
      return ex.kind === 'token_build'
        ? 'You rebuilt ' + model + ' with support.'
        : 'You completed the response ' + written + ' after feedback.';
  }
}
export type ProgressPresentation = {
  title: string;
  description: string;
  source: string;
  prompt: string;
  dimensions: string[];
};
type PresentEvidence = (item: ProgressPresentation, unit: ReturnType<typeof courseLessons>[number], exercise: Exercise, row: EvidenceRow) => ProgressPresentation;

export function practicalProgress(language: LearningLanguage, rows: EvidenceRow[], present?: PresentEvidence) {
  // CourseStore supplies newest receipt first, breaking timestamp ties by insertion order.
  const recent = [],
    revisit = [];
  const used = new Set<string>(),
    settled = new Set<string>();
  const lessons = courseLessons(language);
  for (const row of rows) {
    const unit = lessons.find((u) => u.lesson.id === row.lessonId),
      ex = unit?.lesson.exercises.find((e) => e.id === row.exerciseId);
    if (!unit || !ex) continue;
    const o = row.outcome,
      turn = o.capability?.turn,
      obs = o.observations,
      target = obs
        .map(
          (t) =>
            t.form ??
            unit.vocabulary.find((w) => w.wordId === t.target)?.form ??
            [...unit.phrases, ...(unit.concepts ?? [])].find((p) => p.id === t.target)?.expression,
        )
        .filter(Boolean)
        .join(' · ');
    const title =
      (turn && capabilityNames[turn]) ||
      o.pair?.sense ||
      target ||
      (o.awareness ? 'Notice a written pattern' : unit.lesson.title);
    const strand = [ex.id, o.pair?.id ?? ''].join('/'),
      key = JSON.stringify([
        strand,
        o.classification,
        o.modality,
        o.assisted,
        o.pair?.forced,
        o.dimensions,
        o.assistedDimensions,
      ]);
    if (used.has(key)) continue;
    used.add(key);
    const item = {
      key,
      title,
      description: describe(row, ex),
      source: unit.lesson.title,
      prompt: ex.prompt.replace(/\*\*/g, ''),
      dimensions: Object.entries(o.dimensions ?? {}).map(
        ([part, result]) =>
          part + ' · ' + result + (o.assistedDimensions?.includes(part) ? ' with support' : ''),
      ),
      form: obs
        .map((t) => t.form)
        .filter(Boolean)
        .join(' · '),
    };
    const displayed = present ? { ...item, ...present(item, unit, ex, row) } : item;
    recent.push(displayed);
    if (!settled.has(strand)) {
      settled.add(strand);
      if ((ex.kind !== 'text_input' || !ex.selfCheck) && (o.classification !== 'accepted' || o.assisted))
        revisit.push(displayed);
    }
  }
  return { recent, revisit };
}
