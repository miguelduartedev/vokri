import type { AppLocale } from '../../i18n/locale';
import { translator } from '../../i18n/messages';
import { languageIds } from '../../domain/languages';
import type { HistoryScope } from '../../navigation/destinations';
import { periodBounds, spokenDuration } from './calendar';
import type { StudyTimeStore } from './store';
export type History = ReturnType<StudyTimeStore['history']>;
export type Day = History['days'][number];
export type Grouping = 'days' | 'weeks' | 'months' | 'quarters' | 'years';
export type Bucket = { start: string; end: string; ms: Day['ms']; day?: Day };
export const inScope = (scope: HistoryScope) => (scope === 'both' ? languageIds : [scope]);
export const scopeName = (scope: HistoryScope, locale: AppLocale = 'en') =>
  scope === 'both' ? translator(locale).t('time.studyBoth') : translator(locale).languageName(scope);
export function civilDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T12:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
export function dateLabel(day: string, options: Intl.DateTimeFormatOptions, locale: AppLocale = 'en') {
  return new Date(day + 'T12:00:00Z').toLocaleDateString(locale === 'en' ? 'en-GB' : locale, { ...options, timeZone: 'UTC' });
}
export const fullDate = (d: string, locale: AppLocale = 'en') =>
  dateLabel(d, { day: 'numeric', month: 'long', year: 'numeric' }, locale);
export function rangeLabel(start: string, end: string, locale: AppLocale = 'en') {
  if (start === end) return fullDate(start, locale);
  if (start.slice(0, 7) === end.slice(0, 7)) return Number(start.slice(-2)) + '–' + fullDate(end, locale);
  return (
    dateLabel(start, {
      day: 'numeric',
      month: 'short',
      ...(start.slice(0, 4) !== end.slice(0, 4) ? { year: 'numeric' } : {}),
    }, locale) +
    ' – ' +
    fullDate(end, locale)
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
export function goalLabel(d: Day, scope: HistoryScope, locale: AppLocale = 'en') {
  const { t } = translator(locale);
  if (d.status === 'future') return t('time.statusUpcoming');
  if (d.status === 'untracked') return t('time.beforeTracking');
  if (
    d.status === 'today' &&
    d.reached &&
    !(scope === 'both' ? d.reached.fi || d.reached.sv : d.reached[scope])
  )
    return t('time.statusToday');
  const status = !d.reached
    ? t('time.statusOff')
    : scope !== 'both'
      ? d.reached[scope]
        ? t('time.goalReached')
        : t('time.statusNotReached')
      : d.reached.fi && d.reached.sv
        ? t('time.statusBothReached')
        : d.reached.fi
          ? t('time.statusFinnishReached')
          : d.reached.sv
            ? t('time.statusSwedishReached')
            : t('time.statusNeitherReached');
  return d.status === 'today' ? t('time.statusToday') + ' · ' + status : status;
}
export function accessibleBucket(row: Bucket, scope: HistoryScope, locale: AppLocale = 'en') {
  const { languageName } = translator(locale);
  const date = row.day
    ? dateLabel(row.start, { weekday: 'long', month: 'long', day: 'numeric' }, locale)
    : rangeLabel(row.start, row.end, locale);
  const state = row.day && goalLabel(row.day, scope, locale);
  if (row.day?.status === 'future' || row.day?.status === 'untracked') return date + '. ' + state;
  return [
    date,
    ...inScope(scope).map((id) => languageName(id) + ', ' + spokenDuration(row.ms[id], locale)),
    state,
  ]
    .filter(Boolean)
    .join('. ');
}
