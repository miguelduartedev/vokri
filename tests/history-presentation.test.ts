import { elapsedLabel } from '@/learning/time/calendar';
import {
  accessibleBucket,
  buckets,
  civilDate,
  lifetimeGrouping,
  scaleMaximum,
} from '@/learning/time/presentation';
import { migrateLearning } from '@/learning/database';
import { LearningStore } from '@/learning/store';
import { testDatabase } from './learning-db';
import { historyFixture } from './history-fixture';

it('projects exact approved calendar margins, independent goals and filtered tracks from stored milliseconds', () => {
  const db = testDatabase();
  migrateLearning(db);
  const { time } = new LearningStore(db, () => true);
  const today = '2026-11-29';
  expect(time.hasHistory(today)).toBe(false);
  historyFixture(time);
  expect(time.hasHistory(today)).toBe(true);
  const week = time.history('week', today, today),
    month = time.history('month', today, today),
    all = time.history('all', today, today);
  expect(
    [week, month, all].map((h) => [
      h.totals.fi / 60000,
      h.totals.sv / 60000,
      elapsedLabel(h.milliseconds),
      h.goals.both,
      h.goals.eligible,
    ]),
  ).toEqual([
    [107, 82, '3 h 9 min', 3, 5],
    [528, 309, '13 h 57 min', 6, 20],
    [4417, 3103, '125 h 20 min', 65, 139],
  ]);
  expect([week, month, all].map((h) => Object.values(h.activity).map((n) => n / 60000))).toEqual([
    [91, 51, 20, 27],
    [404, 218, 89, 126],
    [3650, 2316, 633, 921],
  ]);
  expect(
    buckets(month.days, 'weeks').map((r) => [r.start, r.end, r.ms.fi / 60000, r.ms.sv / 60000]),
  ).toEqual([
    ['2026-11-01', '2026-11-01', 24, 26],
    ['2026-11-02', '2026-11-08', 149, 104],
    ['2026-11-09', '2026-11-15', 169, 97],
    ['2026-11-16', '2026-11-22', 79, 0],
    ['2026-11-23', today, 107, 82],
  ]);
  expect(buckets(all.days, 'months')[0].start).toBe('2026-06-15');
  const rows = buckets(week.days, 'days');
  expect(scaleMaximum(rows, 'both')).toBe(27 * 60000);
  expect(scaleMaximum(rows, 'sv')).toBe(21 * 60000);
  expect(accessibleBucket(rows[1], 'both')).toContain(
    'Finnish, 27 minutes. Swedish, 21 minutes. Both daily goals reached',
  );
  expect(accessibleBucket(rows[2], 'fi')).toContain('Goal off');
  expect(accessibleBucket(rows[6], 'sv')).toContain('Today in progress');
  const detail = time.history('all', today, today, 'sv', {
    start: '2026-11-24',
    end: '2026-11-24',
  });
  expect(detail.milliseconds).toBe(21 * 60000);
  expect(detail.days).toHaveLength(1);
  expect(
    time.history('all', today, today, 'both', { start: '2026-11-26', end: '2026-11-26' }).days[0]
      .target,
  ).toBe(15);
  db.closeSync();
});
it('groups extended histories into calendar quarters and years and rejects invalid civil days', () => {
  expect(lifetimeGrouping('2024-07-01', '2025-06-30')).toBe('months');
  expect(lifetimeGrouping('2024-07-01', '2025-07-01')).toBe('quarters');
  expect(lifetimeGrouping('2020-01-01', '2026-01-01')).toBe('years');
  expect(civilDate('2024-02-29')).toBe(true);
  for (const v of ['2026-02-29', '2026-99-01', 'yesterday', [], undefined])
    expect(civilDate(v)).toBe(false);
});
