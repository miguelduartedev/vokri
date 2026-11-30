import { activities, shiftDay, type Credit } from '@/learning/time/calendar';
import type { StudyTimeStore } from '@/learning/time/store';

// Published design totals constrain the language, week, month and activity margins.
// The allocation inside earlier months is disposable test data.
export function historyFixture(time: StudyTimeStore) {
  type Day = { day: string; target: number | null; fi: number; sv: number };
  const days: Day[] = [];
  function span(start: string, end: string, fi: number, sv: number, met: number, off: number) {
    const part: Day[] = [];
    for (let d = start; d <= end; d = shiftDay(d, 1))
      part.push({ day: d, target: 20, fi: 0, sv: 0 });
    for (let i = 0; i < off; i++) part[part.length - 1 - i].target = null;
    const count = met || off;
    for (let i = 0; i < count; i++) {
      part[i].fi = Math.floor(fi / count) + (i < fi % count ? 1 : 0);
      part[i].sv = Math.floor(sv / count) + (i < sv % count ? 1 : 0);
    }
    days.push(...part);
  }
  span('2026-06-15', '2026-06-30', 465, 334, 7, 2);
  span('2026-07-01', '2026-07-31', 892, 655, 14, 5);
  span('2026-08-01', '2026-08-31', 912, 639, 13, 5);
  span('2026-09-01', '2026-09-30', 866, 656, 13, 4);
  span('2026-10-01', '2026-10-31', 754, 510, 12, 4);
  span('2026-11-01', '2026-11-01', 24, 26, 1, 0);
  span('2026-11-02', '2026-11-08', 149, 104, 1, 0);
  span('2026-11-09', '2026-11-15', 169, 97, 1, 0);
  span('2026-11-16', '2026-11-22', 79, 0, 0, 7);
  [
    [20, 12, 20],
    [27, 21, 20],
    [0, 0, null],
    [15, 18, 15],
    [25, 20, 20],
    [12, 7, 20],
    [8, 4, 20],
  ].forEach(([fi, sv, target], i) =>
    days.push({ day: shiftDay('2026-11-23', i), fi: fi!, sv: sv!, target }),
  );
  const beforeNovember = [3650 - 404, 2316 - 218, 633 - 89, 921 - 126],
    earlyNovember = [404 - 91, 218 - 51, 89 - 20, 126 - 27],
    week = [91 - 24, 51 - 15, 20 - 7, 27 - 2],
    tuesday = [24, 15, 7, 2];
  let receipt = 0;
  for (const d of days) {
    time.setGoal(d.day, d.target);
    const remaining =
      d.day < '2026-11-01'
        ? beforeNovember
        : d.day < '2026-11-23'
          ? earlyNovember
          : d.day === '2026-11-24'
            ? tuesday
            : week;
    const parts: Credit[] = [];
    for (const language of ['fi', 'sv'] as const) {
      for (let n = 0; n < d[language]; n++) {
        const i = remaining.indexOf(Math.max(...remaining));
        if (remaining[i] <= 0) throw Error('Fixture activity budget exhausted');
        remaining[i]--;
        const activity = activities[i],
          part = parts.find((p) => p.language === language && p.activity === activity);
        if (part) part.ms += 60000;
        else parts.push({ day: d.day, language, activity, ms: 60000 });
      }
    }
    if (parts.length) time.credit(++receipt, parts, d.day);
  }
}
