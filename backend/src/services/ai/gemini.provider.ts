import { AiProviderError } from './provider.js';
import type { AiJsonRequest, AiProvider } from './provider.js';

export interface GeminiOptions {
  apiKey: string;
  model: string;
  timeoutMs: number;
  maxOutputTokens: number;
  /** Injected in tests. */
  fetchImpl?: typeof fetch;
  /** Wait before the single retry after an overload response. */
  retryDelayMs?: number;
}

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Google Gemini (generateContent) with structured JSON output. Only the key header is sensitive: it is never
 * logged, and error messages never include request text or the response body.
 */
export class GeminiProvider implements AiProvider {
  readonly name = 'gemini';
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly options: GeminiOptions) {
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async generateJson(request: AiJsonRequest): Promise<unknown> {
    // One retry, only for "overloaded" answers: a busy model often succeeds a moment later, but retrying
    // quota errors would just burn more of the allowance.
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.callOnce(request);
      } catch (err) {
        const retryable = err instanceof AiProviderError && err.kind === 'unavailable' && err.status === 503;
        if (!retryable || attempt >= 2) throw err;
        await sleep(this.options.retryDelayMs ?? 700);
      }
    }
  }

  private async callOnce(request: AiJsonRequest): Promise<unknown> {
    const { apiKey, model, timeoutMs, maxOutputTokens } = this.options;
    let response: Response;
    try {
      response = await this.fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-goog-api-key': apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: request.system }] },
          contents: [{ role: 'user', parts: [{ text: request.user }] }],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens,
            responseMimeType: 'application/json',
            responseSchema: request.schema,
          },
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      const timedOut = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
      throw new AiProviderError('unavailable', timedOut ? 'The AI request timed out' : 'The AI service could not be reached');
    }

    if (!response.ok) {
      const status = response.status;
      if (status === 429) throw new AiProviderError('quota', 'The AI provider limit was reached', status);
      if (status === 400 || status === 401 || status === 403 || status === 404) {
        throw new AiProviderError('auth', `The AI provider rejected the request (${status})`, status);
      }
      throw new AiProviderError('unavailable', `The AI provider is unavailable (${status})`, status);
    }

    let body: GeminiResponse;
    try {
      body = (await response.json()) as GeminiResponse;
    } catch {
      throw new AiProviderError('bad_response', 'The AI provider returned an unreadable response');
    }
    if (body.promptFeedback?.blockReason) throw new AiProviderError('bad_response', 'The AI provider declined the request');

    const candidate = body.candidates?.[0];
    const text = candidate?.content?.parts?.map((p) => p.text ?? '').join('');
    // A cut-off answer (MAX_TOKENS) is incomplete JSON at best, so treat anything but a clean stop as unusable.
    if (!text || (candidate?.finishReason && candidate.finishReason !== 'STOP')) {
      throw new AiProviderError('bad_response', 'The AI provider returned an incomplete answer');
    }
    try {
      return JSON.parse(text) as unknown;
    } catch {
      throw new AiProviderError('bad_response', 'The AI provider returned invalid JSON');
    }
  }
}
