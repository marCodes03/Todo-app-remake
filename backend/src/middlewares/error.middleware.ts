import type { ErrorRequestHandler, RequestHandler } from 'express';
import { HttpError } from '../utils/http-error.js';

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new HttpError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

/** Body-parser failures (malformed JSON, oversize body) carry their own 4xx status; everything else is a 500. */
function clientErrorStatus(err: unknown): number {
  const e = err as { status?: unknown; expose?: unknown } | null;
  return typeof e?.status === 'number' && e.status >= 400 && e.status < 500 && e.expose === true ? e.status : 500;
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  const status = err instanceof HttpError ? err.status : clientErrorStatus(err);
  if (status === 500) console.error(err);
  const code = err instanceof HttpError ? err.code : undefined;
  res.status(status).json({
    success: false,
    message: status === 500 ? 'Internal server error' : status === 413 ? 'Request body is too large' : status === 400 && !(err instanceof HttpError) ? 'Malformed request body' : (err as Error).message,
    status,
    ...(code ? { code } : {}),
  });
};
