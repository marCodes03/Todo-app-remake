import type { ZodType } from 'zod';
import { pool } from '../../db/pool.js';
import { HttpError } from '../../utils/http-error.js';
import { AiProviderError } from './provider.js';
import type { AiJsonRequest, AiProvider } from './provider.js';
import type { AiUsage, AiUsageStatus } from './usage.service.js';

export interface AiStatus extends AiUsageStatus {
  /** The server can reach a provider (a key is configured and the kill switch is on). */
  available: boolean;
  /** This user has agreed to send task and note text to the provider. */
  consent: boolean;
}

/**
 * Every AI request goes through here: provider present, user consent, quotas, the call itself, and strict
 * validation of the answer. Nothing the model returns is used until it passes the operation's schema.
 */
/** How long to stop calling the provider after it says "limit reached" or looks down. */
const COOLDOWN_QUOTA_MS = 60_000;
const COOLDOWN_UNAVAILABLE_MS = 10_000;

export class AiGateway {
  /** While in the future, requests fail fast without touching the provider or the user's allowance. */
  private cooldownUntil = 0;

  constructor(
    private readonly provider: AiProvider | null,
    private readonly usage: AiUsage,
    private readonly enabled: boolean,
    private readonly now: () => number = Date.now,
  ) {}

  get available(): boolean {
    return this.enabled && this.provider !== null;
  }

  async hasConsent(userId: string): Promise<boolean> {
    const { rows } = await pool.query<{ ai_consent_at: Date | null }>('SELECT ai_consent_at FROM users WHERE id = $1', [userId]);
    return !!rows[0]?.ai_consent_at;
  }

  async setConsent(userId: string, enabled: boolean): Promise<boolean> {
    await pool.query('UPDATE users SET ai_consent_at = $2 WHERE id = $1', [userId, enabled ? new Date() : null]);
    return enabled;
  }

  async status(userId: string): Promise<AiStatus> {
    return { available: this.available, consent: await this.hasConsent(userId), ...(await this.usage.status(userId)) };
  }

  async run<T>(userId: string, operation: string, request: AiJsonRequest, output: ZodType<T>): Promise<T> {
    if (!this.available) {
      throw new HttpError(503, 'Cloud AI is not available. Using the local helper instead.', 'AI_DISABLED');
    }
    if (!(await this.hasConsent(userId))) {
      throw new HttpError(403, 'Turn on cloud AI in the Copilot settings first.', 'AI_CONSENT_REQUIRED');
    }
    // The provider recently refused or failed: don't send more requests that are likely to fail the same way.
    if (this.now() < this.cooldownUntil) {
      throw new HttpError(503, 'Cloud AI is busy right now. Using the local helper instead.', 'AI_QUOTA_GLOBAL');
    }
    await this.usage.consume(userId);

    let raw: unknown;
    try {
      raw = await this.provider!.generateJson(request);
    } catch (err) {
      const kind = err instanceof AiProviderError ? err.kind : 'unavailable';
      if (kind === 'quota') this.cooldownUntil = this.now() + COOLDOWN_QUOTA_MS;
      else if (kind === 'unavailable') this.cooldownUntil = this.now() + COOLDOWN_UNAVAILABLE_MS;
      // Operation name and failure kind only: never the prompt, the answer, or the key.
      console.warn(`[ai] ${operation} failed: ${kind}${err instanceof AiProviderError && err.status ? ` (${err.status})` : ''}`);
      if (kind === 'bad_response') throw new HttpError(502, 'The AI gave an unusable answer. Using the local helper instead.', 'AI_BAD_RESPONSE');
      if (kind === 'auth') throw new HttpError(503, 'Cloud AI is not configured correctly. Using the local helper instead.', 'AI_MISCONFIGURED');
      throw new HttpError(503, 'Cloud AI is unavailable right now. Using the local helper instead.', 'AI_UNAVAILABLE');
    }

    const parsed = output.safeParse(raw);
    if (!parsed.success) {
      console.warn(`[ai] ${operation} failed: invalid answer shape`);
      throw new HttpError(502, 'The AI gave an unusable answer. Using the local helper instead.', 'AI_BAD_RESPONSE');
    }
    return parsed.data;
  }
}
