import type { LearningLanguage } from '../../domain/languages';

export const activities = ['course', 'cards', 'review', 'library'] as const;
export type Activity = (typeof activities)[number];
export type Credit = { day: string; language: LearningLanguage; activity: Activity; ms: number };

export function localDay(date: Date) {
  return [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}
// UTC here is only a calendar arithmetic coordinate. Study timestamps use local civil time.
export function shiftDay(day: string, count: number) {
  const d = new Date(day + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + count);
  return d.toISOString().slice(0, 10);
}
export function periodBounds(
  period: 'week' | 'month' | 'day' | 'all',
  day: string,
  earliest: string,
) {
  if (period === 'all') return { start: earliest < day ? earliest : day, end: day };
  if (period === 'month') {
    const start = day.slice(0, 7) + '-01';
    const end = new Date(start + 'T12:00:00Z');
    end.setUTCMonth(end.getUTCMonth() + 1, 0);
    return { start, end: end.toISOString().slice(0, 10) };
  }
  if (period === 'day') return { start: day, end: day };
  const weekday = new Date(day + 'T12:00:00Z').getUTCDay();
  const start = shiftDay(day, -((weekday + 6) % 7));
  return { start, end: shiftDay(start, 6) };
}
export function parseGoal(input: string) {
  if (!/^\d+$/.test(input)) return null;
  const value = Number(input);
  return value >= 1 && value <= 180 ? value : null;
}
export function elapsedLabel(ms: number) {
  if (!ms) return '0 min';
  if (ms < 60000) return '<1 min';
  const minutes = Math.floor(ms / 60000);
  if (minutes < 60) return minutes + ' min';
  return Math.floor(minutes / 60) + ' h' + (minutes % 60 ? ' ' + (minutes % 60) + ' min' : '');
}
export function goalProgress(ms: number, minutes: number) {
  const target = minutes * 60000;
  return {
    reached: ms >= target,
    fraction: Math.min(1, ms / target),
    remaining: Math.max(0, Math.ceil((target - ms) / 60000)),
  };
}

export function spokenDuration(ms: number) {
  return elapsedLabel(ms)
    .replace('<1 min', 'less than one minute')
    .replace(/(\d+) min\b/g, (_, n) => n + (n === '1' ? ' minute' : ' minutes'))
    .replace(/(\d+) h\b/g, (_, n) => n + (n === '1' ? ' hour' : ' hours'));
}
