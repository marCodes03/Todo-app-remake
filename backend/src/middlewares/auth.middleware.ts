import type { RequestHandler } from 'express';
import { verifyAccessToken } from '../services/token.service.js';
import { HttpError } from '../utils/http-error.js';

export interface AuthUser {
  id: string;
  email: string;
  role: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

/** Requires a valid `Authorization: Bearer <access token>` header and injects `req.user`. */
export const requireAuth: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return next(new HttpError(401, 'Missing bearer token'));
  }
  const payload = verifyAccessToken(header.slice('Bearer '.length));
  req.user = { id: payload.sub, email: payload.email, role: payload.role };
  next();
};
