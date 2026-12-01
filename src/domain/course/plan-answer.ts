import type { CourseUnit } from './schema';

type TextExercise = Extract<CourseUnit['lesson']['exercises'][number], { kind: 'text_input' }>;
type Scenario = NonNullable<TextExercise['planSuggestion']>;

const days = 'fredag|lördag';
const hours = '(?:(?:kl|klockan) )?(?:sex|sju|åtta|\\d{1,2}(?::00)?)';
const groupedTime = (hour: string) => new RegExp(
  '^(?:på (?<dayFirst>' + days + ')(?: (?<lateHour>' + hour + '))?|(?<earlyHour>' + hour + ')(?: på (?<dayLast>' + days + '))?)$',
  'u',
);
const modernClock = groupedTime(hours);
const legacyClock = groupedTime(hours.replace(':00', '[ :.]00'));
const proposal =
  /^(?:(vi ska|vi kan|ska vi|vill du|jag ska) )?(en film|film|ett spel|spel|se (?:en )?film|spela(?: ett spel)?|ser (?:en )?film|spelar(?: ett spel)?)(?: (.+))?$/u;
const frontedPlan = /^(på (?:fredag|lördag)) ska vi (.+)$/u;

function matchesHour(time: string, hour: number) {
  const eveningWord = { 18: 'sex', 19: 'sju', 20: 'åtta' }[hour];
  const value = time.replace(/^(?:kl|klockan) /u, '');
  return value === eveningWord || new RegExp('^' + hour + '(?:[ :.]00)?$', 'u').test(value);
}

export function assessPlan(answer: string, expected: Scenario, legacy: boolean) {
  const fronted = answer.match(frontedPlan);
  const line = fronted ? 'vi ska ' + fronted[2] : answer;
  const parts = line.match(proposal);
  if (!parts) return;
  const [, lead, activity, time] = parts;
  if (lead === 'jag ska' && !expected.statementOnly) return;
  const timing = [fronted?.[1], time].filter(Boolean).join(' ');
  const calendar = timing.match(legacy ? legacyClock : modernClock)?.groups;
  const statedDays = legacy || calendar ? [] : [...timing.matchAll(/(?:^| )på (fredag|lördag)(?=$| )/gu)];
  const day = calendar?.dayFirst ?? calendar?.dayLast ??
    (statedDays.length === 1 ? statedDays[0][1] : undefined);
  const hour = calendar?.lateHour ?? calendar?.earlyHour;
  const correctActivity = (activity.includes('film') ? 'film' : 'games') === expected.activity;
  const correctDay = day === expected.day;
  const correctHour = !!hour && matchesHour(hour, expected.hour);
  const usesVerb = /^(?:se |ser |spela(?: |$)|spelar(?: |$))/u.test(activity);
  const base = usesVerb && !/^(?:ser |spelar(?: |$))/u.test(activity);
  const sensibleGroup = lead ? base : !usesVerb;
  const feasible = !!calendar && correctActivity && correctDay && (correctHour || (!hour && expected.implicitHour));
  const statement = lead === 'vi ska' && base;
  let feedbackKey: string | undefined;
  if (expected.statementOnly) {
    if (answer.startsWith('jag ska se ')) feedbackKey = 'Jag ska se';
    else if (lead === 'vi ska' && !base) feedbackKey = 'Vi ska ser';
    else if (day === 'fredag') feedbackKey = 'På fredag';
  } else if (expected.activity === 'film' && correctActivity) {
    if (day === 'fredag') feedbackKey = 'Friday film';
    else if (correctDay && hour && matchesHour(hour, 19)) feedbackKey = 'Saturday at seven';
  } else if (expected.activity === 'games') {
    if (!correctActivity) feedbackKey = 'Film';
    else if (day === 'lördag') feedbackKey = 'Saturday games';
    else if (correctDay && hour && matchesHour(hour, 18)) feedbackKey = 'Friday at six';
  }
  return {
    feedbackKey,
    accepted: feasible && sensibleGroup && (!expected.statementOnly || statement),
    dimensions: {
      Activity: correctActivity ? 'demonstrated' : 'difficulty',
      Day: correctDay ? 'demonstrated' : day || statedDays.length ? 'difficulty' : 'unverified',
      Hour: correctHour ? 'demonstrated' : hour ? 'difficulty' : 'unverified',
      ...(expected.reportConstruction ? { 'Plan construction': lead && base ? ('demonstrated' as const) : ('unverified' as const) } : {}),
      'Feasible suggestion': feasible && sensibleGroup ? 'demonstrated' : 'difficulty',
      ...(expected.statementOnly
        ? {
            'Plan statement': statement ? ('demonstrated' as const) : ('difficulty' as const),
            'Base action': correctActivity && base ? ('demonstrated' as const) : usesVerb ? ('difficulty' as const) : ('unverified' as const),
          }
        : {}),
    } as const,
  };
}
