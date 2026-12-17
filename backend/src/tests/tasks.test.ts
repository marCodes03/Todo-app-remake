import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { pool } from '../db/pool.js';
import { migrate } from '../db/migrate.js';

const app = createApp();
const suffix = Date.now();
const password = 'correct-horse-battery';

interface Actor {
  auth: { Authorization: string };
  id: string;
}

async function signUp(label: string): Promise<Actor> {
  const res = await request(app)
    .post('/api/v1/auth/signup')
    .send({ email: `${label}-${suffix}@tasks.test`, password, name: label });
  return { auth: { Authorization: `Bearer ${res.body.data.accessToken}` }, id: res.body.data.user.id };
}

let alice: Actor;
let bob: Actor;

beforeAll(async () => {
  await migrate();
  alice = await signUp('alice');
  bob = await signUp('bob');
});

afterAll(async () => {
  await pool.query('DELETE FROM users WHERE email LIKE $1', ['%@tasks.test']);
  await pool.end();
});

const create = (actor: Actor, body: Record<string, unknown>) =>
  request(app).post('/api/v1/tasks').set(actor.auth).send(body);

describe('tasks API', () => {
  it('requires authentication', async () => {
    expect((await request(app).get('/api/v1/tasks')).status).toBe(401);
    expect((await request(app).post('/api/v1/tasks').send({ title: 'x' })).status).toBe(401);
    expect((await request(app).post('/api/v1/pomodoros').send({})).status).toBe(401);
  });

  it('creates a task with defaults and returns the camelCase shape', async () => {
    const res = await create(alice, { title: '  Write the report  ' });
    expect(res.status).toBe(201);
    expect(res.body.data.task).toMatchObject({
      title: 'Write the report',
      description: '',
      statusCode: 'TODO',
      priorityCode: 'MEDIUM',
      estimatedPomodoros: 2,
      completedPomodoros: 0,
      position: 0,
      archived: false,
      dueDate: null,
      dueTime: null,
      completedDate: null,
      subtasks: [],
    });
    expect(res.body.data.task.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('accepts a client-generated id and rejects reusing it (409)', async () => {
    const id = randomUUID();
    expect((await create(alice, { id, title: 'Client id' })).status).toBe(201);
    expect((await create(alice, { id, title: 'Again' })).status).toBe(409);
    expect((await create(bob, { id, title: 'Steal the id' })).status).toBe(409);
  });

  it('round-trips floating dates and times without a time-zone shift', async () => {
    const res = await create(alice, { title: 'Dated', dueDate: '2026-03-01', dueTime: '00:30' });
    expect(res.body.data.task).toMatchObject({ dueDate: '2026-03-01', dueTime: '00:30' });
    const read = await request(app).get(`/api/v1/tasks/${res.body.data.task.id}`).set(alice.auth);
    expect(read.body.data.task).toMatchObject({ dueDate: '2026-03-01', dueTime: '00:30' });
  });

  it('validates input (400) with the standard envelope', async () => {
    const bad = [
      { title: '' },
      { title: 'x'.repeat(256) },
      { title: 'ok', estimatedPomodoros: 21 },
      { title: 'ok', estimatedPomodoros: 0 },
      { title: 'ok', statusCode: 'NOPE' },
      { title: 'ok', priorityCode: 'URGENT' },
      { title: 'ok', dueDate: '2026-02-31' },
      { title: 'ok', dueDate: '03/01/2026' },
      { title: 'ok', dueTime: '25:00' },
      { title: 'ok', description: 'd'.repeat(5001) },
      { title: 'ok', subtasks: [{ title: '' }] },
      { title: 'ok', id: 'not-a-uuid' },
    ];
    for (const body of bad) {
      const res = await create(alice, body);
      expect(res.status, JSON.stringify(body)).toBe(400);
      expect(res.body).toMatchObject({ success: false, status: 400 });
    }
    expect((await request(app).get('/api/v1/tasks/not-a-uuid').set(alice.auth)).status).toBe(400);
  });

  it('creates subtasks in order and returns them with ids', async () => {
    const res = await create(alice, {
      title: 'With subtasks',
      subtasks: [{ title: 'one' }, { title: 'two', completed: true }, { title: 'three' }],
    });
    const subs = res.body.data.task.subtasks;
    expect(subs.map((s: { title: string }) => s.title)).toEqual(['one', 'two', 'three']);
    expect(subs[1].completed).toBe(true);
    expect(subs[0].id).toBeTruthy();
  });

  it("never exposes or lets one user modify another user's tasks", async () => {
    const mine = (await create(alice, { title: 'Private to alice' })).body.data.task.id as string;

    const bobList = await request(app).get('/api/v1/tasks').set(bob.auth);
    expect(bobList.body.data.tasks.some((t: { id: string }) => t.id === mine)).toBe(false);

    expect((await request(app).get(`/api/v1/tasks/${mine}`).set(bob.auth)).status).toBe(404);
    expect((await request(app).put(`/api/v1/tasks/${mine}`).set(bob.auth).send({ title: 'hijack' })).status).toBe(404);
    expect((await request(app).delete(`/api/v1/tasks/${mine}`).set(bob.auth)).status).toBe(404);

    const still = await request(app).get(`/api/v1/tasks/${mine}`).set(alice.auth);
    expect(still.body.data.task.title).toBe('Private to alice');
  });

  it('DONE stamps completedDate and any other status clears it', async () => {
    const id = (await create(alice, { title: 'Finish me' })).body.data.task.id as string;
    const done = await request(app).put(`/api/v1/tasks/${id}`).set(alice.auth).send({ statusCode: 'DONE' });
    expect(done.body.data.task.statusCode).toBe('DONE');
    expect(done.body.data.task.completedDate).toBeTruthy();

    const back = await request(app).put(`/api/v1/tasks/${id}`).set(alice.auth).send({ statusCode: 'IN_PROGRESS' });
    expect(back.body.data.task.completedDate).toBeNull();
  });

  it('partial updates only change the given fields; null clears a date', async () => {
    const id = (await create(alice, { title: 'Partial', dueDate: '2026-05-05', priorityCode: 'HIGH' })).body.data.task
      .id as string;
    const res = await request(app)
      .put(`/api/v1/tasks/${id}`)
      .set(alice.auth)
      .send({ position: 7, dueDate: null, archived: true });
    expect(res.body.data.task).toMatchObject({
      title: 'Partial',
      priorityCode: 'HIGH',
      position: 7,
      dueDate: null,
      archived: true,
    });
  });

  it('replaces subtasks by id: keeps, updates, adds and soft-deletes the rest', async () => {
    const created = await create(alice, { title: 'Subs', subtasks: [{ title: 'a' }, { title: 'b' }, { title: 'c' }] });
    const id = created.body.data.task.id as string;
    const [a, b] = created.body.data.task.subtasks as { id: string }[];

    const res = await request(app)
      .put(`/api/v1/tasks/${id}`)
      .set(alice.auth)
      .send({ subtasks: [{ id: b!.id, title: 'b renamed', completed: true }, { title: 'new' }, { id: a!.id, title: 'a' }] });
    const subs = res.body.data.task.subtasks as { id: string; title: string; completed: boolean }[];
    expect(subs.map((s) => s.title)).toEqual(['b renamed', 'new', 'a']);
    expect(subs[0]).toMatchObject({ id: b!.id, completed: true });

    const gone = await pool.query('SELECT deleted_at FROM subtasks WHERE task_id = $1 AND title = $2', [id, 'c']);
    expect(gone.rows[0].deleted_at).not.toBeNull();
  });

  it("refuses a subtask id that belongs to a different task (409)", async () => {
    const t1 = await create(alice, { title: 'T1', subtasks: [{ title: 'x' }] });
    const foreign = t1.body.data.task.subtasks[0].id as string;
    const t2 = await create(alice, { title: 'T2' });
    const res = await request(app)
      .put(`/api/v1/tasks/${t2.body.data.task.id}`)
      .set(alice.auth)
      .send({ subtasks: [{ id: foreign, title: 'stolen' }] });
    expect(res.status).toBe(409);
    const intact = await request(app).get(`/api/v1/tasks/${t1.body.data.task.id}`).set(alice.auth);
    expect(intact.body.data.task.subtasks[0].title).toBe('x');
  });

  it('delete is a soft delete: hidden from reads, row kept, further writes 404', async () => {
    const id = (await create(alice, { title: 'Delete me' })).body.data.task.id as string;
    expect((await request(app).delete(`/api/v1/tasks/${id}`).set(alice.auth)).status).toBe(200);

    const list = await request(app).get('/api/v1/tasks').set(alice.auth);
    expect(list.body.data.tasks.some((t: { id: string }) => t.id === id)).toBe(false);
    expect((await request(app).get(`/api/v1/tasks/${id}`).set(alice.auth)).status).toBe(404);
    expect((await request(app).put(`/api/v1/tasks/${id}`).set(alice.auth).send({ title: 'x' })).status).toBe(404);
    expect((await request(app).delete(`/api/v1/tasks/${id}`).set(alice.auth)).status).toBe(404);

    const row = await pool.query('SELECT deleted_at FROM tasks WHERE id = $1', [id]);
    expect(row.rows[0].deleted_at).not.toBeNull();
  });

  it('filters by due-date range and orders by position', async () => {
    const carol = await signUp('carol');
    await create(carol, { title: 'late', dueDate: '2030-01-20', position: 2 });
    await create(carol, { title: 'early', dueDate: '2030-01-05', position: 1 });
    await create(carol, { title: 'outside', dueDate: '2031-06-01', position: 0 });
    await create(carol, { title: 'undated', position: 3 });

    const all = await request(app).get('/api/v1/tasks').set(carol.auth);
    expect(all.body.data.tasks.map((t: { title: string }) => t.title)).toEqual(['outside', 'early', 'late', 'undated']);

    const ranged = await request(app).get('/api/v1/tasks?from=2030-01-01&to=2030-01-31').set(carol.auth);
    expect(ranged.body.data.tasks.map((t: { title: string }) => t.title)).toEqual(['early', 'late']);

    expect((await request(app).get('/api/v1/tasks?from=nope').set(carol.auth)).status).toBe(400);
  });
});

describe('pomodoros API', () => {
  it('logs a focus session for an owned task and lists it by range', async () => {
    const taskId = (await create(alice, { title: 'Bound' })).body.data.task.id as string;
    const res = await request(app)
      .post('/api/v1/pomodoros')
      .set(alice.auth)
      .send({ taskId, durationMinutes: 25, mode: 'Focus', completedAt: '2026-10-20T09:00:00.000Z' });
    expect(res.status).toBe(201);
    expect(res.body.data.log).toMatchObject({ taskId, durationMinutes: 25, mode: 'Focus' });

    const inside = await request(app)
      .get('/api/v1/pomodoros?from=2026-10-20T00:00:00Z&to=2026-10-21T00:00:00Z')
      .set(alice.auth);
    expect(inside.body.data.logs).toHaveLength(1);
    const outside = await request(app)
      .get('/api/v1/pomodoros?from=2026-10-21T00:00:00Z')
      .set(alice.auth);
    expect(outside.body.data.logs).toHaveLength(0);
  });

  it("rejects another user's task (404) and invalid input (400)", async () => {
    const bobsTask = (await create(bob, { title: 'Bobs' })).body.data.task.id as string;
    const steal = await request(app)
      .post('/api/v1/pomodoros')
      .set(alice.auth)
      .send({ taskId: bobsTask, durationMinutes: 25, mode: 'Focus' });
    expect(steal.status).toBe(404);

    for (const body of [
      { durationMinutes: 0, mode: 'Focus' },
      { durationMinutes: 25, mode: 'Nap' },
      { durationMinutes: 500, mode: 'Focus' },
      { durationMinutes: 25 },
    ]) {
      expect((await request(app).post('/api/v1/pomodoros').set(alice.auth).send(body)).status).toBe(400);
    }
  });

  it('allows a standalone session (no task) and keeps the log if its task is deleted', async () => {
    const standalone = await request(app)
      .post('/api/v1/pomodoros')
      .set(alice.auth)
      .send({ taskId: null, durationMinutes: 5, mode: 'ShortBreak' });
    expect(standalone.status).toBe(201);
    expect(standalone.body.data.log.taskId).toBeNull();

    const taskId = (await create(alice, { title: 'Soon gone' })).body.data.task.id as string;
    const log = await request(app)
      .post('/api/v1/pomodoros')
      .set(alice.auth)
      .send({ taskId, durationMinutes: 25, mode: 'Focus' });
    await request(app).delete(`/api/v1/tasks/${taskId}`).set(alice.auth);
    const logs = await request(app).get('/api/v1/pomodoros').set(alice.auth);
    expect(logs.body.data.logs.some((l: { id: string }) => l.id === log.body.data.log.id)).toBe(true);
  });
});
