import { Injectable, computed, effect, inject } from '@angular/core';
import Dexie, { Table } from 'dexie';
import { AiMessage } from '../models/ai.models';
import { Note } from '../models/note.models';
import { PomodoroLog, Task } from '../models/task.models';
import { AuthService } from './auth.service';

/** One IndexedDB database per signed-in user, so accounts sharing a browser never see each other's data. */
export class AetherDb extends Dexie {
  tasks!: Table<Task, string>;
  pomodoroLogs!: Table<PomodoroLog, string>;
  notes!: Table<Note, string>;
  aiMessages!: Table<AiMessage, string>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({
      tasks: 'id, statusCode, priorityCode, position, dueDate, archived, deletedAt, updatedAt',
      pomodoroLogs: 'id, taskId, completedAt, deletedAt',
    });
    // v2 (Phase 3) adds notes; Dexie keeps the tables from v1 as they are.
    this.version(2).stores({
      notes: 'id, updatedAt, deletedAt',
    });
    // v3 (Phase 5) adds the Copilot chat history.
    this.version(3).stores({
      aiMessages: 'id, timestamp',
    });
  }
}

export const dbNameFor = (userId: string) => `AetherLocalDB_${userId}`;

@Injectable({ providedIn: 'root' })
export class AetherDbService {
  private readonly auth = inject(AuthService);
  private readonly instances = new Map<string, AetherDb>();

  /** The current user's database, or null while signed out. */
  readonly db = computed<AetherDb | null>(() => {
    const user = this.auth.currentUser();
    if (!user) return null;
    let db = this.instances.get(user.id);
    if (!db) {
      db = new AetherDb(dbNameFor(user.id));
      this.instances.set(user.id, db);
    }
    return db;
  });

  constructor() {
    // Release connections on sign-out; the data stays on disk for the next sign-in.
    effect(() => {
      if (this.auth.currentUser()) return;
      for (const db of this.instances.values()) db.close();
      this.instances.clear();
    });
  }
}
