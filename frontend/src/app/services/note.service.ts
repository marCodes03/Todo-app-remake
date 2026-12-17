import { Injectable, computed, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { liveQuery } from 'dexie';
import { from, map, of, switchMap } from 'rxjs';
import { NOTE_LIMITS, Note } from '../models/note.models';
import { todayString } from '../utils/dates';
import { extractUncheckedItems, normalizeKey } from '../utils/extract-tasks';
import type { ExtractedItem } from '../utils/extract-tasks';
import { AetherDbService } from './aether-db.service';
import { TaskService, newId } from './task.service';

export interface ExtractResult {
  /** Tasks created from lines not seen before. */
  created: number;
  /** Unchecked lines skipped because they were already turned into tasks. */
  skipped: number;
}

@Injectable({ providedIn: 'root' })
export class NoteService {
  private readonly dbs = inject(AetherDbService);
  private readonly tasks = inject(TaskService);

  /** Every non-deleted note, most recently edited first, kept current by a Dexie live query. */
  readonly all = toSignal(
    toObservable(this.dbs.db).pipe(
      switchMap((db) => (db ? from(liveQuery(() => db.notes.toArray())) : of([] as Note[]))),
      map((rows) => rows.filter((n) => !n.deletedAt).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))),
    ),
    { initialValue: [] as Note[] },
  );

  readonly count = computed(() => this.all().length);

  byId(id: string | null): Note | undefined {
    return id ? this.all().find((n) => n.id === id) : undefined;
  }

  private db() {
    const db = this.dbs.db();
    if (!db) throw new Error('Not signed in');
    return db;
  }

  async create(title = '', content = ''): Promise<Note> {
    const now = new Date().toISOString();
    const note: Note = {
      id: newId(),
      title: title.slice(0, NOTE_LIMITS.titleMax),
      content: content.slice(0, NOTE_LIMITS.contentMax),
      createdDate: now,
      updatedAt: now,
      deletedAt: null,
      extractedKeys: [],
    };
    await this.db().notes.add(note);
    return note;
  }

  /** Saves the editor's text. Bounded to the same limits the server enforces. */
  async update(id: string, patch: { title?: string; content?: string }): Promise<void> {
    const db = this.db();
    await db.transaction('rw', db.notes, async () => {
      const note = await db.notes.get(id);
      if (!note || note.deletedAt) return;
      await db.notes.put({
        ...note,
        title: patch.title === undefined ? note.title : patch.title.slice(0, NOTE_LIMITS.titleMax),
        content: patch.content === undefined ? note.content : patch.content.slice(0, NOTE_LIMITS.contentMax),
        updatedAt: new Date().toISOString(),
      });
    });
  }

  /** Soft delete: hidden from the list, restorable for Undo, kept as a tombstone for sync. */
  async delete(id: string): Promise<void> {
    const db = this.db();
    const note = await db.notes.get(id);
    if (note && !note.deletedAt) await db.notes.put({ ...note, deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
  }

  async restoreDeleted(id: string): Promise<void> {
    const db = this.db();
    const note = await db.notes.get(id);
    if (note?.deletedAt) await db.notes.put({ ...note, deletedAt: null, updatedAt: new Date().toISOString() });
  }

  /**
   * Turns each unchecked "- [ ]" line that has not been extracted before into a Medium-priority task due
   * today, and remembers the line so running it again does not create duplicates. Reads the text passed in
   * (the editor's current content) so unsaved edits are included.
   */
  async extractTasks(id: string, content: string, today: string = todayString()): Promise<ExtractResult> {
    const db = this.db();
    const note = await db.notes.get(id);
    if (!note || note.deletedAt) return { created: 0, skipped: 0 };

    return this.createFromItems(note, extractUncheckedItems(content), today);
  }

  /**
   * Same as {@link extractTasks} but for a plain list of action items (for example from a summary), with the
   * same de-duplication against what the note already turned into tasks.
   */
  async createTasksFromTexts(id: string, texts: string[], today: string = todayString()): Promise<ExtractResult> {
    const note = await this.db().notes.get(id);
    if (!note || note.deletedAt) return { created: 0, skipped: 0 };
    const seen = new Set<string>();
    const items: ExtractedItem[] = [];
    for (const raw of texts) {
      const text = raw.trim().slice(0, 255);
      const key = normalizeKey(text);
      if (key && !seen.has(key)) {
        seen.add(key);
        items.push({ text, key });
      }
    }
    return this.createFromItems(note, items, today);
  }

  private async createFromItems(note: Note, items: ExtractedItem[], today: string): Promise<ExtractResult> {
    const db = this.db();
    const known = new Set(note.extractedKeys);
    const fresh = items.filter((i) => !known.has(i.key));
    const label = note.title.trim() || 'Untitled note';

    // Oldest line first, so the first line in the note ends up on top of the column (new tasks go to the top).
    for (const item of [...fresh].reverse()) {
      await this.tasks.create({
        title: item.text,
        description: `From note: ${label}`,
        statusCode: 'TODO',
        priorityCode: 'MEDIUM',
        estimatedPomodoros: 2,
        dueDate: today,
        dueTime: null,
        subtasks: [],
      });
    }

    if (fresh.length) {
      const keys = [...note.extractedKeys, ...fresh.map((i) => i.key)].slice(-500);
      await db.notes.put({ ...note, extractedKeys: keys, updatedAt: new Date().toISOString() });
    }
    return { created: fresh.length, skipped: items.length - fresh.length };
  }

  async createWelcomeNote(): Promise<Note> {
    return this.create(
      'Welcome to your notes',
      [
        '# Welcome',
        '',
        'Write in **Markdown** and switch to *Preview* to see it rendered.',
        '',
        '## Turn notes into tasks',
        '',
        '- [ ] Try the **Extract tasks** button on this note',
        '- [ ] Open the Kanban board to find the new tasks',
        '',
        'Notes save automatically as you type.',
      ].join('\n'),
    );
  }
}
