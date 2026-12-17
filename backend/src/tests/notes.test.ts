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
}

async function signUp(label: string): Promise<Actor> {
  const res = await request(app)
    .post('/api/v1/auth/signup')
    .send({ email: `${label}-${suffix}@notes.test`, password, name: label });
  return { auth: { Authorization: `Bearer ${res.body.data.accessToken}` } };
}

let alice: Actor;
let bob: Actor;

beforeAll(async () => {
  await migrate();
  alice = await signUp('alice');
  bob = await signUp('bob');
});

afterAll(async () => {
  await pool.query('DELETE FROM users WHERE email LIKE $1', ['%@notes.test']);
  await pool.end();
});

const create = (actor: Actor, body: Record<string, unknown>) => request(app).post('/api/v1/notes').set(actor.auth).send(body);

describe('notes API', () => {
  it('requires authentication, including before reading a large body', async () => {
    expect((await request(app).get('/api/v1/notes')).status).toBe(401);
    const big = await request(app).post('/api/v1/notes').send({ content: 'x'.repeat(500_000) });
    expect(big.status).toBe(401);
  });

  it('creates a note with defaults and returns the camelCase shape', async () => {
    const res = await create(alice, {});
    expect(res.status).toBe(201);
    expect(res.body.data.note).toMatchObject({ title: 'Untitled Note', content: '', extractedKeys: [] });
  });

  it('creates with content, a client id and extracted keys; rejects reusing the id', async () => {
    const id = randomUUID();
    const res = await create(alice, { id, title: '  Meeting  ', content: '- [ ] call bob', extractedKeys: ['call bob'] });
    expect(res.status).toBe(201);
    expect(res.body.data.note).toMatchObject({ id, title: 'Meeting', content: '- [ ] call bob', extractedKeys: ['call bob'] });
    expect((await create(alice, { id })).status).toBe(409);
    expect((await create(bob, { id })).status).toBe(409);
  });

  it('accepts an empty title (the client shows "Untitled")', async () => {
    const res = await create(alice, { title: '' });
    expect(res.status).toBe(201);
    expect(res.body.data.note.title).toBe('');
  });

  it('lists newest-updated first and updates only the given fields', async () => {
    const carol = await signUp('carol');
    const a = (await create(carol, { title: 'A', content: 'one' })).body.data.note.id as string;
    const b = (await create(carol, { title: 'B' })).body.data.note.id as string;

    let list = await request(app).get('/api/v1/notes').set(carol.auth);
    expect(list.body.data.notes.map((n: { id: string }) => n.id)).toEqual([b, a]);

    const upd = await request(app).put(`/api/v1/notes/${a}`).set(carol.auth).send({ content: 'two' });
    expect(upd.body.data.note).toMatchObject({ title: 'A', content: 'two' });
    list = await request(app).get('/api/v1/notes').set(carol.auth);
    expect(list.body.data.notes.map((n: { id: string }) => n.id)).toEqual([a, b]);
  });

  it('validates input (400): types, title length, content length, key limits, bad ids', async () => {
    const bad = [
      { title: 'x'.repeat(256) },
      { content: 'x'.repeat(200_001) },
      { content: 123 },
      { extractedKeys: 'nope' },
      { extractedKeys: ['k'.repeat(301)] },
      { id: 'not-a-uuid' },
    ];
    for (const body of bad) {
      const res = await create(alice, body);
      expect(res.status, JSON.stringify(body).slice(0, 80)).toBe(400);
      expect(res.body).toMatchObject({ success: false, status: 400 });
    }
    expect((await request(app).get('/api/v1/notes/nope').set(alice.auth)).status).toBe(400);
  });

  it('accepts notes larger than the 100 KB global limit, up to 200,000 characters', async () => {
    const body = 'x'.repeat(200_000);
    const res = await create(alice, { title: 'Big', content: body });
    expect(res.status).toBe(201);
    const read = await request(app).get(`/api/v1/notes/${res.body.data.note.id}`).set(alice.auth);
    expect(read.body.data.note.content).toHaveLength(200_000);
  });

  it('rejects bodies over the notes limit with 413 and malformed JSON with 400 (not 500)', async () => {
    const huge = await request(app)
      .post('/api/v1/notes')
      .set(alice.auth)
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ content: 'x'.repeat(1_200_000) }));
    expect(huge.status).toBe(413);
    expect(huge.body).toMatchObject({ success: false, status: 413 });

    const broken = await request(app)
      .post('/api/v1/notes')
      .set(alice.auth)
      .set('Content-Type', 'application/json')
      .send('{"title": ');
    expect(broken.status).toBe(400);
    expect(broken.body.success).toBe(false);

    // The rest of the API keeps the small global limit.
    const tooBigForTasks = await request(app)
      .post('/api/v1/tasks')
      .set(alice.auth)
      .send({ title: 'x', description: 'd'.repeat(150_000) });
    expect(tooBigForTasks.status).toBe(413);
  });

  it("never exposes or lets one user modify another user's notes", async () => {
    const mine = (await create(alice, { title: 'Private', content: 'secret' })).body.data.note.id as string;
    const bobList = await request(app).get('/api/v1/notes').set(bob.auth);
    expect(bobList.body.data.notes.some((n: { id: string }) => n.id === mine)).toBe(false);
    expect((await request(app).get(`/api/v1/notes/${mine}`).set(bob.auth)).status).toBe(404);
    expect((await request(app).put(`/api/v1/notes/${mine}`).set(bob.auth).send({ title: 'hijack' })).status).toBe(404);
    expect((await request(app).delete(`/api/v1/notes/${mine}`).set(bob.auth)).status).toBe(404);
    const still = await request(app).get(`/api/v1/notes/${mine}`).set(alice.auth);
    expect(still.body.data.note).toMatchObject({ title: 'Private', content: 'secret' });
  });

  it('delete is a soft delete', async () => {
    const id = (await create(alice, { title: 'Bye' })).body.data.note.id as string;
    expect((await request(app).delete(`/api/v1/notes/${id}`).set(alice.auth)).status).toBe(200);
    expect((await request(app).get(`/api/v1/notes/${id}`).set(alice.auth)).status).toBe(404);
    expect((await request(app).put(`/api/v1/notes/${id}`).set(alice.auth).send({ title: 'x' })).status).toBe(404);
    expect((await request(app).delete(`/api/v1/notes/${id}`).set(alice.auth)).status).toBe(404);
    const list = await request(app).get('/api/v1/notes').set(alice.auth);
    expect(list.body.data.notes.some((n: { id: string }) => n.id === id)).toBe(false);
    const row = await pool.query('SELECT deleted_at FROM notes WHERE id = $1', [id]);
    expect(row.rows[0].deleted_at).not.toBeNull();
  });
});

describe('task date-range query (used by the calendar)', () => {
  it('rejects ranges longer than 366 days and accepts a full year', async () => {
    const dave = await signUp('dave');
    const tooLong = await request(app).get('/api/v1/tasks?from=2026-01-01&to=2027-01-03').set(dave.auth);
    expect(tooLong.status).toBe(400);
    expect(tooLong.body.message).toMatch(/366 days/);
    expect((await request(app).get('/api/v1/tasks?from=2026-01-01&to=2027-01-01').set(dave.auth)).status).toBe(200);
  });
});
