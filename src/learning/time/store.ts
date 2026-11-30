import type { LearningLanguage } from '../../domain/languages';
import type { LearningDatabase } from '../database';
import { activities, periodBounds, shiftDay, type Activity, type Credit } from './calendar';

interface ClockRow {
  coverageStart: string;
  openDay: string;
  latestDay: string;
  target: number | null;
  receipt: number;
}
interface Period {
  startDay: string;
  endDay: string;
  target: number | null;
}
const breakdown = (): Record<Activity, number> => ({ course: 0, cards: 0, review: 0, library: 0 });

export class StudyTimeStore {
  constructor(
    private db: LearningDatabase,
    private commit: <T>(fn: () => T) => T,
  ) {}
  state() {
    return this.db.getAllSync<ClockRow>('SELECT * FROM study_clock WHERE id=1')[0];
  }
  private insertPeriod(start: string, end: string, target: number | null) {
    this.db.runSync('INSERT INTO study_goal_history VALUES(?,?,?)', start, end, target);
  }
  // Replace only this closed interval. On a revisited date, preserve both neighbours.
  private freeze(start: string, end: string, target: number | null) {
    const touching = this.db.getAllSync<Period>(
      'SELECT * FROM study_goal_history WHERE endDay>=? AND startDay<=? ORDER BY startDay',
      shiftDay(start, -1),
      shiftDay(end, 1),
    );
    for (const p of touching) {
      if (p.target !== target && (p.endDay < start || p.startDay > end)) continue;
      this.db.runSync('DELETE FROM study_goal_history WHERE startDay=?', p.startDay);
      if (p.startDay < start) {
        if (p.target === target) start = p.startDay;
        else this.insertPeriod(p.startDay, shiftDay(start, -1), p.target);
      }
      if (p.endDay > end) {
        if (p.target === target) end = p.endDay;
        else this.insertPeriod(shiftDay(end, 1), p.endDay, p.target);
      }
    }
    this.insertPeriod(start, end, target);
  }
  private move(day: string, s: ClockRow | undefined) {
    if (!s) {
      this.db.runSync(
        'INSERT INTO study_clock(id,coverageStart,openDay,latestDay) VALUES(1,?,?,?)',
        day,
        day,
        day,
      );
      return;
    }
    if (day === s.openDay) return;
    const forward = day > s.latestDay;
    this.freeze(
      s.openDay,
      forward && s.openDay === s.latestDay ? shiftDay(day, -1) : s.openDay,
      s.target,
    );
    if (forward && s.openDay !== s.latestDay && shiftDay(s.latestDay, 1) < day)
      this.freeze(shiftDay(s.latestDay, 1), shiftDay(day, -1), s.target);
    this.db.runSync(
      'UPDATE study_clock SET openDay=?,latestDay=max(latestDay,?) WHERE id=1',
      day,
      day,
    );
  }
  observe(day: string) {
    const state = this.state();
    if (state?.openDay !== day) this.commit(() => this.move(day, state));
  }
  setGoal(day: string, target: number | null) {
    if (target !== null && (!Number.isInteger(target) || target < 1 || target > 180))
      throw Error('Invalid daily goal.');
    this.commit(() => {
      this.move(day, this.state());
      this.db.runSync('UPDATE study_clock SET target=? WHERE id=1', target);
    });
  }
  credit(receipt: number, parts: Credit[], day: string) {
    this.commit(() => {
      const state = this.state();
      if (!state) throw Error('Study clock has not been opened.');
      if (receipt === state.receipt) return; // Retried after the commit acknowledgement was lost.
      if (receipt !== state.receipt + 1) throw Error('Stale study-time receipt.');
      this.move(day, state);
      for (const p of parts) {
        this.db.runSync(
          `INSERT INTO study_time(day,languageId,activity,ms) VALUES(?,?,?,?)
          ON CONFLICT(day,languageId,activity) DO UPDATE SET ms=ms+excluded.ms`,
          p.day,
          p.language,
          p.activity,
          p.ms,
        );
      }
      this.db.runSync('UPDATE study_clock SET receipt=? WHERE id=1', receipt);
    });
  }
  dailyTotals(day: string) {
    const totals = { fi: 0, sv: 0 };
    const rows = this.db.getAllSync<{ languageId: LearningLanguage; ms: number }>(
      'SELECT languageId,sum(ms) ms FROM study_time WHERE day=? GROUP BY languageId',
      day,
    );
    for (const row of rows) totals[row.languageId] = row.ms;
    return totals;
  }
  hasHistory(today: string) {
    return !!this.db.getAllSync('SELECT 1 FROM study_time WHERE day<=? AND ms>0 LIMIT 1', today)
      .length;
  }
  history(
    period: 'day' | 'week' | 'month' | 'all',
    anchor: string,
    today: string,
    scope: LearningLanguage | 'both' = 'both',
    clip?: { start: string; end: string },
  ) {
    const s = this.state();
    const first = this.db.getAllSync<{ day: string | null }>(
      'SELECT min(startDay) day FROM study_goal_history',
    )[0].day;
    const earliest =
      [s?.coverageStart, s?.openDay, first].filter((d): d is string => !!d).sort()[0] ?? today;
    const bounds = periodBounds(period, period === 'all' ? today : anchor, earliest);
    const start = clip && clip.start > bounds.start ? clip.start : bounds.start;
    const end = clip && clip.end < bounds.end ? clip.end : bounds.end;
    const ranges = this.db.getAllSync<Period>(
      'SELECT * FROM study_goal_history WHERE endDay>=? AND startDay<=? ORDER BY startDay',
      start,
      end,
    );
    const records = this.db.getAllSync<{
      day: string;
      languageId: LearningLanguage;
      activity: Activity;
      ms: number;
    }>('SELECT * FROM study_time WHERE day BETWEEN ? AND ?', start, end);
    const byDay = new Map<string, typeof records>();
    for (const r of records) {
      const group = byDay.get(r.day) ?? [];
      group.push(r);
      byDay.set(r.day, group);
    }
    const totals = { fi: 0, sv: 0 },
      activity = breakdown();
    const goals = { eligible: 0, fi: 0, sv: 0, both: 0, neither: 0 };
    const days = [];
    let range = 0;
    for (let day = start; day <= end; day = shiftDay(day, 1)) {
      while (ranges[range]?.endDay < day) range++;
      const frozen = ranges[range]?.startDay <= day ? ranges[range] : undefined;
      const current = !!s && (day === s.openDay || day > s.latestDay || day === today);
      const status: 'future' | 'untracked' | 'today' | 'completed' =
        day > today
          ? 'future'
          : !s || (!current && !frozen)
            ? 'untracked'
            : day === today
              ? 'today'
              : 'completed';
      const target =
        status === 'untracked' || status === 'future' ? null : current ? s.target : frozen!.target;
      const languages = { fi: breakdown(), sv: breakdown() },
        ms = { fi: 0, sv: 0 };
      for (const r of byDay.get(day) ?? []) {
        if (status === 'future') continue;
        languages[r.languageId][r.activity] = r.ms;
        ms[r.languageId] += r.ms;
        totals[r.languageId] += r.ms;
        if (scope === 'both' || scope === r.languageId) activity[r.activity] += r.ms;
      }
      const reached =
        target === null ? null : { fi: ms.fi >= target * 60000, sv: ms.sv >= target * 60000 };
      if (reached && status === 'completed') {
        goals.eligible++;
        if (reached.fi) goals.fi++;
        if (reached.sv) goals.sv++;
        if (reached.fi && reached.sv) goals.both++;
        if (!reached.fi && !reached.sv) goals.neither++;
      }
      days.push({ day, status, target, ms, languages, reached });
      if (day === end) break;
    }
    return {
      start,
      end,
      coverageStart: s ? earliest : null,
      days,
      totals,
      activity,
      milliseconds: activities.reduce((n, a) => n + activity[a], 0),
      goals,
    };
  }
}
