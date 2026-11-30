import { languageIds, languages } from '../../domain/languages';
import type { HistoryScope } from '../../navigation/destinations';
import { periodBounds, spokenDuration } from './calendar';
import type { StudyTimeStore } from './store';
export type History = ReturnType<StudyTimeStore['history']>;
export type Day = History['days'][number];
export type Grouping = 'days' | 'weeks' | 'months' | 'quarters' | 'years';
export type Bucket = { start: string; end: string; ms: Day['ms']; day?: Day };
export const inScope = (scope: HistoryScope) => (scope === 'both' ? languageIds : [scope]);
export const scopeName = (scope: HistoryScope) =>
  scope === 'both' ? 'Both' : languages[scope].name;
export function civilDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T12:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
export function dateLabel(day: string, options: Intl.DateTimeFormatOptions) {
  return new Date(day + 'T12:00:00Z').toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' });
}
export const fullDate = (d: string) =>
  dateLabel(d, { day: 'numeric', month: 'long', year: 'numeric' });
export function rangeLabel(start: string, end: string) {
  if (start === end) return fullDate(start);
  if (start.slice(0, 7) === end.slice(0, 7)) return Number(start.slice(-2)) + '–' + fullDate(end);
  return (
    dateLabel(start, {
      day: 'numeric',
      month: 'short',
      ...(start.slice(0, 4) !== end.slice(0, 4) ? { year: 'numeric' } : {}),
    }) +
    ' – ' +
    fullDate(end)
  );
}
export function lifetimeGrouping(start: string, end: string): Grouping {
  const months =
    (Number(end.slice(0, 4)) - Number(start.slice(0, 4))) * 12 +
    Number(end.slice(5, 7)) -
    Number(start.slice(5, 7)) +
    1;
  return months <= 12 ? 'months' : months <= 48 ? 'quarters' : 'years';
}
export function buckets(days: Day[], grouping: Grouping) {
  const grouped = new Map<string, Bucket>();
  for (const d of days) {
    if (grouping !== 'days' && (d.status === 'untracked' || d.status === 'future')) continue;
    const month = d.day.slice(0, 7),
      year = month.slice(0, 4);
    const key =
      grouping === 'days'
        ? d.day
        : grouping === 'weeks'
          ? periodBounds('week', d.day, d.day).start
          : grouping === 'months'
            ? month
            : grouping === 'quarters'
              ? year + '-Q' + Math.ceil(Number(month.slice(5)) / 3)
              : year;
    const row = grouped.get(key) ?? {
      start: d.day,
      end: d.day,
      ms: { fi: 0, sv: 0 },
      day: grouping === 'days' ? d : undefined,
    };
    row.end = d.day;
    row.ms.fi += d.ms.fi;
    row.ms.sv += d.ms.sv;
    grouped.set(key, row);
  }
  return [...grouped.values()];
}
export function scaleMaximum(rows: Bucket[], scope: HistoryScope) {
  return rows.reduce((max, r) => Math.max(max, ...inScope(scope).map((id) => r.ms[id])), 0);
}
export function goalLabel(d: Day, scope: HistoryScope) {
  if (d.status === 'future') return 'Upcoming';
  if (d.status === 'untracked') return 'Before tracking';
  if (
    d.status === 'today' &&
    d.reached &&
    !(scope === 'both' ? d.reached.fi || d.reached.sv : d.reached[scope])
  )
    return 'Today in progress';
  const status = !d.reached
    ? 'Goal off'
    : scope !== 'both'
      ? d.reached[scope]
        ? 'Daily goal reached'
        : 'Daily goal not reached'
      : d.reached.fi && d.reached.sv
        ? 'Both daily goals reached'
        : d.reached.fi
          ? 'Finnish goal reached'
          : d.reached.sv
            ? 'Swedish goal reached'
            : 'Neither daily goal reached';
  return d.status === 'today' ? 'Today in progress · ' + status : status;
}
export function accessibleBucket(row: Bucket, scope: HistoryScope) {
  const date = row.day
    ? dateLabel(row.start, { weekday: 'long', month: 'long', day: 'numeric' })
    : rangeLabel(row.start, row.end);
  const state = row.day && goalLabel(row.day, scope);
  if (row.day?.status === 'future' || row.day?.status === 'untracked') return date + '. ' + state;
  return [
    date,
    ...inScope(scope).map((id) => languages[id].name + ', ' + spokenDuration(row.ms[id])),
    state,
  ]
    .filter(Boolean)
    .join('. ');
}
