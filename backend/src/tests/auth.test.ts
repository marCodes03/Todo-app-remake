import { createHash } from 'node:crypto';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import type { Response } from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { env } from '../config/env.js';
import { pool } from '../db/pool.js';
import { migrate } from '../db/migrate.js';

const app = createApp();
const suffix = Date.now();
const email = `test-${suffix}@aether.test`;
const password = 'correct-horse-battery';
const origin = env.frontendOrigin;

/** Returns the raw `Set-Cookie` line for the refresh cookie, or undefined. */
function refreshSetCookie(res: Response): string | undefined {
  const header = res.headers['set-cookie'] as unknown as string[] | undefined;
  return header?.find((c) => c.startsWith('aether_rt='));
}

/** The `aether_rt=<token>` pair, ready to send back as a Cookie header. */
function cookieOf(res: Response): string {
  const line = refreshSetCookie(res);
  if (!line) throw new Error('no refresh cookie was set');
  return line.split(';')[0]!;
}

const tokenOf = (cookie: string) => cookie.slice('aether_rt='.length);
const hash = (token: string) => createHash('sha256').update(token).digest('hex');

beforeAll(async () => {
  await migrate();
});

afterAll(async () => {
  await pool.query('DELETE FROM users WHERE email LIKE $1', ['%@aether.test']);
  await pool.end();
});

describe('auth API', () => {
  let accessToken = '';

  it('signs up (201): JSON envelope, access token in body, refresh token only in an httpOnly cookie', async () => {
    const res = await request(app)
      .post('/api/v1/auth/signup')
      .send({ email: email.toUpperCase(), password, name: 'Test User' });
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user).toMatchObject({ email, name: 'Test User', role: 'user' });
    expect(res.body.data.user.password_hash).toBeUndefined();
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.refreshToken).toBeUndefined();

    const line = refreshSetCookie(res)!;
    expect(line).toMatch(/HttpOnly/i);
    expect(line).toMatch(/SameSite=Strict/i);
    expect(line).toMatch(/Path=\/api\/v1\/auth/);
    expect(line).toMatch(/Max-Age=\d+/);
  });

  it('rejects a duplicate email (409)', async () => {
    const res = await request(app).post('/api/v1/auth/signup').send({ email, password, name: 'Dup' });
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ success: false, status: 409 });
  });

  it('rejects invalid signup input (400)', async () => {
    const res = await request(app)
      .post('/api/v1/auth/signup')
      .send({ email: 'not-an-email', password: 'short', name: '' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('enforces the 72-byte password limit by bytes, not characters', async () => {
    const make = (pw: string, i: number) =>
      request(app).post('/api/v1/auth/signup').send({ email: `len-${suffix}-${i}@aether.test`, password: pw, name: 'L' });

    expect((await make('a'.repeat(72), 1)).status).toBe(201);
    expect((await make('a'.repeat(73), 2)).status).toBe(400);
    // 37 two-byte characters = 74 bytes, although only 37 characters long.
    expect((await make('é'.repeat(37), 3)).status).toBe(400);
    expect((await make('é'.repeat(36), 4)).status).toBe(201);
  });

  it('logs in with valid credentials (200)', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ email, password });
    expect(res.status).toBe(200);
    accessToken = res.body.data.accessToken;
    expect(accessToken).toBeTruthy();
    expect(refreshSetCookie(res)).toBeTruthy();
  });

  it('rejects wrong password and unknown email with the same 401', async () => {
    const bad = await request(app).post('/api/v1/auth/login').send({ email, password: 'wrong-password' });
    const unknown = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@aether.test', password });
    expect(bad.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(bad.body.message).toBe(unknown.body.message);
  });

  it('GET /me requires a valid, unexpired bearer token', async () => {
    expect((await request(app).get('/api/v1/auth/me')).status).toBe(401);
    expect(
      (await request(app).get('/api/v1/auth/me').set('Authorization', 'Bearer garbage')).status,
    ).toBe(401);

    const me = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe(email);

    const { sub } = jwt.decode(accessToken) as { sub: string };
    const expired = jwt.sign({ sub, email, role: 'user' }, env.jwtAccessSecret, { expiresIn: -10 });
    const res = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${expired}`);
    expect(res.status).toBe(401);
  });

  it('refresh needs the cookie: no cookie, or a refresh token sent in the body, is rejected', async () => {
    expect((await request(app).post('/api/v1/auth/refresh')).status).toBe(401);
    const login = await request(app).post('/api/v1/auth/login').send({ email, password });
    const token = tokenOf(cookieOf(login));
    expect((await request(app).post('/api/v1/auth/refresh').send({ refreshToken: token })).status).toBe(401);
  });

  it('refresh rotates the cookie; replaying the old one after the grace window burns the whole family', async () => {
    const login = await request(app).post('/api/v1/auth/login').send({ email, password });
    const first = cookieOf(login);

    const rotated = await request(app).post('/api/v1/auth/refresh').set('Cookie', first);
    expect(rotated.status).toBe(200);
    const second = cookieOf(rotated);
    expect(second).not.toBe(first);
    expect(rotated.body.data.accessToken).toBeTruthy();

    // Within the grace window a replay is refused but does not revoke the new token.
    expect((await request(app).post('/api/v1/auth/refresh').set('Cookie', first)).status).toBe(401);
    const ok = await request(app).post('/api/v1/auth/refresh').set('Cookie', second);
    expect(ok.status).toBe(200);
    const third = cookieOf(ok);

    // Backdate the rotation so the replay looks like theft rather than a duplicate request.
    await pool.query("UPDATE refresh_tokens SET revoked_at = NOW() - INTERVAL '1 minute' WHERE token_hash = $1", [
      hash(tokenOf(second)),
    ]);
    const replay = await request(app).post('/api/v1/auth/refresh').set('Cookie', second);
    expect(replay.status).toBe(401);
    // The still-valid newest token was revoked too.
    expect((await request(app).post('/api/v1/auth/refresh').set('Cookie', third)).status).toBe(401);
  });

  it('two simultaneous refreshes with one cookie: exactly one wins', async () => {
    const login = await request(app).post('/api/v1/auth/login').send({ email, password });
    const cookie = cookieOf(login);
    const results = await Promise.all([
      request(app).post('/api/v1/auth/refresh').set('Cookie', cookie),
      request(app).post('/api/v1/auth/refresh').set('Cookie', cookie),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 401]);
    // The duplicate lost inside the grace window, so the winner's new cookie still works.
    const winner = results.find((r) => r.status === 200)!;
    expect((await request(app).post('/api/v1/auth/refresh').set('Cookie', cookieOf(winner))).status).toBe(200);
  });

  it('rejects refresh/logout from an untrusted Origin (CSRF) and accepts the app origin', async () => {
    const login = await request(app).post('/api/v1/auth/login').send({ email, password });
    const cookie = cookieOf(login);
    const evil = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookie)
      .set('Origin', 'https://evil.example');
    expect(evil.status).toBe(403);
    expect(
      (await request(app).post('/api/v1/auth/logout').set('Cookie', cookie).set('Origin', 'https://evil.example')).status,
    ).toBe(403);

    const good = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie).set('Origin', origin);
    expect(good.status).toBe(200);
  });

  it('a rejected refresh clears the cookie', async () => {
    const res = await request(app).post('/api/v1/auth/refresh').set('Cookie', 'aether_rt=garbage');
    expect(res.status).toBe(401);
    expect(refreshSetCookie(res)).toMatch(/aether_rt=;/);
  });

  it('logout revokes the refresh token and clears the cookie', async () => {
    const login = await request(app).post('/api/v1/auth/login').send({ email, password });
    const cookie = cookieOf(login);
    const out = await request(app).post('/api/v1/auth/logout').set('Cookie', cookie);
    expect(out.status).toBe(200);
    expect(refreshSetCookie(out)).toMatch(/aether_rt=;/);
    expect((await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie)).status).toBe(401);
    // Idempotent: no cookie at all is still a success.
    expect((await request(app).post('/api/v1/auth/logout')).status).toBe(200);
  });

  it('change-password checks the current password, swaps credentials, revokes sessions and re-issues the cookie', async () => {
    const login = await request(app).post('/api/v1/auth/login').send({ email, password });
    const oldCookie = cookieOf(login);
    const auth = { Authorization: `Bearer ${login.body.data.accessToken}` };
    const newPassword = 'a-brand-new-passphrase';

    const wrong = await request(app)
      .post('/api/v1/auth/change-password')
      .set(auth)
      .send({ currentPassword: 'not-it', newPassword });
    expect(wrong.status).toBe(401);

    const ok = await request(app)
      .post('/api/v1/auth/change-password')
      .set(auth)
      .send({ currentPassword: password, newPassword });
    expect(ok.status).toBe(200);
    expect(cookieOf(ok)).not.toBe(oldCookie);

    expect((await request(app).post('/api/v1/auth/refresh').set('Cookie', oldCookie)).status).toBe(401);
    expect((await request(app).post('/api/v1/auth/refresh').set('Cookie', cookieOf(ok))).status).toBe(200);
    expect((await request(app).post('/api/v1/auth/login').send({ email, password })).status).toBe(401);
    expect(
      (await request(app).post('/api/v1/auth/login').send({ email, password: newPassword })).status,
    ).toBe(200);
  });

  it('unknown routes return the error envelope (404)', async () => {
    const res = await request(app).get('/api/v1/nope');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ success: false, status: 404 });
  });

  it('health check verifies the database', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
  });
});

describe('transport hardening', () => {
  it('answers a CORS preflight for the app origin with credentials and never advertises another origin', async () => {
    const ok = await request(app)
      .options('/api/v1/auth/login')
      .set('Origin', origin)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type,authorization');
    expect(ok.status).toBe(204);
    expect(ok.headers['access-control-allow-origin']).toBe(origin);
    expect(ok.headers['access-control-allow-credentials']).toBe('true');

    const other = await request(app)
      .options('/api/v1/auth/login')
      .set('Origin', 'https://evil.example')
      .set('Access-Control-Request-Method', 'POST');
    // The server only ever advertises the configured origin, so a browser on any other origin is blocked.
    expect(other.headers['access-control-allow-origin']).toBe(origin);
    expect(other.headers['access-control-allow-origin']).not.toBe('https://evil.example');
  });

  it('sets security headers (helmet)', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('rate-limits repeated failed logins with the standard error envelope (429)', async () => {
    const limited = createApp({ authRateLimit: { limit: 3, windowMs: 60_000 } });
    const attempt = () =>
      request(limited).post('/api/v1/auth/login').send({ email: 'nobody@aether.test', password: 'whatever1' });

    for (let i = 0; i < 3; i++) expect((await attempt()).status).toBe(401);
    const blocked = await attempt();
    expect(blocked.status).toBe(429);
    expect(blocked.body).toMatchObject({ success: false, status: 429 });
  });

  it('purges long-expired refresh tokens but keeps recent ones', async () => {
    const { purgeExpiredRefreshTokens } = await import('../services/token.service.js');
    const signup = await request(app)
      .post('/api/v1/auth/signup')
      .send({ email: `purge-${suffix}@aether.test`, password, name: 'Purge' });
    const userId = signup.body.data.user.id as string;
    await pool.query(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES
        ($1, 'old-hash', NOW() - INTERVAL '30 days'), ($1, 'recent-hash', NOW() - INTERVAL '1 day')`,
      [userId],
    );
    expect(await purgeExpiredRefreshTokens()).toBeGreaterThanOrEqual(1);
    const left = await pool.query("SELECT token_hash FROM refresh_tokens WHERE user_id = $1 AND token_hash IN ('old-hash','recent-hash')", [userId]);
    expect(left.rows.map((r) => r.token_hash)).toEqual(['recent-hash']);
  });
});
