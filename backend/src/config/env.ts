import 'dotenv/config';

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name} (see backend/.env.example)`);
  }
  return value;
}

const nodeEnv = process.env['NODE_ENV'] ?? 'development';

export const env = {
  nodeEnv,
  port: Number(process.env['PORT'] ?? 4400),
  databaseUrl: required('DATABASE_URL'),
  jwtAccessSecret: required('JWT_ACCESS_SECRET'),
  jwtRefreshSecret: required('JWT_REFRESH_SECRET'),
  jwtAccessExpiry: process.env['JWT_ACCESS_EXPIRY'] ?? '15m',
  jwtRefreshExpiry: process.env['JWT_REFRESH_EXPIRY'] ?? '7d',
  frontendOrigin: process.env['FRONTEND_ORIGIN'] ?? 'http://localhost:4401',
  /** The refresh cookie is only marked Secure in production (local dev runs over plain http). */
  cookieSecure: nodeEnv === 'production',
  /** Login/signup/change-password attempts allowed per IP per window. */
  authRateLimitMax: Number(process.env['AUTH_RATE_LIMIT_MAX'] ?? (nodeEnv === 'test' ? 1000 : 10)),
  authRateLimitWindowMinutes: Number(process.env['AUTH_RATE_LIMIT_WINDOW_MINUTES'] ?? 15),
  /**
   * A refresh token that was rotated away this recently is treated as a harmless duplicate
   * (for example two tabs refreshing at once) instead of as theft.
   */
  refreshReuseGraceSeconds: Number(process.env['REFRESH_REUSE_GRACE_SECONDS'] ?? 10),
  ai: {
    /** Server-side only. Never sent to the browser or written to logs. */
    geminiApiKey: process.env['GEMINI_API_KEY'] ?? '',
    geminiModel: process.env['GEMINI_MODEL'] ?? 'gemini-flash-lite-latest',
    /** Kill switch: GEMINI_ENABLED=false turns cloud AI off for everyone instantly. */
    enabled: (process.env['GEMINI_ENABLED'] ?? 'true').toLowerCase() !== 'false',
    /**
     * Cost protection for the free tier: requests past these limits never reach Google, and the app falls back
     * to its local helper. The defaults are deliberately below typical free-tier limits; check the current
     * limits for your key in Google AI Studio and adjust.
     */
    userDailyLimit: Number(process.env['AI_USER_DAILY_LIMIT'] ?? 50),
    globalDailyLimit: Number(process.env['AI_GLOBAL_DAILY_LIMIT'] ?? 200),
    globalPerMinuteLimit: Number(process.env['AI_GLOBAL_RPM'] ?? 5),
    timeoutMs: Number(process.env['AI_TIMEOUT_MS'] ?? 15_000),
    maxOutputTokens: Number(process.env['AI_MAX_OUTPUT_TOKENS'] ?? 2048),
  },
} as const;
