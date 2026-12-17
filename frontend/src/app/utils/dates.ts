/** Local-calendar helpers. All task dates are floating `YYYY-MM-DD` / `HH:mm` strings (no time zone). */

const pad = (n: number) => String(n).padStart(2, '0');

export function toDateString(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayString(now: Date = new Date()): string {
  return toDateString(now);
}

export function parseDateString(s: string): Date {
  const [y, m, d] = s.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
}

/** True for a real calendar date written as `YYYY-MM-DD`. */
export function isValidDateString(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return toDateString(parseDateString(s)) === s;
}

export function addDays(s: string, days: number): string {
  const d = parseDateString(s);
  d.setDate(d.getDate() + days);
  return toDateString(d);
}

/** An open task is overdue once its date has passed, or today's time has passed when it has a time. */
export function isOverdue(dueDate: string | null, dueTime: string | null, now: Date = new Date()): boolean {
  if (!dueDate) return false;
  const today = todayString(now);
  if (dueDate < today) return true;
  if (dueDate > today || !dueTime) return false;
  return dueTime < `${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

export function formatDue(dueDate: string | null, dueTime: string | null, now: Date = new Date()): string {
  if (!dueDate) return '';
  const today = todayString(now);
  let day: string;
  if (dueDate === today) day = 'Today';
  else if (dueDate === addDays(today, 1)) day = 'Tomorrow';
  else if (dueDate === addDays(today, -1)) day = 'Yesterday';
  else {
    const d = parseDateString(dueDate);
    day = d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
    });
  }
  return dueTime ? `${day}, ${dueTime}` : day;
}
