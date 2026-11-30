import { testDatabase } from './learning-db';
import { migrateLearning } from '../src/learning/database';
import { LearningStore } from '../src/learning/store';
import {
  elapsedLabel,
  goalProgress,
  localDay,
  parseGoal,
  periodBounds,
  shiftDay,
  type Activity,
  type Credit,
} from '../src/learning/time/calendar';
import { StudyTracker, flushMs, idleMs } from '../src/learning/time/tracker';
import { inspectDatabase, schemaObjects } from '../src/backup/validation';

const monday = '2026-11-23',
  sunday = '2026-11-29';
function fixture() {
  const db = testDatabase();
  migrateLearning(db);
  const store = new LearningStore(db, () => true);
  store.time.observe(monday);
  return { db, time: store.time };
}
function clock(start = new Date(monday + 'T09:00:00').getTime()) {
  let wall = start,
    mono = 0,
    receipt = 0,
    fail: 'before' | 'after' | null = null;
  const credits: Credit[] = [];
  const tracker = new StudyTracker(
    () => {
      const date = new Date(wall),
        next = new Date(wall);
      next.setHours(24, 0, 0, 0);
      return { mono, wall, day: localDay(date), midnight: +next, offset: date.getTimezoneOffset() };
    },
    () => receipt,
    (id, parts) => {
      if (fail === 'before') {
        fail = null;
        throw Error('full');
      }
      if (id === receipt) return;
      expect(id).toBe(receipt + 1);
      receipt = id;
      credits.push(...parts);
      if (fail === 'after') {
        fail = null;
        throw Error('acknowledgement lost');
      }
    },
  );
  const step = (ms: number, delta = ms) => {
    mono += ms;
    wall += delta;
  };
  return {
    tracker,
    step,
    credits,
    fail: (at: typeof fail) => {
      fail = at;
    },
    sum: () => credits.reduce((n, r) => n + r.ms, 0),
  };
}
const fi = { language: 'fi', activity: 'course', owner: Symbol('lesson') } as const;
const sv = { language: 'sv', activity: 'cards', owner: Symbol('new words') } as const;

it('requires focused foreground content, switches ownership once and ignores retired cleanup or interaction', () => {
  const c = clock(),
    t = c.tracker;
  t.enter(fi);
  c.step(5000);
  t.heartbeat();
  expect(c.sum()).toBe(0);
  t.setForeground(true);
  c.step(6000);
  t.enter(fi);
  t.setForeground(true);
  t.enter(sv);
  t.leave(fi.owner);
  t.interact(fi.owner);
  c.step(4000);
  t.leave(sv.owner);
  t.leave(sv.owner);
  c.step(10000);
  t.heartbeat();
  expect(c.credits.map((r) => [r.language, r.activity, r.ms])).toEqual([
    ['fi', 'course', 6000],
    ['sv', 'cards', 4000],
  ]);
});
it('expires at 180 seconds despite heartbeats and resumes only on a real interaction', () => {
  const c = clock(),
    t = c.tracker;
  t.setForeground(true);
  t.enter(fi);
  for (let i = 0; i < 20; i++) {
    c.step(flushMs);
    t.heartbeat();
  }
  expect(c.sum()).toBe(idleMs);
  t.interact(fi.owner);
  c.step(530);
  t.leave(fi.owner);
  expect(c.sum()).toBe(idleMs + 530);
});
it('drops suspended callbacks, screen-lock and background gaps, and ignores stale callbacks across a barrier', () => {
  const c = clock(),
    t = c.tracker;
  t.enter(fi);
  t.setForeground(true);
  c.step(8000);
  t.setForeground(false);
  c.step(900000);
  t.setForeground(true);
  c.step(60000);
  t.heartbeat();
  expect(c.sum()).toBe(8000);
  c.step(2000);
  t.suspend();
  c.step(15000);
  t.interact(fi.owner);
  t.enter(sv);
  t.heartbeat();
  t.resume();
  t.interact(fi.owner);
  t.heartbeat();
  expect(c.sum()).toBe(10000);
  t.enter(sv);
  c.step(200);
  t.heartbeat();
  expect(c.sum()).toBe(10200);
  const restarted = clock();
  restarted.step(3600000);
  restarted.tracker.setForeground(true);
  restarted.tracker.heartbeat();
  expect(restarted.sum()).toBe(0);
});
it.each(['before', 'after'] as const)(
  'retries failed writes %s commit without double credit',
  (point) => {
    const c = clock(),
      t = c.tracker;
    t.enter(fi);
    t.setForeground(true);
    c.step(750);
    c.fail(point);
    t.heartbeat();
    c.step(600);
    t.enter(sv);
    c.step(500);
    t.leave(sv.owner);
    expect(c.sum()).toBe(1850);
  },
);
it('aborts a protected snapshot on write failure and can drain the retained tail on retry', () => {
  const c = clock();
  c.tracker.enter(fi);
  c.tracker.setForeground(true);
  c.step(480);
  c.fail('before');
  expect(() => c.tracker.suspend()).toThrow();
  c.step(5000);
  c.tracker.suspend();
  expect(c.sum()).toBe(480);
});
it('splits midnight and declines unlocatable forward/backward wall jumps', () => {
  const c = clock(+new Date(monday + 'T23:59:57')),
    t = c.tracker;
  t.enter(fi);
  t.setForeground(true);
  c.step(8000);
  t.heartbeat();
  expect(c.credits.map((r) => [r.day, r.ms])).toEqual([
    [monday, 3000],
    ['2026-11-24', 5000],
  ]);
  c.step(3000, 3603000);
  t.heartbeat();
  c.step(3000, -7200000);
  t.heartbeat();
  expect(c.sum()).toBe(8000);
});
it('drops a crossing when travel changes the sampled timezone, preserving earlier civil dates', () => {
  let i = 0,
    receipt = 0;
  const parts: Credit[] = [];
  const samples = [
    { day: monday, offset: 0 },
    { day: monday, offset: 0 },
    { day: monday, offset: 0 },
    { day: '2026-11-24', offset: -840 },
    { day: '2026-11-24', offset: -840 },
  ];
  const t = new StudyTracker(
    () => {
      const j = i++;
      return { ...samples[j], mono: j * 3000, wall: j * 3000, midnight: 86400000 };
    },
    () => receipt,
    (id, r) => {
      receipt = id;
      parts.push(...r);
    },
  );
  t.setForeground(true);
  t.enter(fi);
  t.heartbeat();
  t.heartbeat();
  t.leave(fi.owner);
  expect(parts.map((r) => [r.day, r.ms])).toEqual([
    [monday, 3000],
    ['2026-11-24', 3000],
  ]);
});
it('uses local calendar midnights for both short and long DST days', () => {
  // Explicit offsets keep these real Helsinki transitions deterministic in every CI timezone.
  for (const [start, end, hours] of [
    ['2026-03-29T00:00:00+02:00', '2026-03-30T00:00:00+03:00', 23],
    ['2026-10-25T00:00:00+03:00', '2026-10-26T00:00:00+02:00', 25],
  ] as const) {
    const midnight = Date.parse(end),
      day = start.slice(0, 10),
      next = end.slice(0, 10);
    expect(midnight - Date.parse(start)).toBe(hours * 3600000);
    let wall = midnight - 2000;
    const parts: Credit[] = [];
    const t = new StudyTracker(
      () => ({
        mono: wall,
        wall,
        midnight: wall < midnight ? midnight : midnight + 86400000,
        day: wall < midnight ? day : next,
        offset: 0,
      }),
      () => 0,
      (_, r) => parts.push(...r),
    );
    t.setForeground(true);
    t.enter(fi);
    wall += 5000;
    t.heartbeat();
    expect(parts.map((r) => [r.day, r.ms])).toEqual([
      [day, 2000],
      [next, 3000],
    ]);
    expect(shiftDay(day, 1)).toBe(next);
  }
});
it('keeps exact thresholds, independent durations and whole-minute validation', () => {
  for (const value of ['', '0', '-2', '1.5', '3e1', 'abc', '181', ' 20'])
    expect(parseGoal(value)).toBeNull();
  for (const n of [1, 5, 10, 15, 20, 30, 45, 60, 180]) expect(parseGoal(String(n))).toBe(n);
  expect([0, 1, 59999, 1180000, 3600000, 4080000].map(elapsedLabel)).toEqual([
    '0 min',
    '<1 min',
    '<1 min',
    '19 min',
    '1 h',
    '1 h 8 min',
  ]);
  expect(goalProgress(1180000, 20)).toEqual({ reached: false, fraction: 118 / 120, remaining: 1 });
  expect(goalProgress(1200000, 20)).toEqual({ reached: true, fraction: 1, remaining: 0 });
  expect(goalProgress(2500000, 20).fraction).toBe(1);
});
it('uses the complete 05B week fixture with exact per-language, activity and attainment totals', () => {
  const { db, time } = fixture();
  const days = [
    [
      [12, 8, 0, 0],
      [0, 6, 0, 6],
    ],
    [
      [17, 5, 5, 0],
      [12, 3, 2, 4],
    ],
    [
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [9, 0, 0, 6],
      [9, 7, 2, 0],
    ],
    [
      [12, 7, 0, 6],
      [9, 0, 6, 5],
    ],
    [
      [6, 1, 5, 0],
      [0, 7, 0, 0],
    ],
    [
      [2, 6, 0, 0],
      [3, 1, 0, 0],
    ],
  ];
  let id = 0;
  days.forEach((amounts, i) => {
    const day = shiftDay(monday, i);
    time.setGoal(day, [20, 20, null, 15, 20, 20, 20][i]);
    const parts: Credit[] = [];
    amounts.forEach((values, l) =>
      values.forEach((n, a) => {
        if (n)
          parts.push({
            day,
            language: l ? 'sv' : 'fi',
            activity: (['course', 'cards', 'review', 'library'] as Activity[])[a],
            ms: n * 60000,
          });
      }),
    );
    if (parts.length) time.credit(++id, parts, day);
  });
  const h = time.history('week', sunday, sunday);
  expect(h.totals).toEqual({ fi: 107 * 60000, sv: 82 * 60000 });
  expect(h.milliseconds).toBe(189 * 60000);
  expect(h.activity).toEqual({
    course: 91 * 60000,
    cards: 51 * 60000,
    review: 20 * 60000,
    library: 27 * 60000,
  });
  expect(h.goals).toEqual({ eligible: 5, fi: 4, sv: 3, both: 3, neither: 1 });
  expect(h.days[2].reached).toBeNull();
  expect(h.days[6].status).toBe('today');
  expect(time.history('all', sunday, sunday, 'sv').milliseconds).toBe(82 * 60000);
  const month = time.history('month', sunday, sunday, 'fi');
  expect(month.days[0].status).toBe('untracked');
  expect(month.days[29].status).toBe('future');
  expect(month.milliseconds).toBe(107 * 60000);
  expect(periodBounds('month', '2024-02-03', monday).end).toBe('2024-02-29');
  expect(() => inspectDatabase(db, schemaObjects(db))).not.toThrow();
  db.closeSync();
});
it('carries goals across unopened dates, freezes the last setting and merges a revisited date once', () => {
  const { db, time } = fixture();
  expect(time.state().target).toBeNull();
  time.setGoal(monday, 20);
  time.credit(
    1,
    [
      { day: monday, language: 'fi', activity: 'cards', ms: 900000 },
      { day: monday, language: 'sv', activity: 'review', ms: 600000 },
    ],
    monday,
  );
  time.setGoal(monday, 15);
  expect(time.history('day', monday, monday).days[0].reached).toEqual({ fi: true, sv: false });
  time.observe('2026-11-28');
  time.setGoal('2026-11-28', 30);
  time.observe('2026-11-25');
  time.setGoal('2026-11-25', null);
  time.observe(sunday);
  const h = time.history('week', sunday, sunday);
  expect(h.days.map((d) => d.target)).toEqual([15, 15, null, 15, 15, 30, null]);
  expect(h.totals).toEqual({ fi: 900000, sv: 600000 });
  expect(h.goals.eligible).toBe(5);
  expect(h.goals.both).toBe(0);
  expect(() => inspectDatabase(db, schemaObjects(db))).not.toThrow();
  db.closeSync();
});
it.each([
  [-120, -180],
  [-180, -120],
])(
  'credits only monotonic time across a local daylight-saving offset transition',
  (before, after) => {
    let mono = 0,
      offset = before;
    const receipts: Credit[] = [];
    const t = new StudyTracker(
      () => ({ mono, wall: 100000 + mono, day: monday, midnight: 950000, offset }),
      () => 0,
      (_, rows) => receipts.push(...rows),
      () => before,
    );
    t.enter(fi);
    t.setForeground(true);
    mono += 6000;
    offset = after;
    t.heartbeat();
    expect(receipts).toEqual([{ day: monday, language: 'fi', activity: 'course', ms: 6000 }]);
  },
);
it('retries a failed Monday credit on Tuesday without changing Monday’s final saved goal', () => {
  const { time, db } = fixture();
  let mono = 0,
    day = monday,
    fail = true;
  time.setGoal(day, 15);
  const t = new StudyTracker(
    () => ({ mono, wall: mono, day, midnight: 20000, offset: 0 }),
    () => time.state().receipt,
    (receipt, rows, now) => {
      if (fail) {
        fail = false;
        throw Error('space');
      }
      time.credit(receipt, rows, now);
    },
  );
  t.setForeground(true);
  t.enter(fi);
  mono = 5000;
  t.leave(fi.owner);
  day = shiftDay(day, 1);
  time.setGoal(day, 45);
  t.heartbeat();
  expect(time.state().openDay).toBe(day);
  expect(time.dailyTotals(monday)).toEqual({ fi: 5000, sv: 0 });
  expect(time.history('day', monday, day).days[0].target).toBe(15);
  db.closeSync();
});
