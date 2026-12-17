import { PriorityCode, Task } from '../models/task.models';
import { formatDue, isOverdue, todayString } from './dates';

const PRIORITY_RANK: Record<PriorityCode, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };

export interface RankedTask {
  task: Task;
  overdue: boolean;
  /** One short sentence explaining why this task is where it is. */
  reason: string;
}

const remaining = (t: Task) => Math.max(0, t.estimatedPomodoros - t.completedPomodoros);

/**
 * "What should I work on next?" as a fixed, explainable rule (no model involved, so it works offline):
 *   1. overdue tasks first, then
 *   2. the earliest due date (undated tasks last), then
 *   3. higher priority, then
 *   4. fewest Pomodoros still to do, then
 *   5. board position.
 * Done, archived and deleted tasks never appear.
 */
export function rankTasks(tasks: readonly Task[], now: Date = new Date()): RankedTask[] {
  const open = tasks.filter((t) => !t.deletedAt && !t.archived && t.statusCode !== 'DONE');
  const withFlags = open.map((task) => ({ task, overdue: isOverdue(task.dueDate, task.dueTime, now) }));

  withFlags.sort((a, b) => {
    if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
    const dueA = a.task.dueDate ?? '9999-12-31';
    const dueB = b.task.dueDate ?? '9999-12-31';
    if (dueA !== dueB) return dueA < dueB ? -1 : 1;
    // Same day: a timed task is more specific than an all-day one, and earlier times come first.
    const timeA = a.task.dueTime ?? '99:99';
    const timeB = b.task.dueTime ?? '99:99';
    if (timeA !== timeB) return timeA < timeB ? -1 : 1;
    return (
      PRIORITY_RANK[a.task.priorityCode] - PRIORITY_RANK[b.task.priorityCode] ||
      remaining(a.task) - remaining(b.task) ||
      a.task.position - b.task.position ||
      a.task.title.localeCompare(b.task.title)
    );
  });

  return withFlags.map(({ task, overdue }) => ({ task, overdue, reason: explain(task, overdue, now) }));
}

function explain(task: Task, overdue: boolean, now: Date): string {
  const parts: string[] = [];
  if (overdue) parts.push(`Overdue (due ${formatDue(task.dueDate, task.dueTime, now).toLowerCase()})`);
  else if (task.dueDate) {
    const today = todayString(now);
    parts.push(task.dueDate === today ? `Due today${task.dueTime ? ` at ${task.dueTime}` : ''}` : `Due ${formatDue(task.dueDate, task.dueTime, now)}`);
  }
  if (task.priorityCode === 'HIGH') parts.push('high priority');
  const left = remaining(task);
  if (!task.dueDate && task.priorityCode !== 'HIGH') {
    parts.push(left <= 1 ? 'a quick win (about one Pomodoro left)' : 'next on your list');
  } else if (left === 1) {
    parts.push('one Pomodoro left');
  }
  const text = parts.join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1) + '.';
}
