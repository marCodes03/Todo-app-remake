import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { env } from './config/env.js';
import { pool } from './db/pool.js';
import { requireAuth } from './middlewares/auth.middleware.js';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware.js';
import { authRouter } from './routes/auth.routes.js';
import { createAiRouter } from './routes/ai.routes.js';
import { AiGateway } from './services/ai/gateway.js';
import { GeminiProvider } from './services/ai/gemini.provider.js';
import type { AiProvider } from './services/ai/provider.js';
import { AiUsage } from './services/ai/usage.service.js';
import type { AiLimits } from './services/ai/usage.service.js';
import { noteRouter } from './routes/note.routes.js';
import { pomodoroRouter, taskRouter } from './routes/task.routes.js';
import { HttpError } from './utils/http-error.js';

export interface AppOptions {
  /** Attempts per window for credential-guessing targets (login, signup, change-password). */
  authRateLimit?: { limit: number; windowMs: number };
  /** Replaces the real model provider (tests inject a fake). Pass null to simulate cloud AI being off. */
  aiProvider?: AiProvider | null;
  /** Overrides the AI quota limits (tests). */
  aiLimits?: Partial<AiLimits>;
  /** Clock used by the AI quota and cooldown logic (tests). */
  aiClock?: () => number;
}

function defaultAiProvider(): AiProvider | null {
  const { geminiApiKey, geminiModel, timeoutMs, maxOutputTokens, enabled } = env.ai;
  return enabled && geminiApiKey ? new GeminiProvider({ apiKey: geminiApiKey, model: geminiModel, timeoutMs, maxOutputTokens }) : null;
}

const limiter = (limit: number, windowMs: number, skipSuccessfulRequests = false) =>
  rateLimit({
    windowMs,
    limit,
    skipSuccessfulRequests,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    // Route through the shared error middleware so clients always get the same envelope.
    handler: (_req, _res, next) => next(new HttpError(429, 'Too many attempts. Please try again later.')),
  });

export function createApp(options: AppOptions = {}) {
  const app = express();

  const windowMs = options.authRateLimit?.windowMs ?? env.authRateLimitWindowMinutes * 60_000;
  const strictLimit = options.authRateLimit?.limit ?? env.authRateLimitMax;

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: env.frontendOrigin, credentials: true }));
  // Notes can be long (200,000 characters is up to ~800 KB in UTF-8), so only that route gets a larger limit.
  // It must come first (once a body is parsed, the global parser below skips it) and it sits behind
  // authentication so anonymous callers can never make the server read a large body.
  app.use('/api/v1/notes', requireAuth, express.json({ limit: '1mb' }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', async (_req, res) => {
    await pool.query('SELECT 1');
    res.json({ success: true, data: { status: 'ok' } });
  });

  // Failed logins are what count toward the limit; successful ones are free.
  app.use('/api/v1/auth/login', limiter(strictLimit, windowMs, true));
  app.use('/api/v1/auth/signup', limiter(strictLimit, windowMs));
  app.use('/api/v1/auth/change-password', limiter(strictLimit, windowMs, true));
  // A looser ceiling on everything else under /auth (refresh is called routinely).
  app.use('/api/v1/auth', limiter(Math.max(strictLimit * 10, 100), windowMs));
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/tasks', taskRouter);
  app.use('/api/v1/pomodoros', pomodoroRouter);
  app.use('/api/v1/notes', noteRouter);

  const aiLimits: AiLimits = {
    userDaily: env.ai.userDailyLimit,
    globalDaily: env.ai.globalDailyLimit,
    globalPerMinute: env.ai.globalPerMinuteLimit,
    ...options.aiLimits,
  };
  const gateway = new AiGateway(options.aiProvider === undefined ? defaultAiProvider() : options.aiProvider, new AiUsage(aiLimits, options.aiClock), env.ai.enabled, options.aiClock);
  // A per-IP ceiling on top of the per-user and global quotas, so even a burst of rejected calls is cheap.
  app.use('/api/v1/ai', limiter(60, 60_000), createAiRouter(gateway));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
