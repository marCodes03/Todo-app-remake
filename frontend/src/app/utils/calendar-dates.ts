import { addDays, parseDateString, toDateString, todayString } from './dates';

/** Calendar math on `YYYY-MM-DD` strings. Weeks start on Monday. */

/** 0 for Monday ... 6 for Sunday. */
export const weekdayIndex = (s: string) => (parseDateString(s).getDay() + 6) % 7;

/** The Monday of the week containing `s`. */
export const startOfWeek = (s: string) => addDays(s, -weekdayIndex(s));

export const weekDates = (s: string): string[] => {
  const monday = startOfWeek(s);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
};

export const startOfMonth = (s: string) => `${s.slice(0, 7)}-01`;

export const isSameMonth = (a: string, b: string) => a.slice(0, 7) === b.slice(0, 7);

/** Adds whole months, clamping the day (Jan 31 plus one month is Feb 28 or 29). */
export function addMonths(s: string, months: number): string {
  const d = parseDateString(s);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, lastDay));
  return toDateString(d);
}

/** 42 dates (6 weeks) covering the month of `s`, starting on a Monday, including days of adjacent months. */
export function monthGrid(s: string): string[] {
  const first = startOfWeek(startOfMonth(s));
  return Array.from({ length: 42 }, (_, i) => addDays(first, i));
}

/** The Monday strictly after `s` ("Next Monday"). */
export const nextMonday = (s: string) => addDays(startOfWeek(s), 7);

/** Calendar navigation is limited to ten years either side of today. */
export function calendarBounds(today: string = todayString()): { min: string; max: string } {
  return { min: addMonths(today, -120), max: addMonths(today, 120) };
}

export const clampDate = (s: string, min: string, max: string) => (s < min ? min : s > max ? max : s);

export function monthTitle(s: string): string {
  return parseDateString(s).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export function dayTitle(s: string): string {
  return parseDateString(s).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function weekTitle(s: string): string {
  const days = weekDates(s);
  const first = parseDateString(days[0]!);
  const last = parseDateString(days[6]!);
  const sameYear = first.getFullYear() === last.getFullYear();
  const start = first.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
  const end = last.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  return `${start} – ${end}`;
}

export const shortWeekday = (s: string) => parseDateString(s).toLocaleDateString(undefined, { weekday: 'short' });
export const longWeekday = (s: string) => parseDateString(s).toLocaleDateString(undefined, { weekday: 'long' });
export const dayOfMonth = (s: string) => parseDateString(s).getDate();

/**
 * Where a key press moves the focused day in a date grid (the ARIA grid pattern), or null if the key is not a
 * grid key. Arrow keys move by day or week, Home/End jump to the start/end of the week, PageUp/PageDown by month.
 */
export function moveFocusedDate(date: string, key: string): string | null {
  switch (key) {
    case 'ArrowLeft':
      return addDays(date, -1);
    case 'ArrowRight':
      return addDays(date, 1);
    case 'ArrowUp':
      return addDays(date, -7);
    case 'ArrowDown':
      return addDays(date, 7);
    case 'Home':
      return startOfWeek(date);
    case 'End':
      return addDays(startOfWeek(date), 6);
    case 'PageUp':
      return addMonths(date, -1);
    case 'PageDown':
      return addMonths(date, 1);
    default:
      return null;
  }
}
