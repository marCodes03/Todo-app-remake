import { describe, expect, it, vi } from 'vitest';
import { GeminiProvider } from '../services/ai/gemini.provider.js';
import { AiProviderError } from '../services/ai/provider.js';
import type { AiJsonRequest } from '../services/ai/provider.js';

const KEY = 'test-key-SECRET-123';
const request: AiJsonRequest = {
  system: 'system rules',
  user: '<user_text>private user words</user_text>',
  schema: { type: 'OBJECT', properties: { reply: { type: 'STRING' } }, required: ['reply'] },
};

const ok = (text: string, finishReason = 'STOP') =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] }, finishReason }] }), { status: 200 });

function provider(fetchImpl: typeof fetch, extra: Partial<ConstructorParameters<typeof GeminiProvider>[0]> = {}) {
  return new GeminiProvider({ apiKey: KEY, model: 'gemini-flash-latest', timeoutMs: 5000, maxOutputTokens: 512, retryDelayMs: 0, fetchImpl, ...extra });
}

async function failure(p: GeminiProvider): Promise<AiProviderError> {
  try {
    await p.generateJson(request);
  } catch (err) {
    return err as AiProviderError;
  }
  throw new Error('expected a failure');
}

describe('GeminiProvider', () => {
  it('sends the key in a header (not the URL), the model in the path, and asks for JSON that matches the schema', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(ok('{"reply":"hi"}'));
    const result = await provider(fetchImpl as unknown as typeof fetch).generateJson(request);
    expect(result).toEqual({ reply: 'hi' });

    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent');
    expect(String(url)).not.toContain(KEY);
    expect(init.headers['X-goog-api-key']).toBe(KEY);
    const body = JSON.parse(init.body);
    expect(body.systemInstruction.parts[0].text).toBe('system rules');
    expect(body.contents[0].parts[0].text).toBe(request.user);
    expect(body.generationConfig).toMatchObject({
      responseMimeType: 'application/json',
      responseSchema: request.schema,
      maxOutputTokens: 512,
    });
  });

  it('retries once when the model is overloaded (503) and then succeeds', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response('busy', { status: 503 }))
      .mockResolvedValueOnce(ok('{"reply":"second try"}'));
    expect(await provider(fetchImpl as unknown as typeof fetch).generateJson(request)).toEqual({ reply: 'second try' });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('gives up after one retry and reports the service as unavailable', async () => {
    const fetchImpl = vi.fn().mockImplementation(async () => new Response('busy', { status: 503 }));
    const err = await failure(provider(fetchImpl as unknown as typeof fetch));
    expect(err).toMatchObject({ kind: 'unavailable', status: 503 });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('does not retry quota, auth or other client errors (retrying would waste allowance)', async () => {
    for (const [status, kind] of [[429, 'quota'], [400, 'auth'], [401, 'auth'], [403, 'auth'], [404, 'auth']] as const) {
      const fetchImpl = vi.fn().mockImplementation(async () => new Response('{"error":{"message":"detail"}}', { status }));
      const err = await failure(provider(fetchImpl as unknown as typeof fetch));
      expect(err.kind, String(status)).toBe(kind);
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    }
    const server = vi.fn().mockImplementation(async () => new Response('x', { status: 500 }));
    expect((await failure(provider(server as unknown as typeof fetch))).kind).toBe('unavailable');
    expect(server).toHaveBeenCalledTimes(1); // only 503 is retried
  });

  it('maps network failures and timeouts to "unavailable"', async () => {
    const down = vi.fn().mockRejectedValue(new TypeError('fetch failed'));
    expect(await failure(provider(down as unknown as typeof fetch))).toMatchObject({ kind: 'unavailable', message: expect.stringContaining('could not be reached') });

    const slow = vi.fn().mockRejectedValue(Object.assign(new Error('timeout'), { name: 'TimeoutError' }));
    expect(await failure(provider(slow as unknown as typeof fetch))).toMatchObject({ kind: 'unavailable', message: expect.stringContaining('timed out') });
  });

  it('treats cut-off, blocked, empty and non-JSON answers as unusable', async () => {
    const cases: Response[] = [
      ok('{"reply":"cut', 'MAX_TOKENS'),
      ok('{"reply":"x"}', 'SAFETY'),
      ok('this is not json'),
      ok(''),
      new Response(JSON.stringify({ candidates: [] }), { status: 200 }),
      new Response(JSON.stringify({ promptFeedback: { blockReason: 'SAFETY' } }), { status: 200 }),
      new Response('not even json', { status: 200 }),
    ];
    for (const response of cases) {
      const fetchImpl = vi.fn().mockResolvedValue(response);
      expect((await failure(provider(fetchImpl as unknown as typeof fetch))).kind).toBe('bad_response');
    }
  });

  it('never puts the key, the prompt or the provider body into error messages', async () => {
    const fetchImpl = vi.fn().mockImplementation(
      async () => new Response(`{"error":{"message":"bad key ${KEY} for private user words"}}`, { status: 403 }),
    );
    const err = await failure(provider(fetchImpl as unknown as typeof fetch));
    for (const secret of [KEY, 'private user words', 'system rules']) expect(`${err.message} ${err.stack}`).not.toContain(secret);
  });
});
