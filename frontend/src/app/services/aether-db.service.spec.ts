import Dexie from 'dexie';
import { AetherDb } from './aether-db.service';

describe('AetherDb schema upgrade', () => {
  it('opens a Phase 2 (v1) database as v2 without losing tasks or logs, and adds notes', async () => {
    const name = `AetherLocalDB_upgrade-${crypto.randomUUID()}`;

    // Exactly what a Phase 2 install left on disk.
    const v1 = new Dexie(name);
    v1.version(1).stores({
      tasks: 'id, statusCode, priorityCode, position, dueDate, archived, deletedAt, updatedAt',
      pomodoroLogs: 'id, taskId, completedAt, deletedAt',
    });
    await v1.table('tasks').add({ id: 't1', title: 'kept', statusCode: 'TODO' });
    await v1.table('pomodoroLogs').add({ id: 'l1', taskId: 't1', mode: 'Focus' });
    v1.close();

    const db = new AetherDb(name);
    await db.open();
    expect(await db.tasks.get('t1')).toMatchObject({ title: 'kept' });
    expect(await db.pomodoroLogs.get('l1')).toMatchObject({ mode: 'Focus' });

    expect(await db.notes.count()).toBe(0);
    await db.notes.add({
      id: 'n1',
      title: 'new',
      content: '',
      createdDate: 'x',
      updatedAt: 'x',
      deletedAt: null,
      extractedKeys: [],
    });
    expect(await db.notes.count()).toBe(1);
    db.close();
  });
});
