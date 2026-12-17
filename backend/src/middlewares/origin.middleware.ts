import type { RequestHandler } from 'express';
import { env } from '../config/env.js';
import { HttpError } from '../utils/http-error.js';

/**
 * CSRF defense for the cookie-authenticated endpoints (refresh, logout). Browsers always send
 * `Origin` on cross-site POSTs, so a present-but-foreign Origin is rejected. Requests without
 * an Origin (non-browser clients such as curl or tests) are allowed: they cannot ride a victim's cookie.
 */
export const requireTrustedOrigin: RequestHandler = (req, _res, next) => {
  const origin = req.headers.origin;
  if (origin && origin !== env.frontendOrigin) {
    return next(new HttpError(403, 'Untrusted origin'));
  }
  next();
};
