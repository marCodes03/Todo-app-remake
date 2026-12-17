import type { RequestHandler, Response } from 'express';
import { z } from 'zod';
import * as authService from '../services/auth.service.js';
import * as tokenService from '../services/token.service.js';
import { clearRefreshCookie, readRefreshCookie, setRefreshCookie } from '../utils/cookies.js';
import { HttpError } from '../utils/http-error.js';

const email = z.string().trim().toLowerCase().max(255).pipe(z.email('must be a valid email'));
// bcrypt only uses the first 72 bytes, so longer passwords are rejected rather than silently truncated.
const password = z
  .string()
  .min(8, 'must be at least 8 characters')
  .refine((p) => Buffer.byteLength(p) <= 72, 'must be at most 72 bytes');

export const signupSchema = z.object({
  email,
  password,
  name: z.string().trim().min(1, 'is required').max(100),
});
export const loginSchema = z.object({ email, password: z.string().min(1, 'is required') });
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'is required'),
  newPassword: password,
});

/**
 * The refresh token travels only in an httpOnly cookie, so scripts (and therefore XSS) can never read
 * it. The JSON body carries just the user and the short-lived access token, which the client keeps in memory.
 */
function respondWithSession(
  res: Response,
  status: number,
  result: authService.AuthResult,
): void {
  setRefreshCookie(res, result.tokens.refreshToken);
  res.status(status).json({
    success: true,
    data: { user: result.user, accessToken: result.tokens.accessToken },
  });
}

export const signup: RequestHandler = async (req, res) => {
  const { email, password, name } = req.body as z.infer<typeof signupSchema>;
  respondWithSession(res, 201, await authService.signup(email, password, name));
};

export const login: RequestHandler = async (req, res) => {
  const { email, password } = req.body as z.infer<typeof loginSchema>;
  respondWithSession(res, 200, await authService.login(email, password));
};

export const refresh: RequestHandler = async (req, res) => {
  const token = readRefreshCookie(req);
  if (!token) throw new HttpError(401, 'Missing refresh token');
  try {
    respondWithSession(res, 200, await tokenService.rotateRefreshToken(token));
  } catch (err) {
    // Only an explicit rejection ends the session; a transient server error must not drop the cookie.
    if (err instanceof HttpError && err.status === 401) clearRefreshCookie(res);
    throw err;
  }
};

export const logout: RequestHandler = async (req, res) => {
  const token = readRefreshCookie(req);
  if (token) await tokenService.revokeRefreshToken(token);
  clearRefreshCookie(res);
  res.json({ success: true, data: null });
};

export const me: RequestHandler = async (req, res) => {
  const user = await authService.getUserById(req.user!.id);
  res.json({ success: true, data: { user } });
};

export const changePassword: RequestHandler = async (req, res) => {
  const { currentPassword, newPassword } = req.body as z.infer<typeof changePasswordSchema>;
  respondWithSession(
    res,
    200,
    await authService.changePassword(req.user!.id, currentPassword, newPassword),
  );
};
