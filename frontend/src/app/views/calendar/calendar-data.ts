import { PriorityCode, Task } from '../../models/task.models';
import { matchesQuery } from '../../services/search.service';

const PRIORITY_RANK: Record<PriorityCode, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };

/** All-day items first (High priority first), then timed items by time, then by board position. */
export function compareForDay(a: Task, b: Task): number {
  if (!a.dueTime !== !b.dueTime) return a.dueTime ? 1 : -1;
  if (a.dueTime && b.dueTime && a.dueTime !== b.dueTime) return a.dueTime < b.dueTime ? -1 : 1;
  return PRIORITY_RANK[a.priorityCode] - PRIORITY_RANK[b.priorityCode] || a.position - b.position || a.title.localeCompare(b.title);
}

/**
 * Tasks that belong on the calendar (they have a due date and are not archived), matching the search text,
 * grouped by `YYYY-MM-DD` and ordered for display. Done tasks stay visible so the day reads as a record.
 */
export function groupByDate(tasks: readonly Task[], query = ''): Map<string, Task[]> {
  const map = new Map<string, Task[]>();
  for (const t of tasks) {
    if (!t.dueDate || t.archived || t.deletedAt) continue;
    if (!matchesQuery(query, t.title, t.description)) continue;
    const list = map.get(t.dueDate);
    if (list) list.push(t);
    else map.set(t.dueDate, [t]);
  }
  for (const list of map.values()) list.sort(compareForDay);
  return map;
}

export const PRIORITY_LETTER: Record<PriorityCode, string> = { HIGH: 'H', MEDIUM: 'M', LOW: 'L' };
export const PRIORITY_NAME: Record<PriorityCode, string> = { HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' };
