import { Injectable, computed, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { liveQuery } from 'dexie';
import { from, map, of, switchMap } from 'rxjs';
import { PomodoroLog, PomodoroMode } from '../models/task.models';
import { toDateString } from '../utils/dates';
import { AetherDbService } from './aether-db.service';
import { newId } from './task.service';

/** The history of completed intervals. Every focus metric is derived from this single source. */
@Injectable({ providedIn: 'root' })
export class PomodoroLogService {
  private readonly dbs = inject(AetherDbService);

  readonly logs = toSignal(
    toObservable(this.dbs.db).pipe(
      switchMap((db) => (db ? from(liveQuery(() => db.pomodoroLogs.toArray())) : of([] as PomodoroLog[]))),
      map((rows) => rows.filter((l) => !l.deletedAt)),
    ),
    { initialValue: [] as PomodoroLog[] },
  );

  readonly focusLogs = computed(() => this.logs().filter((l) => l.mode === 'Focus'));

  /** Completed Focus sessions today (local calendar day). */
  readonly todayCount = computed(() => {
    const today = toDateString(new Date());
    return this.focusLogs().filter((l) => toDateString(new Date(l.completedAt)) === today).length;
  });

  async add(entry: { taskId: string | null; durationMinutes: number; mode: PomodoroMode }): Promise<void> {
    const db = this.dbs.db();
    if (!db) return;
    const now = new Date().toISOString();
    await db.pomodoroLogs.add({ id: newId(), ...entry, completedAt: now, updatedAt: now, deletedAt: null });
  }
}
