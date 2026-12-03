import type { Outcome } from './interaction';

export type WritingSample = { turn: string; task: string; dimension?: string; suppliedOpening?: true };

export const foundationsSamples: Record<'fi' | 'sv', WritingSample[]> = {
  fi: [
    { turn: 'route-sequence', task: 'Follow a written straight, left and right sequence' },
    { turn: 'unit8-ask-station', task: 'Ask where the station is' },
    { turn: 'unit8-downtown', task: 'Say where you are going' },
    { turn: 'unit8-source', task: 'Read where someone is coming from' },
    { turn: 'a1-introduction', task: 'Read an introduction' },
    { turn: 'a1-today-coffee', task: 'Write what you drink today' },
    { turn: 'a1-red-house', task: 'Describe a house by colour' },
    { turn: 'a1-integrated-three-lines', task: 'Write three lines about a fictional day' },
  ],
  sv: [
    { turn: 'visitor-question', task: 'Ask for the visitor’s missing detail' },
    { turn: 'visitor-reply', task: 'Read the visitor’s reply' },
    { turn: 'visitor-introduction', task: 'Write the visitor’s relationship', dimension: 'Relationship' },
    { turn: 'class-meeting', task: 'Tell a classmate where and when to meet' },
    { turn: 'class-personal-timetable', task: 'Complete a timetable line from a supplied time', suppliedOpening: true },
    { turn: 'break-price', task: 'Read the seller’s total' },
    { turn: 'break-plan', task: 'Suggest an activity that fits both schedules' },
    { turn: 'dated-profile', task: 'Report a finished event and a current fact', dimension: 'Usable update' },
  ],
};

export function writingSampleStatus(
  { dimension, suppliedOpening }: Pick<WritingSample, 'dimension' | 'suppliedOpening'>,
  outcome?: Outcome,
) {
  const result = dimension ? outcome?.dimensions?.[dimension] : outcome?.capability?.result;
  const supported = outcome?.assisted || (dimension
    ? outcome?.assistedDimensions?.includes(dimension)
    : outcome?.assistedDimensions?.length);
  if (outcome?.classification === 'not_sure' || (result === 'demonstrated' && (
    suppliedOpening || supported || (outcome?.modality !== 'written_recognition' && outcome?.modality !== 'independent_retrieval')
  ))) return 'With support';
  if (result === 'demonstrated') return outcome?.modality === 'written_recognition'
    ? 'Understood in writing' : 'Communicated independently in writing';
  if (result === 'difficulty' || outcome?.classification === 'near' || outcome?.classification === 'conflict')
    return 'Worth revisiting';
  return 'Not yet verified';
}

export function summarizeWritingSamples(samples: WritingSample[], outcomes: ReadonlyMap<string, Outcome>) {
  return samples.map((sample) => {
    const outcome = outcomes.get(sample.turn);
    return {
      label: writingSampleStatus(sample, outcome),
      detail: outcome?.classification === 'not_sure' ? 'Model opened · ' + sample.task : sample.task,
    };
  });
}
