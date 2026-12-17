import { createHash, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import { pool } from '../db/pool.js';
import { HttpError } from '../utils/http-error.js';

export interface AccessPayload {
  sub: string;
  email: string;
  role: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export function signAccessToken(user: { id: string; email: string; role: string }): string {
  const payload: AccessPayload = { sub: user.id, email: user.email, role: user.role };
  return jwt.sign(payload, env.jwtAccessSecret, {
    expiresIn: env.jwtAccessExpiry as SignOptions['expiresIn'],
  });
}

export function verifyAccessToken(token: string): AccessPayload {
  try {
    return jwt.verify(token, env.jwtAccessSecret) as AccessPayload;
  } catch {
    throw new HttpError(401, 'Invalid or expired access token');
  }
}

async function issueRefreshToken(userId: string): Promise<string> {
  // jti makes every token unique even when issued within the same second.
  const token = jwt.sign({ sub: userId, jti: randomUUID() }, env.jwtRefreshSecret, {
    expiresIn: env.jwtRefreshExpiry as SignOptions['expiresIn'],
  });
  const { exp } = jwt.decode(token) as { exp: number };
  await pool.query(
    'INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, to_timestamp($3))',
    [userId, hashToken(token), exp],
  );
  return token;
}

export async function issueTokenPair(user: {
  id: string;
  email: string;
  role: string;
}): Promise<TokenPair> {
  return { accessToken: signAccessToken(user), refreshToken: await issueRefreshToken(user.id) };
}

export async function revokeAllForUser(userId: string): Promise<void> {
  await pool.query(
    'UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL',
    [userId],
  );
}

/** Revokes a single refresh token. Unknown or already-revoked tokens are ignored (idempotent logout). */
export async function revokeRefreshToken(token: string): Promise<void> {
  await pool.query(
    'UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1 AND revoked_at IS NULL',
    [hashToken(token)],
  );
}

/** Deletes refresh-token rows that expired more than a week ago. Safe to call repeatedly. */
export async function purgeExpiredRefreshTokens(): Promise<number> {
  const res = await pool.query(
    "DELETE FROM refresh_tokens WHERE expires_at < NOW() - INTERVAL '7 days'",
  );
  return res.rowCount ?? 0;
}

/**
 * Validates a refresh token and rotates it: the presented token is revoked and a fresh pair is issued.
 *
 * Rotation is a single atomic UPDATE, so two simultaneous requests with the same token cannot both
 * succeed. Presenting a token that was already rotated away is rejected; if that happens after the
 * short grace window it signals possible theft, so the user's whole token family is revoked.
 */
export async function rotateRefreshToken(
  token: string,
): Promise<{ user: { id: string; email: string; name: string; role: string }; tokens: TokenPair }> {
  let userId: string;
  try {
    userId = (jwt.verify(token, env.jwtRefreshSecret) as { sub: string }).sub;
  } catch {
    throw new HttpError(401, 'Invalid or expired refresh token');
  }

  const { rows } = await pool.query<{ id: string; revoked_at: Date | null; expires_at: Date }>(
    'SELECT id, revoked_at, expires_at FROM refresh_tokens WHERE token_hash = $1 AND user_id = $2',
    [hashToken(token), userId],
  );
  const row = rows[0];
  if (!row) throw new HttpError(401, 'Invalid or expired refresh token');

  if (row.revoked_at) {
    const ageMs = Date.now() - row.revoked_at.getTime();
    if (ageMs > env.refreshReuseGraceSeconds * 1000) await revokeAllForUser(userId);
    throw new HttpError(401, 'Refresh token has been revoked');
  }
  if (row.expires_at.getTime() < Date.now()) throw new HttpError(401, 'Invalid or expired refresh token');

  const userRes = await pool.query<{ id: string; email: string; name: string; role: string }>(
    'SELECT id, email, name, role FROM users WHERE id = $1',
    [userId],
  );
  const user = userRes.rows[0];
  if (!user) throw new HttpError(401, 'Invalid or expired refresh token');

  // Claim the token. If a concurrent request already did, this matches no row.
  const claimed = await pool.query(
    'UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = $1 AND revoked_at IS NULL',
    [row.id],
  );
  if (claimed.rowCount === 0) throw new HttpError(401, 'Refresh token has been revoked');

  return { user, tokens: await issueTokenPair(user) };
}
