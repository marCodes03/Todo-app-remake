export type StatusCode = 'TODO' | 'IN_PROGRESS' | 'DONE';
export type PriorityCode = 'HIGH' | 'MEDIUM' | 'LOW';

export const STATUSES: { code: StatusCode; label: string }[] = [
  { code: 'TODO', label: 'To Do' },
  { code: 'IN_PROGRESS', label: 'In Progress' },
  { code: 'DONE', label: 'Done' },
];

export const PRIORITIES: { code: PriorityCode; label: string }[] = [
  { code: 'HIGH', label: 'High' },
  { code: 'MEDIUM', label: 'Medium' },
  { code: 'LOW', label: 'Low' },
];

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

/**
 * Stored in the per-user Dexie database. `dueDate` (`YYYY-MM-DD`) and `dueTime` (`HH:mm`) are floating local
 * values with no time zone; a null `dueTime` means all-day. Timestamps are ISO strings. `deletedAt` is a
 * soft-delete tombstone (kept so undo works now and sync can propagate deletes later).
 */
export interface Task {
  id: string;
  title: string;
  description: string;
  statusCode: StatusCode;
  priorityCode: PriorityCode;
  position: number;
  estimatedPomodoros: number;
  completedPomodoros: number;
  dueDate: string | null;
  dueTime: string | null;
  archived: boolean;
  createdDate: string;
  completedDate: string | null;
  updatedAt: string;
  deletedAt: string | null;
  subtasks: Subtask[];
}

/** Fields the user edits in the task form. */
export interface TaskDraft {
  title: string;
  description: string;
  statusCode: StatusCode;
  priorityCode: PriorityCode;
  estimatedPomodoros: number;
  dueDate: string | null;
  dueTime: string | null;
  subtasks: Subtask[];
}

export type PomodoroMode = 'Focus' | 'ShortBreak' | 'LongBreak';

export interface PomodoroLog {
  id: string;
  taskId: string | null;
  durationMinutes: number;
  mode: PomodoroMode;
  completedAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export const TASK_LIMITS = {
  titleMax: 255,
  descriptionMax: 5000,
  subtaskTitleMax: 255,
  subtasksMax: 50,
  estimatedMin: 1,
  estimatedMax: 20,
} as const;
