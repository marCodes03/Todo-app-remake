import { pool } from '../../db/pool.js';
import { HttpError } from '../../utils/http-error.js';

export interface AiLimits {
  userDaily: number;
  globalDaily: number;
  globalPerMinute: number;
}

export interface AiUsageStatus {
  used: number;
  limit: number;
  remaining: number;
  /** When the daily allowance resets (next UTC midnight), ISO 8601. */
  resetsAt: string;
}

const MINUTE = 60_000;

/**
 * Cost protection. Three independent limits, all checked before a request is sent to the provider:
 *  - requests per user per UTC day (stored in the database, so it survives restarts and multiple servers),
 *  - requests across all users per UTC day (same table),
 *  - requests across all users per minute (in memory, per server process).
 * A request that is turned away here never reaches Google, so it cannot consume the provider's allowance.
 */
export class AiUsage {
  private recent: number[] = [];

  constructor(
    private readonly limits: AiLimits,
    private readonly now: () => number = Date.now,
  ) {}

  private today(): string {
    return new Date(this.now()).toISOString().slice(0, 10);
  }

  private resetsAt(): string {
    const d = new Date(this.now());
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1)).toISOString();
  }

  /** Counts one request or throws the appropriate limit error. */
  async consume(userId: string): Promise<void> {
    const now = this.now();
    this.recent = this.recent.filter((t) => now - t < MINUTE);
    if (this.recent.length >= this.limits.globalPerMinute) {
      throw new HttpError(503, 'Cloud AI is busy right now. Using the local helper instead.', 'AI_QUOTA_GLOBAL');
    }

    const today = this.today();
    const global = await pool.query<{ n: number }>(
      'SELECT COALESCE(SUM(requests), 0)::int AS n FROM ai_usage WHERE usage_date = $1',
      [today],
    );
    if (global.rows[0]!.n >= this.limits.globalDaily) {
      throw new HttpError(503, "Cloud AI has reached today's shared limit. Using the local helper instead.", 'AI_QUOTA_GLOBAL');
    }

    if (this.limits.userDaily <= 0) throw this.userLimitError();
    // One atomic statement: the increment only happens while the user is under the limit.
    const result = await pool.query(
      `INSERT INTO ai_usage (user_id, usage_date, requests) VALUES ($1, $2, 1)
       ON CONFLICT (user_id, usage_date) DO UPDATE SET requests = ai_usage.requests + 1
       WHERE ai_usage.requests < $3
       RETURNING requests`,
      [userId, today, this.limits.userDaily],
    );
    if (result.rowCount === 0) throw this.userLimitError();

    this.recent.push(now);
  }

  private userLimitError(): HttpError {
    return new HttpError(429, `You have used all ${this.limits.userDaily} cloud AI requests for today. The local helper still works.`, 'AI_QUOTA_USER');
  }

  async status(userId: string): Promise<AiUsageStatus> {
    const { rows } = await pool.query<{ requests: number }>(
      'SELECT requests FROM ai_usage WHERE user_id = $1 AND usage_date = $2',
      [userId, this.today()],
    );
    const used = rows[0]?.requests ?? 0;
    return {
      used,
      limit: this.limits.userDaily,
      remaining: Math.max(0, this.limits.userDaily - used),
      resetsAt: this.resetsAt(),
    };
  }
}
