import { localDay, type Activity, type Credit } from './calendar';
import type { LearningLanguage } from '../../domain/languages';

export const flushMs = 12000;
export const idleMs = 180000;
export function sampleClock() {
  const wall = Date.now(),
    date = new Date(wall),
    midnight = new Date(wall);
  midnight.setHours(24, 0, 0, 0);
  return {
    mono: Math.floor(performance.now()),
    wall,
    day: localDay(date),
    midnight: +midnight,
    offset: date.getTimezoneOffset(),
  };
}
type Sample = ReturnType<typeof sampleClock>;
type Focus = { language: LearningLanguage; activity: Activity; owner: symbol };
type Batch = { receipt: number; parts: Credit[] };

export class StudyTracker {
  private focus?: Focus;
  private foreground = false;
  private blocked = false;
  private previous?: Sample;
  private deadline = 0;
  private pending: Credit[] = [];
  private retry?: Batch;
  constructor(
    private sample: () => Sample,
    private receipt: () => number,
    private write: (receipt: number, parts: Credit[], day: string) => void,
    private offsetAt = (wall: number) => new Date(wall).getTimezoneOffset(),
  ) {}
  private add(day: string, ms: number) {
    if (ms <= 0 || !this.focus) return;
    const { language, activity } = this.focus;
    const row = this.pending.find(
      (r) => r.day === day && r.language === language && r.activity === activity,
    );
    if (row) row.ms += ms;
    else this.pending.push({ day, language, activity, ms });
  }
  private collect(now: Sample) {
    const prev = this.previous;
    if (!prev) return;
    this.previous = now;
    const elapsed = now.mono - prev.mono,
      wallDelta = now.wall - prev.wall;
    // A late delivery or a changed mapping from monotonic to civil time has no safe attribution.
    if (
      elapsed < 0 ||
      elapsed > 2 * flushMs ||
      wallDelta < 0 ||
      Math.abs(elapsed - wallDelta) > 1500 ||
      (prev.offset !== now.offset && this.offsetAt(prev.wall) !== prev.offset)
    )
      return;
    const ms = Math.max(0, Math.min(elapsed, this.deadline - prev.mono));
    if (prev.day === now.day) this.add(prev.day, ms);
    else if (prev.midnight >= prev.wall && prev.midnight <= now.wall) {
      const first = Math.min(ms, prev.midnight - prev.wall);
      this.add(prev.day, first);
      this.add(now.day, ms - first);
    }
  }
  private start(now: Sample) {
    if (this.focus && this.foreground && !this.blocked) {
      this.previous = now;
      this.deadline = now.mono + idleMs;
    }
  }
  private drain(day: string) {
    if (this.retry) {
      // Retry the original civil-day credits without reopening yesterday as the current day.
      this.write(this.retry.receipt, this.retry.parts, day);
      this.retry = undefined;
    }
    if (!this.pending.length) return;
    this.retry = { receipt: this.receipt() + 1, parts: this.pending };
    this.pending = [];
    this.write(this.retry.receipt, this.retry.parts, day);
    this.retry = undefined;
  }
  private flush(now: Sample) {
    this.collect(now);
    // On a failed write keep the exact batch and receipt for the next heartbeat or barrier.
    try {
      this.drain(now.day);
    } catch {
      /* transaction will be retried */
    }
  }
  enter(focus: Focus) {
    if (this.blocked || this.focus?.owner === focus.owner) return;
    const now = this.sample();
    this.flush(now);
    this.previous = undefined;
    this.focus = focus;
    this.start(now);
  }
  leave(owner: symbol) {
    if (this.focus?.owner !== owner) return;
    this.flush(this.sample());
    this.focus = undefined;
    this.previous = undefined;
  }
  interact(owner: symbol) {
    if (this.focus?.owner !== owner || !this.previous) return;
    const now = this.sample();
    this.collect(now);
    this.deadline = now.mono + idleMs;
  }
  setForeground(value: boolean) {
    if (this.foreground === value) return;
    const now = this.sample();
    this.flush(now);
    this.previous = undefined;
    this.foreground = value;
    this.start(now);
  }
  heartbeat() {
    if (!this.blocked && (this.previous || this.retry || this.pending.length))
      this.flush(this.sample());
  }
  suspend() {
    const now = this.sample();
    this.collect(now);
    this.previous = undefined;
    this.focus = undefined;
    this.drain(now.day); // A snapshot must fail if its pending duration cannot be committed.
    this.blocked = true;
  }
  resume() {
    this.blocked = false;
  }
}
