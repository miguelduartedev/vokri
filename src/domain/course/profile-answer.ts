type Profile = 'vera' | 'asta' | 'elin';
type Evidence = 'demonstrated' | 'difficulty' | 'unverified';

const dates = 'i går|igår|i förrgår|i dag|idag|nu|förut|då';
const actors = 'vera|asta|elin|hon|han|jag';
const verbs = 'ska flytta|ska jobba|flyttade|jobbade|arbetade|jobbar|arbetar|bodde|bor|såg';
const verbGroup = '(?<verb>' + verbs + ') (?<detail>.+?)';
const timeTail = '(?: (?<last>' + dates + '))?$';
const subjectFirst = new RegExp(
  '^(?:(?<actor>' + actors + ') )?' + verbGroup + timeTail,
  'u',
);
const timeFirst = new RegExp(
  '^(?<first>' + dates + ') (?<verb>' + verbs + ')(?: (?<actor>' + actors + '))? (?<detail>.+)$',
  'u',
);
const trailingTime = new RegExp('^(?<detail>.+?) (?<time>' + dates + ')$', 'u');
const middleTime = new RegExp('^(?<time>' + dates + ') (?<detail>.+)$', 'u');

const evidence = (ok: boolean, found = true): Evidence =>
  ok ? 'demonstrated' : found ? 'difficulty' : 'unverified';

function clause(text: string, legacy: boolean) {
  const match = (text.match(timeFirst) ?? text.match(subjectFirst))?.groups;
  if (!match) return;
  const middle = match.detail.match(middleTime)?.groups;
  const detail = middle?.detail ?? match.detail;
  const trailing = !legacy && match.first ? detail.match(trailingTime)?.groups : undefined;
  const times = legacy
    ? [match.first ?? match.last ?? middle?.time]
    : [match.first, match.last, middle?.time, trailing?.time];
  return {
    actor: match.actor,
    verb: match.verb,
    detail: trailing?.detail ?? detail,
    times: times.filter((time): time is string => !!time),
  };
}

const isCurrent = (time: string) => ['nu', 'i dag', 'idag'].includes(time);

export function assessProfile(
  raw: string,
  profile: Profile,
  normalize: (value: string) => string,
  legacy: boolean,
) {
  const parts = raw.trim().replace(/[.!?]+$/u, '').split(/\s*[.!?]\s*|\s+och\s+/iu).map(normalize);
  const claims = parts.map((part) => clause(part, legacy));
  const actor = claims.some(Boolean) && claims.every((part) => !part?.actor || part.actor === 'hon' || part.actor === profile);
  const named = claims.some((part) => part?.actor === profile);
  const dimensions: Record<string, Evidence> = {
    Actor: evidence(actor, claims.some(Boolean)),
    'Named person': evidence(named, claims.some((part) => !!part?.actor && part.actor !== 'hon')),
  };
  if (profile === 'elin') {
    const home = claims.find((part) => part && ['bor', 'bodde'].includes(part.verb));
    const work = claims.find((part) => part && ['jobbar', 'jobbade'].includes(part.verb));
    const currentHome = home?.verb === 'bor' && home.detail === 'i lund' && home.times.every(isCurrent);
    const currentWork = work?.verb === 'jobbar' && work.detail === 'i malmö' && work.times.every(isCurrent);
    dimensions['Current home'] = evidence(currentHome, !!home);
    dimensions['Current work'] = evidence(currentWork, !!work);
    return { accepted: actor && currentHome && currentWork && parts.length === 2, dimensions };
  }
  const oldVerbs = ['flyttade', 'jobbade', 'arbetade', 'ska flytta', 'ska jobba', 'såg'];
  const event = claims.find((part) => part && oldVerbs.includes(part.verb));
  const present = claims.find((part) => part && part !== event);
  const vera = profile === 'vera';
  const eventContent = vera
    ? event?.verb === 'flyttade' && event.detail === 'till mora'
    : !!event && ['jobbade', 'arbetade'].includes(event.verb) && event.detail === 'hemma';
  const eventTime = !!event && event.times.every((time) => vera ? time === 'då' : ['i går', 'igår'].includes(time));
  const currentContent = vera
    ? !!present && ['jobbar', 'arbetar'].includes(present.verb) && present.detail === 'hemma'
    : present?.verb === 'bor' && present.detail === 'i falun';
  const currentTime = !!present && present.times.every(isCurrent);
  const accepted = actor && eventContent && eventTime && currentContent && currentTime && parts.length === 2;
  dimensions['Completed event'] = evidence(eventContent, !!event);
  dimensions['Event time frame'] = evidence(eventTime, !!event);
  dimensions[vera ? 'Current routine' : 'Current home'] = evidence(currentContent && currentTime, !!present);
  dimensions['Past form'] = evidence(event?.verb === (vera ? 'flyttade' : 'jobbade'), !!event && event.verb !== 'arbetade');
  dimensions['Present form'] = evidence(present?.verb === (vera ? 'jobbar' : 'bor'), !!present && present.verb !== 'arbetar');
  dimensions['Usable update'] = evidence(accepted, claims.some(Boolean));
  return { accepted, dimensions };
}
