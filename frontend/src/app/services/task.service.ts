import { Injectable, computed, effect, inject, untracked } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { liveQuery } from 'dexie';
import { from, map, of, switchMap } from 'rxjs';
import { StatusCode, Subtask, TASK_LIMITS, Task, TaskDraft } from '../models/task.models';
import { addDays, todayString } from '../utils/dates';
import { AetherDbService } from './aether-db.service';

export const AUTO_ARCHIVE_DAYS = 30;

export const newId = () => crypto.randomUUID();
const nowIso = () => new Date().toISOString();

const byPosition = (a: Task, b: Task) => a.position - b.position || a.createdDate.localeCompare(b.createdDate);
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Trims and bounds user input so the stored record always satisfies the server's limits too. */
export function normalizeDraft(draft: TaskDraft): TaskDraft {
  return {
    ...draft,
    title: draft.title.trim().slice(0, TASK_LIMITS.titleMax),
    description: draft.description.slice(0, TASK_LIMITS.descriptionMax),
    estimatedPomodoros: clamp(Math.round(draft.estimatedPomodoros) || 1, TASK_LIMITS.estimatedMin, TASK_LIMITS.estimatedMax),
    dueDate: draft.dueDate || null,
    dueTime: draft.dueDate && draft.dueTime ? draft.dueTime : null,
    subtasks: draft.subtasks
      .map((s) => ({ ...s, title: s.title.trim().slice(0, TASK_LIMITS.subtaskTitleMax) }))
      .filter((s) => s.title)
      .slice(0, TASK_LIMITS.subtasksMax),
  };
}

@Injectable({ providedIn: 'root' })
export class TaskService {
  private readonly dbs = inject(AetherDbService);

  /** Every non-deleted task for the signed-in user, kept current by a Dexie live query. */
  readonly all = toSignal(
    toObservable(this.dbs.db).pipe(
      switchMap((db) => (db ? from(liveQuery(() => db.tasks.toArray())) : of([] as Task[]))),
      map((rows) => rows.filter((t) => !t.deletedAt)),
    ),
    { initialValue: [] as Task[] },
  );

  readonly active = computed(() => this.all().filter((t) => !t.archived));
  readonly archived = computed(() =>
    this.all()
      .filter((t) => t.archived)
      .sort((a, b) => (b.completedDate ?? '').localeCompare(a.completedDate ?? '')),
  );
  readonly todo = computed(() => this.column('TODO'));
  readonly inProgress = computed(() => this.column('IN_PROGRESS'));
  readonly done = computed(() => this.column('DONE'));
  /** Tasks the timer can be bound to. */
  readonly open = computed(() => this.active().filter((t) => t.statusCode !== 'DONE'));
  readonly isEmpty = computed(() => this.all().length === 0);

  constructor() {
    // Sweep stale Done tasks into the archive whenever a user's database opens.
    effect(() => {
      if (this.dbs.db()) untracked(() => void this.autoArchive());
    });
  }

  private column(status: StatusCode): Task[] {
    return this.active()
      .filter((t) => t.statusCode === status)
      .sort(byPosition);
  }

  byId(id: string | null): Task | undefined {
    return id ? this.all().find((t) => t.id === id) : undefined;
  }

  private db() {
    const db = this.dbs.db();
    if (!db) throw new Error('Not signed in');
    return db;
  }

  // ---------------------------------------------------------------- create / update

  async create(draft: TaskDraft): Promise<Task> {
    const clean = normalizeDraft(draft);
    const now = nowIso();
    const task: Task = {
      id: newId(),
      title: clean.title,
      description: clean.description,
      statusCode: clean.statusCode,
      priorityCode: clean.priorityCode,
      position: 0,
      estimatedPomodoros: clean.estimatedPomodoros,
      completedPomodoros: 0,
      dueDate: clean.dueDate,
      dueTime: clean.dueTime,
      archived: false,
      createdDate: now,
      completedDate: clean.statusCode === 'DONE' ? now : null,
      updatedAt: now,
      deletedAt: null,
      subtasks: clean.subtasks,
    };
    const db = this.db();
    await db.transaction('rw', db.tasks, async () => {
      // New cards go to the top of their column.
      const column = (await db.tasks.toArray())
        .filter((t) => !t.deletedAt && !t.archived && t.statusCode === task.statusCode)
        .sort(byPosition);
      const ordered = [task, ...column];
      await db.tasks.bulkPut(ordered.map((t, i) => (t.id === task.id || t.position !== i ? { ...t, position: i } : t)));
    });
    return task;
  }

  /** Applies edits from the task form; a status change goes through `move` so ordering and `completedDate` stay right. */
  async update(id: string, draft: TaskDraft): Promise<void> {
    const clean = normalizeDraft(draft);
    const db = this.db();
    const existing = await db.tasks.get(id);
    if (!existing || existing.deletedAt) return;
    await db.tasks.put({
      ...existing,
      title: clean.title,
      description: clean.description,
      priorityCode: clean.priorityCode,
      estimatedPomodoros: clean.estimatedPomodoros,
      dueDate: clean.dueDate,
      dueTime: clean.dueTime,
      subtasks: clean.subtasks,
      updatedAt: nowIso(),
    });
    if (clean.statusCode !== existing.statusCode) await this.move(id, clean.statusCode, 0);
  }

  /**
   * Moves a task to `index` within `status`'s column (also used for same-column reordering), renumbering
   * positions in the affected columns. Entering Done stamps `completedDate`; leaving Done clears it.
   */
  async move(id: string, status: StatusCode, index: number): Promise<void> {
    const db = this.db();
    await db.transaction('rw', db.tasks, async () => {
      const live = (await db.tasks.toArray()).filter((t) => !t.deletedAt && !t.archived);
      const moved = live.find((t) => t.id === id);
      if (!moved) return;
      const now = nowIso();

      const source = live.filter((t) => t.statusCode === moved.statusCode && t.id !== id).sort(byPosition);
      const sameColumn = status === moved.statusCode;
      const target = sameColumn ? source : live.filter((t) => t.statusCode === status && t.id !== id).sort(byPosition);

      const updated: Task = {
        ...moved,
        statusCode: status,
        completedDate: status === 'DONE' ? (sameColumn ? moved.completedDate : now) : null,
        updatedAt: now,
      };
      target.splice(clamp(index, 0, target.length), 0, updated);

      const changed: Task[] = [];
      target.forEach((t, i) => {
        if (t.id === id) changed.push({ ...t, position: i });
        else if (t.position !== i) changed.push({ ...t, position: i, updatedAt: now });
      });
      if (!sameColumn) {
        source.forEach((t, i) => {
          if (t.position !== i) changed.push({ ...t, position: i, updatedAt: now });
        });
      }
      await db.tasks.bulkPut(changed);
    });
  }

  // ---------------------------------------------------------------- subtasks

  async toggleSubtask(taskId: string, subtaskId: string): Promise<void> {
    await this.mutate(taskId, (t) => ({
      ...t,
      subtasks: t.subtasks.map((s) => (s.id === subtaskId ? { ...s, completed: !s.completed } : s)),
    }));
  }

  async addSubtask(taskId: string, title: string): Promise<void> {
    const clean = title.trim().slice(0, TASK_LIMITS.subtaskTitleMax);
    if (!clean) return;
    await this.mutate(taskId, (t) =>
      t.subtasks.length >= TASK_LIMITS.subtasksMax
        ? t
        : { ...t, subtasks: [...t.subtasks, { id: newId(), title: clean, completed: false } satisfies Subtask] },
    );
  }

  /** Appends subtasks, up to the per-task limit. Returns how many were added. */
  async addSubtasks(taskId: string, titles: string[]): Promise<number> {
    const clean = titles.map((t) => t.trim().slice(0, TASK_LIMITS.subtaskTitleMax)).filter(Boolean);
    let added = 0;
    await this.mutate(taskId, (t) => {
      const room = Math.max(0, TASK_LIMITS.subtasksMax - t.subtasks.length);
      const take = clean.slice(0, room);
      added = take.length;
      return { ...t, subtasks: [...t.subtasks, ...take.map((title) => ({ id: newId(), title, completed: false }))] };
    });
    return added;
  }

  /** Replaces all subtasks (completion state is not carried over). Returns how many were set. */
  async replaceSubtasks(taskId: string, titles: string[]): Promise<number> {
    const clean = titles
      .map((t) => t.trim().slice(0, TASK_LIMITS.subtaskTitleMax))
      .filter(Boolean)
      .slice(0, TASK_LIMITS.subtasksMax);
    await this.mutate(taskId, (t) => ({ ...t, subtasks: clean.map((title) => ({ id: newId(), title, completed: false })) }));
    return clean.length;
  }

  async removeSubtask(taskId: string, subtaskId: string): Promise<void> {
    await this.mutate(taskId, (t) => ({ ...t, subtasks: t.subtasks.filter((s) => s.id !== subtaskId) }));
  }

  private async mutate(id: string, fn: (t: Task) => Task): Promise<void> {
    const db = this.db();
    await db.transaction('rw', db.tasks, async () => {
      const t = await db.tasks.get(id);
      if (!t || t.deletedAt) return;
      await db.tasks.put({ ...fn(t), updatedAt: nowIso() });
    });
  }

  // ---------------------------------------------------------------- pomodoros

  /** A bound Focus interval has started: a task that was still To Do is now In Progress. */
  async markStarted(id: string): Promise<void> {
    const t = this.byId(id) ?? (await this.db().tasks.get(id));
    if (t && !t.deletedAt && !t.archived && t.statusCode === 'TODO') await this.move(id, 'IN_PROGRESS', 0);
  }

  async addPomodoro(id: string): Promise<void> {
    await this.mutate(id, (t) => ({ ...t, completedPomodoros: t.completedPomodoros + 1 }));
  }

  // ---------------------------------------------------------------- delete / archive

  /** Soft delete: the record stays (hidden) so Undo works and sync can later propagate the delete. */
  async delete(id: string): Promise<void> {
    await this.mutate(id, (t) => ({ ...t, deletedAt: nowIso() }));
  }

  async restoreDeleted(id: string): Promise<void> {
    const db = this.db();
    const t = await db.tasks.get(id);
    if (t?.deletedAt) await db.tasks.put({ ...t, deletedAt: null, updatedAt: nowIso() });
  }

  /** Archives every Done task. Returns how many were archived. */
  async archiveCompleted(): Promise<number> {
    return this.archiveWhere(() => true);
  }

  /** Archives Done tasks completed more than {@link AUTO_ARCHIVE_DAYS} days ago. */
  async autoArchive(now: Date = new Date()): Promise<number> {
    if (!this.dbs.db()) return 0;
    const cutoff = now.getTime() - AUTO_ARCHIVE_DAYS * 24 * 60 * 60 * 1000;
    return this.archiveWhere((t) => !!t.completedDate && new Date(t.completedDate).getTime() < cutoff);
  }

  private async archiveWhere(test: (t: Task) => boolean): Promise<number> {
    const db = this.db();
    return db.transaction('rw', db.tasks, async () => {
      const now = nowIso();
      const hits = (await db.tasks.toArray()).filter(
        (t) => !t.deletedAt && !t.archived && t.statusCode === 'DONE' && test(t),
      );
      await db.tasks.bulkPut(hits.map((t) => ({ ...t, archived: true, updatedAt: now })));
      return hits.length;
    });
  }

  /** Restoring returns the task to the Done column (at the top). */
  async restoreArchived(id: string): Promise<void> {
    const db = this.db();
    const t = await db.tasks.get(id);
    if (!t || t.deletedAt || !t.archived) return;
    await db.tasks.put({ ...t, archived: false, statusCode: 'DONE', updatedAt: nowIso() });
    await this.move(id, 'DONE', 0);
  }

  /** Permanently removes an archived task (kept as a tombstone until sync exists). */
  async purge(id: string): Promise<void> {
    await this.delete(id);
  }

  // ---------------------------------------------------------------- sample data

  async loadSampleData(today: string = todayString()): Promise<void> {
    const mk = (
      title: string,
      description: string,
      statusCode: StatusCode,
      priorityCode: Task['priorityCode'],
      estimated: number,
      done: number,
      dueOffset: number | null,
      subtasks: [string, boolean][] = [],
      extra: Partial<Task> = {},
    ): TaskDraft & Partial<Task> => ({
      title,
      description,
      statusCode,
      priorityCode,
      estimatedPomodoros: estimated,
      completedPomodoros: done,
      dueDate: dueOffset === null ? null : addDays(today, dueOffset),
      dueTime: null,
      subtasks: subtasks.map(([t, completed]) => ({ id: newId(), title: t, completed })),
      ...extra,
    });

    const samples = [
      mk('Plan the week', 'List the three outcomes that matter most.', 'TODO', 'MEDIUM', 1, 0, 0, [['Review calendar', false], ['Pick top three', false]]),
      mk('Draft project proposal', 'Outline goals, scope and timeline.', 'TODO', 'HIGH', 4, 0, 2, [['Outline', false], ['Write summary', false], ['Get feedback', false]]),
      mk('Reply to pending emails', '', 'TODO', 'LOW', 1, 0, null),
      mk('Design review', 'Walk through the new dashboard layout.', 'IN_PROGRESS', 'HIGH', 3, 1, -1, [['Collect screenshots', true], ['Write notes', false]]),
      mk('Update documentation', 'Refresh the setup guide.', 'DONE', 'MEDIUM', 2, 2, -2),
    ];
    for (const s of samples.reverse()) {
      const created = await this.create(s);
      if (s.completedPomodoros) await this.mutate(created.id, (t) => ({ ...t, completedPomodoros: s.completedPomodoros as number }));
    }

    // An old, already-archived task so the Archived Tasks dialog has something to show.
    const old = await this.create(mk('Set up repository', 'Initial project scaffolding.', 'DONE', 'MEDIUM', 2, 2, null));
    const completed = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString();
    await this.mutate(old.id, (t) => ({ ...t, archived: true, completedDate: completed }));
  }
}
