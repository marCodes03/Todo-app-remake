import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { StatusCode, TaskDraft } from '../models/task.models';
import { AetherDbService } from './aether-db.service';
import { TaskService, normalizeDraft } from './task.service';

function setup(userId: string = crypto.randomUUID()) {
  localStorage.clear();
  localStorage.setItem('aether-user', JSON.stringify({ id: userId, email: 'a@b.co', name: 'Ada', role: 'user' }));
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
  });
  const tasks = TestBed.inject(TaskService);
  const db = TestBed.inject(AetherDbService).db()!;
  return { tasks, db, userId };
}

const draft = (title: string, statusCode: StatusCode = 'TODO', extra: Partial<TaskDraft> = {}): TaskDraft => ({
  title,
  description: '',
  statusCode,
  priorityCode: 'MEDIUM',
  estimatedPomodoros: 2,
  dueDate: null,
  dueTime: null,
  subtasks: [],
  ...extra,
});

const titles = async (db: ReturnType<typeof setup>['db'], status: StatusCode) =>
  (await db.tasks.toArray())
    .filter((t) => !t.deletedAt && !t.archived && t.statusCode === status)
    .sort((a, b) => a.position - b.position)
    .map((t) => t.title);

describe('normalizeDraft', () => {
  it('trims, bounds and cleans user input', () => {
    const clean = normalizeDraft(
      draft('  Title  ', 'TODO', {
        estimatedPomodoros: 99,
        dueDate: null,
        dueTime: '10:00',
        subtasks: [
          { id: '1', title: '  keep  ', completed: false },
          { id: '2', title: '   ', completed: false },
        ],
      }),
    );
    expect(clean.title).toBe('Title');
    expect(clean.estimatedPomodoros).toBe(20);
    expect(clean.dueTime).toBeNull(); // a time without a date is dropped
    expect(clean.subtasks.map((s) => s.title)).toEqual(['keep']);
    expect(normalizeDraft(draft('x', 'TODO', { estimatedPomodoros: 0 })).estimatedPomodoros).toBe(1);
  });
});

describe('TaskService', () => {
  it('creates new cards at the top of their column with sequential positions', async () => {
    const { tasks, db } = setup();
    await tasks.create(draft('first'));
    await tasks.create(draft('second'));
    await tasks.create(draft('third'));
    expect(await titles(db, 'TODO')).toEqual(['third', 'second', 'first']);
    const positions = (await db.tasks.toArray()).map((t) => t.position).sort();
    expect(positions).toEqual([0, 1, 2]);
  });

  it('stamps completedDate for tasks created as Done', async () => {
    const { tasks, db } = setup();
    const t = await tasks.create(draft('already done', 'DONE'));
    expect((await db.tasks.get(t.id))!.completedDate).toBeTruthy();
  });

  it('reorders within a column', async () => {
    const { tasks, db } = setup();
    const a = await tasks.create(draft('a'));
    await tasks.create(draft('b'));
    await tasks.create(draft('c')); // column: c, b, a
    await tasks.move(a.id, 'TODO', 0);
    expect(await titles(db, 'TODO')).toEqual(['a', 'c', 'b']);
    await tasks.move(a.id, 'TODO', 99); // index is clamped
    expect(await titles(db, 'TODO')).toEqual(['c', 'b', 'a']);
  });

  it('moves across columns, renumbering both, and stamps/clears completedDate', async () => {
    const { tasks, db } = setup();
    const a = await tasks.create(draft('a'));
    await tasks.create(draft('b')); // TODO: b, a
    await tasks.create(draft('x', 'IN_PROGRESS'));

    await tasks.move(a.id, 'IN_PROGRESS', 1);
    expect(await titles(db, 'TODO')).toEqual(['b']);
    expect(await titles(db, 'IN_PROGRESS')).toEqual(['x', 'a']);

    await tasks.move(a.id, 'DONE', 0);
    const done = await db.tasks.get(a.id);
    expect(done!.statusCode).toBe('DONE');
    expect(done!.completedDate).toBeTruthy();
    const stamp = done!.completedDate;

    await tasks.move(a.id, 'DONE', 0); // same column: keeps the original stamp
    expect((await db.tasks.get(a.id))!.completedDate).toBe(stamp);

    await tasks.move(a.id, 'TODO', 0);
    expect((await db.tasks.get(a.id))!.completedDate).toBeNull();
    const positions = (await titles(db, 'TODO')).length + (await titles(db, 'IN_PROGRESS')).length;
    expect(positions).toBe(3);
  });

  it('update saves edits and routes a status change through move()', async () => {
    const { tasks, db } = setup();
    const t = await tasks.create(draft('old title'));
    await tasks.update(t.id, draft('  new title ', 'DONE', { priorityCode: 'HIGH', estimatedPomodoros: 5 }));
    const saved = (await db.tasks.get(t.id))!;
    expect(saved).toMatchObject({ title: 'new title', priorityCode: 'HIGH', estimatedPomodoros: 5, statusCode: 'DONE' });
    expect(saved.completedDate).toBeTruthy();
  });

  it('adds, toggles and removes subtasks, capping the list', async () => {
    const { tasks, db } = setup();
    const t = await tasks.create(draft('with subtasks'));
    await tasks.addSubtask(t.id, '  first  ');
    await tasks.addSubtask(t.id, '   '); // ignored
    let saved = (await db.tasks.get(t.id))!;
    expect(saved.subtasks.map((s) => s.title)).toEqual(['first']);

    await tasks.toggleSubtask(t.id, saved.subtasks[0]!.id);
    saved = (await db.tasks.get(t.id))!;
    expect(saved.subtasks[0]!.completed).toBe(true);

    await tasks.removeSubtask(t.id, saved.subtasks[0]!.id);
    expect((await db.tasks.get(t.id))!.subtasks).toEqual([]);

    for (let i = 0; i < 55; i++) await tasks.addSubtask(t.id, `s${i}`);
    expect((await db.tasks.get(t.id))!.subtasks).toHaveLength(50);
  });

  it('delete is soft, hides the task, and can be undone', async () => {
    const { tasks, db } = setup();
    const t = await tasks.create(draft('oops'));
    await tasks.delete(t.id);
    expect((await db.tasks.get(t.id))!.deletedAt).toBeTruthy();
    await vi.waitFor(() => expect(tasks.all().some((x) => x.id === t.id)).toBe(false));

    await tasks.restoreDeleted(t.id);
    await vi.waitFor(() => expect(tasks.all().some((x) => x.id === t.id)).toBe(true));
  });

  it('archives only Done tasks, and restoring returns them to the top of Done', async () => {
    const { tasks, db } = setup();
    const done1 = await tasks.create(draft('d1', 'DONE'));
    await tasks.create(draft('todo'));
    expect(await tasks.archiveCompleted()).toBe(1);
    expect((await db.tasks.get(done1.id))!.archived).toBe(true);
    expect(await tasks.archiveCompleted()).toBe(0);

    await tasks.create(draft('d2', 'DONE'));
    await tasks.restoreArchived(done1.id);
    expect(await titles(db, 'DONE')).toEqual(['d1', 'd2']);
    expect((await db.tasks.get(done1.id))!.archived).toBe(false);
  });

  it('auto-archives Done tasks completed more than 30 days ago, and only those', async () => {
    const { tasks, db } = setup();
    const old = await tasks.create(draft('old', 'DONE'));
    const recent = await tasks.create(draft('recent', 'DONE'));
    const day = 24 * 60 * 60 * 1000;
    await db.tasks.update(old.id, { completedDate: new Date(Date.now() - 31 * day).toISOString() });
    await db.tasks.update(recent.id, { completedDate: new Date(Date.now() - 29 * day).toISOString() });

    expect(await tasks.autoArchive()).toBe(1);
    expect((await db.tasks.get(old.id))!.archived).toBe(true);
    expect((await db.tasks.get(recent.id))!.archived).toBe(false);
  });

  it('purge removes an archived task for good', async () => {
    const { tasks, db } = setup();
    const t = await tasks.create(draft('gone', 'DONE'));
    await tasks.archiveCompleted();
    await tasks.purge(t.id);
    expect((await db.tasks.get(t.id))!.deletedAt).toBeTruthy();
    await vi.waitFor(() => expect(tasks.archived()).toHaveLength(0));
  });

  it('markStarted moves only a To Do task to In Progress; addPomodoro increments', async () => {
    const { tasks, db } = setup();
    const t = await tasks.create(draft('focus on me'));
    await tasks.markStarted(t.id);
    expect((await db.tasks.get(t.id))!.statusCode).toBe('IN_PROGRESS');

    await tasks.move(t.id, 'DONE', 0);
    await tasks.markStarted(t.id);
    expect((await db.tasks.get(t.id))!.statusCode).toBe('DONE');

    await tasks.addPomodoro(t.id);
    await tasks.addPomodoro(t.id);
    expect((await db.tasks.get(t.id))!.completedPomodoros).toBe(2);
  });

  it('keeps each account in its own database', async () => {
    const first = setup();
    await first.tasks.create(draft('alice only'));

    const second = setup(); // a different user id in the same browser
    expect(await second.db.tasks.count()).toBe(0);
    expect(second.db.name).not.toBe(first.db.name);
    expect(second.db.name).toBe(`AetherLocalDB_${second.userId}`);
  });

  it('loads sample data across columns, including one archived task', async () => {
    const { tasks, db } = setup();
    await tasks.loadSampleData('2026-10-24');
    const all = await db.tasks.toArray();
    expect(all.length).toBeGreaterThanOrEqual(5);
    expect(all.some((t) => t.archived)).toBe(true);
    expect(all.filter((t) => !t.archived).map((t) => t.statusCode)).toEqual(
      expect.arrayContaining(['TODO', 'IN_PROGRESS', 'DONE']),
    );
    expect(await titles(db, 'TODO')).toEqual(['Plan the week', 'Draft project proposal', 'Reply to pending emails']);
  });

  it('exposes live column signals', async () => {
    const { tasks } = setup();
    expect(tasks.isEmpty()).toBe(true);
    await tasks.create(draft('one'));
    await tasks.create(draft('two', 'IN_PROGRESS'));
    await vi.waitFor(() => {
      expect(tasks.todo().map((t) => t.title)).toEqual(['one']);
      expect(tasks.inProgress().map((t) => t.title)).toEqual(['two']);
    });
    expect(tasks.open()).toHaveLength(2);
    expect(tasks.isEmpty()).toBe(false);
  });
});
