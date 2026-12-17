import bcrypt from 'bcrypt';
import { pool } from '../db/pool.js';
import { HttpError } from '../utils/http-error.js';
import { issueTokenPair, revokeAllForUser } from './token.service.js';
import type { TokenPair } from './token.service.js';

const BCRYPT_ROUNDS = 12;

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: string;
}

export interface AuthResult {
  user: PublicUser;
  tokens: TokenPair;
}

// Compared against when the email is unknown so login timing doesn't reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('aether-dummy-password', BCRYPT_ROUNDS);

export async function signup(email: string, password: string, name: string): Promise<AuthResult> {
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  try {
    const { rows } = await pool.query<PublicUser>(
      `INSERT INTO users (email, password_hash, name) VALUES ($1, $2, $3)
       RETURNING id, email, name, role`,
      [email, passwordHash, name],
    );
    const user = rows[0]!;
    return { user, tokens: await issueTokenPair(user) };
  } catch (err) {
    if ((err as { code?: string }).code === '23505') {
      throw new HttpError(409, 'An account with this email already exists');
    }
    throw err;
  }
}

export async function login(email: string, password: string): Promise<AuthResult> {
  const { rows } = await pool.query<PublicUser & { password_hash: string }>(
    'SELECT id, email, name, role, password_hash FROM users WHERE email = $1',
    [email],
  );
  const row = rows[0];
  const ok = await bcrypt.compare(password, row?.password_hash ?? DUMMY_HASH);
  if (!row || !ok) throw new HttpError(401, 'Invalid email or password');

  const user: PublicUser = { id: row.id, email: row.email, name: row.name, role: row.role };
  return { user, tokens: await issueTokenPair(user) };
}

export async function getUserById(id: string): Promise<PublicUser> {
  const { rows } = await pool.query<PublicUser>(
    'SELECT id, email, name, role FROM users WHERE id = $1',
    [id],
  );
  const user = rows[0];
  if (!user) throw new HttpError(404, 'User not found');
  return user;
}

/** Changes the password, then revokes every existing session and returns a fresh token pair. */
export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<AuthResult> {
  const { rows } = await pool.query<PublicUser & { password_hash: string }>(
    'SELECT id, email, name, role, password_hash FROM users WHERE id = $1',
    [userId],
  );
  const row = rows[0];
  if (!row) throw new HttpError(404, 'User not found');
  if (!(await bcrypt.compare(currentPassword, row.password_hash))) {
    throw new HttpError(401, 'Current password is incorrect');
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await pool.query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [
    passwordHash,
    userId,
  ]);
  await revokeAllForUser(userId);

  const user: PublicUser = { id: row.id, email: row.email, name: row.name, role: row.role };
  return { user, tokens: await issueTokenPair(user) };
}
