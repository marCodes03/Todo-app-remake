import { PRIORITIES, PomodoroLog, PriorityCode, Task } from '../models/task.models';
import { addDays, toDateString } from './dates';
import { weekDates } from './calendar-dates';

/**
 * Pure metric calculations for the dashboard. Everything is derived from local data:
 *  - focus metrics come only from the Pomodoro log (never from per-task counters, which can drift);
 *  - "today", the week and every streak day use the user's local calendar (weeks start on Monday).
 */

const localDay = (iso: string) => toDateString(new Date(iso));

const focusOnly = (logs: readonly PomodoroLog[]) => logs.filter((l) => l.mode === 'Focus' && !l.deletedAt);

export interface Totals {
  /** Completed Focus sessions, all time. */
  pomodoros: number;
  /** Logged Focus minutes, all time. */
  focusMinutes: number;
  /** `focusMinutes / 60` rounded to one decimal. */
  focusHours: number;
}

export function totals(logs: readonly PomodoroLog[]): Totals {
  const focus = focusOnly(logs);
  const focusMinutes = focus.reduce((sum, l) => sum + l.durationMinutes, 0);
  return { pomodoros: focus.length, focusMinutes, focusHours: Math.round((focusMinutes / 60) * 10) / 10 };
}

/**
 * Done tasks divided by non-archived tasks, as a whole percent. Null when there are no tasks, so the UI can
 * show an empty state instead of "0%" or "NaN". (Archiving a Done task removes it from both sides.)
 */
export function completionRate(tasks: readonly Task[]): number | null {
  const open = tasks.filter((t) => !t.archived && !t.deletedAt);
  if (!open.length) return null;
  const done = open.filter((t) => t.statusCode === 'DONE').length;
  return Math.round((done / open.length) * 100);
}

export interface DayBucket {
  /** `YYYY-MM-DD`, local. */
  date: string;
  pomodoros: number;
  minutes: number;
}

/** Focus sessions per local day for the Monday to Sunday week containing `today`. */
export function weeklyBuckets(logs: readonly PomodoroLog[], today: string): DayBucket[] {
  const days = weekDates(today);
  const buckets = new Map<string, DayBucket>(days.map((date) => [date, { date, pomodoros: 0, minutes: 0 }]));
  for (const l of focusOnly(logs)) {
    const bucket = buckets.get(localDay(l.completedAt));
    if (bucket) {
      bucket.pomodoros += 1;
      bucket.minutes += l.durationMinutes;
    }
  }
  return days.map((d) => buckets.get(d)!);
}

export interface PriorityShare {
  code: PriorityCode;
  label: string;
  count: number;
  /** Whole percent; the three shares always add up to exactly 100 when there are tasks. */
  percent: number;
}

/** Share of non-archived tasks by priority, using the largest-remainder method so the rounded shares sum to 100. */
export function priorityBreakdown(tasks: readonly Task[]): PriorityShare[] {
  const open = tasks.filter((t) => !t.archived && !t.deletedAt);
  const counts = PRIORITIES.map((p) => open.filter((t) => t.priorityCode === p.code).length);
  const total = open.length;

  const exact = counts.map((c) => (total ? (c / total) * 100 : 0));
  const floors = exact.map(Math.floor);
  let leftover = total ? 100 - floors.reduce((a, b) => a + b, 0) : 0;
  const order = exact
    .map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (const { index } of order) {
    if (leftover <= 0) break;
    floors[index]! += 1;
    leftover -= 1;
  }
  return PRIORITIES.map((p, i) => ({ code: p.code, label: p.label, count: counts[i]!, percent: floors[i]! }));
}

export interface Streak {
  /** Consecutive local days with at least one completed Focus session. */
  days: number;
  /** A session has been completed today. */
  activeToday: boolean;
  /** The streak is alive but today has no session yet, so it ends if the day passes without one. */
  atRisk: boolean;
}

/** The run of consecutive days ending today, or ending yesterday when today has no session yet. */
export function streak(logs: readonly PomodoroLog[], today: string): Streak {
  const active = new Set(focusOnly(logs).map((l) => localDay(l.completedAt)));
  const activeToday = active.has(today);
  let cursor = activeToday ? today : addDays(today, -1);
  let days = 0;
  while (active.has(cursor)) {
    days += 1;
    cursor = addDays(cursor, -1);
  }
  return { days, activeToday, atRisk: days > 0 && !activeToday };
}

export interface Trend {
  /** Sessions in the last 7 days (including today) minus the 7 days before that. */
  pomodoros: number;
  /** Focus minutes, same comparison. */
  minutes: number;
  /** False when neither window has any activity, so no trend should be shown. */
  hasData: boolean;
}

export function trend(logs: readonly PomodoroLog[], today: string): Trend {
  const recentStart = addDays(today, -6);
  const previousStart = addDays(today, -13);
  let recent = { pomodoros: 0, minutes: 0 };
  let previous = { pomodoros: 0, minutes: 0 };
  for (const l of focusOnly(logs)) {
    const day = localDay(l.completedAt);
    if (day >= recentStart && day <= today) {
      recent = { pomodoros: recent.pomodoros + 1, minutes: recent.minutes + l.durationMinutes };
    } else if (day >= previousStart && day < recentStart) {
      previous = { pomodoros: previous.pomodoros + 1, minutes: previous.minutes + l.durationMinutes };
    }
  }
  return {
    pomodoros: recent.pomodoros - previous.pomodoros,
    minutes: recent.minutes - previous.minutes,
    hasData: recent.pomodoros + previous.pomodoros > 0,
  };
}
