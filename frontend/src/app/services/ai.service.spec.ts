import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { AiStatus, MAX_STORED_MESSAGES } from '../models/ai.models';
import { todayString } from '../utils/dates';
import { AiService } from './ai.service';
import { TaskService } from './task.service';

const API = 'http://localhost:4400/api/v1/ai';
const READY: AiStatus = { available: true, consent: true, used: 3, limit: 50, remaining: 47, resetsAt: '2026-10-30T00:00:00.000Z' };

function setup(status: AiStatus | null = READY) {
  localStorage.clear();
  localStorage.setItem('aether-user', JSON.stringify({ id: crypto.randomUUID(), email: 'a@b.co', name: 'Ada', role: 'user' }));
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  const ai = TestBed.inject(AiService);
  const http = TestBed.inject(HttpTestingController);
  TestBed.tick();
  ai.status.set(status);
  return { ai, http, tasks: TestBed.inject(TaskService) };
}

const failure = (status: number, body: object) => ({ status, statusText: 'err' }) as const;

/** Resolves the next request to `path` with a failure and returns the call's result. */
async function failWith<T>(call: Promise<T>, http: HttpTestingController, path: string, status: number, body: object): Promise<T> {
  // The service issues its request synchronously when called, so it is already waiting here.
  const req = http.expectOne(`${API}/${path}`);
  req.flush(body, failure(status, body));
  return call;
}

describe('AiService: when does it use the cloud?', () => {
  it('is local until status is known, and says why', () => {
    const { ai } = setup(null);
    expect(ai.mode()).toBe('local');
    expect(ai.localReason()).toBe('Cloud AI is not reachable');
  });

  it.each<[string, Partial<AiStatus>, string]>([
    ['the user has not opted in', { consent: false }, 'Cloud AI is off'],
    ['the server has no provider', { available: false }, 'Cloud AI is not available'],
    ['the daily allowance is used up', { remaining: 0 }, 'Daily cloud AI limit reached'],
  ])('is local when %s', (_name, patch, reason) => {
    const { ai } = setup({ ...READY, ...patch });
    expect(ai.mode()).toBe('local');
    expect(ai.localReason()).toBe(reason);
  });

  it('is local when offline, and returns to cloud when back online', () => {
    const { ai } = setup();
    expect(ai.mode()).toBe('cloud');
    ai.online.set(false);
    expect(ai.mode()).toBe('local');
    expect(ai.localReason()).toBe('You are offline');
    ai.online.set(true);
    expect(ai.mode()).toBe('cloud');
  });

  it('refreshStatus loads the server status; failure keeps what it knew', async () => {
    const { ai, http } = setup(null);
    const pending = ai.refreshStatus();
    http.expectOne(`${API}/status`).flush({ success: true, data: READY });
    await pending;
    expect(ai.status()).toEqual(READY);
    expect(ai.mode()).toBe('cloud');

    const again = ai.refreshStatus();
    http.expectOne(`${API}/status`).error(new ProgressEvent('error'));
    await again;
    expect(ai.status()).toEqual(READY);
  });

  it('forgets status when the signed-in account changes', () => {
    const { ai } = setup();
    expect(ai.status()).not.toBeNull();
    localStorage.setItem('aether-user', JSON.stringify({ id: 'other', email: 'o@b.co', name: 'Other', role: 'user' }));
    // A new service instance for a new session starts with no status at all.
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    expect(TestBed.inject(AiService).status()).toBeNull();
  });
});

describe('AiService.setConsent', () => {
  it('saves the choice on the server and adopts the returned status', async () => {
    const { ai, http } = setup({ ...READY, consent: false });
    const pending = ai.setConsent(true);
    const req = http.expectOne(`${API}/consent`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ enabled: true });
    req.flush({ success: true, data: { ...READY, consent: true } });
    expect(await pending).toBe(true);
    expect(ai.status()!.consent).toBe(true);
  });

  it('reports failure without changing local state', async () => {
    const { ai, http } = setup({ ...READY, consent: false });
    const pending = ai.setConsent(true);
    http.expectOne(`${API}/consent`).error(new ProgressEvent('error'));
    expect(await pending).toBe(false);
    expect(ai.status()!.consent).toBe(false);
  });
});

describe('AiService: local mode makes no network calls', () => {
  it('answers every operation locally and quietly when the user has not opted in', async () => {
    const { ai, http } = setup({ ...READY, consent: false });
    const parsed = await ai.parseTask('Buy milk tomorrow');
    expect(parsed).toMatchObject({ source: 'local', value: { title: 'Buy milk' } });
    expect(parsed.notice).toBeUndefined(); // they chose local; no nagging

    expect((await ai.deconstruct('Fix login bug')).value[0]).toBe('Reproduce the problem');
    expect((await ai.summarizeNote('n', 'First sentence. Second one.')).value.summary).toContain('First sentence.');
    expect((await ai.chat('hello there')).source).toBe('local');
    http.expectNone(() => true);
  });

  it('explains why when the user opted in but the local helper answers (offline, limit)', async () => {
    const { ai, http } = setup();
    ai.online.set(false);
    expect((await ai.parseTask('Buy milk')).notice).toBe('You are offline. Using the local helper instead.');
    ai.online.set(true);
    ai.status.update((s) => ({ ...s!, remaining: 0 }));
    expect((await ai.chat('hi')).notice).toBe('Daily cloud AI limit reached. Using the local helper instead.');
    http.expectNone(() => true);
  });
});

describe('AiService: cloud answers', () => {
  it('parseTask sends the text and today, maps the answer, and updates the allowance', async () => {
    const { ai, http } = setup();
    const pending = ai.parseTask('Send the report next Friday at 3pm');
    const req = http.expectOne(`${API}/parse-task`);
    expect(req.request.body).toEqual({ text: 'Send the report next Friday at 3pm', today: todayString() });
    req.flush({
      success: true,
      data: {
        task: { title: ' Send the report ', priorityCode: 'HIGH', estimatedPomodoros: 3, dueDate: '2026-11-06', dueTime: '15:00' },
        usage: { ...READY, used: 4, remaining: 46 },
      },
    });
    expect(await pending).toEqual({
      source: 'cloud',
      value: { title: 'Send the report', priorityCode: 'HIGH', estimatedPomodoros: 3, dueDate: '2026-11-06', dueTime: '15:00', dateStatus: 'parsed' },
    });
    expect(ai.status()).toMatchObject({ used: 4, remaining: 46 });
  });

  it('parseTask: no date means undated, and a time without a date is dropped', async () => {
    const { ai, http } = setup();
    const pending = ai.parseTask('Call mom');
    http.expectOne(`${API}/parse-task`).flush({
      success: true,
      data: { task: { title: 'Call mom', priorityCode: 'LOW', estimatedPomodoros: 99, dueDate: null, dueTime: '09:00' } },
    });
    expect((await pending).value).toMatchObject({ dueDate: null, dueTime: null, dateStatus: 'none', estimatedPomodoros: 20 });
  });

  it('deconstruct, summarizeNote and chat map their answers', async () => {
    const { ai, http } = setup();

    const d = ai.deconstruct('Plan a trip', 'to Lisbon');
    const dreq = http.expectOne(`${API}/deconstruct`);
    expect(dreq.request.body).toEqual({ title: 'Plan a trip', description: 'to Lisbon' });
    dreq.flush({ success: true, data: { subtasks: [' Book flights ', 'Reserve a hotel', 'Plan routes'] } });
    expect(await d).toEqual({ source: 'cloud', value: ['Book flights', 'Reserve a hotel', 'Plan routes'] });

    const s = ai.summarizeNote('Standup', 'We met. - [ ] email Sam');
    http.expectOne(`${API}/summarize-note`).flush({ success: true, data: { summary: ' A short summary. ', actionItems: ['Email Sam'] } });
    expect(await s).toEqual({ source: 'cloud', value: { summary: 'A short summary.', actionItems: ['Email Sam'] } });

    const c = ai.chat('What now?');
    http.expectOne(`${API}/chat`).flush({ success: true, data: { reply: ' Start with the report. ' } });
    expect(await c).toEqual({ source: 'cloud', value: 'Start with the report.' });
  });

  it('chat sends today and the top open tasks as context, ranked, and never more than ten', async () => {
    const { ai, http, tasks } = setup();
    for (let i = 0; i < 12; i++) {
      await tasks.create({
        title: `Task ${i}`,
        description: '',
        statusCode: 'TODO',
        priorityCode: i === 11 ? 'HIGH' : 'MEDIUM',
        estimatedPomodoros: 2,
        dueDate: null,
        dueTime: null,
        subtasks: [],
      });
    }
    await vi.waitFor(() => expect(tasks.all()).toHaveLength(12));
    const pending = ai.chat('What should I do?');
    const req = http.expectOne(`${API}/chat`);
    expect(req.request.body.context.today).toBe(todayString());
    expect(req.request.body.context.tasks).toHaveLength(10);
    expect(req.request.body.context.tasks[0]).toMatchObject({ title: 'Task 11', priorityCode: 'HIGH' });
    req.flush({ success: true, data: { reply: 'ok' } });
    await pending;
  });
});

describe('AiService: every failure falls back to the local helper', () => {
  it.each<[number, object, string]>([
    [503, { code: 'AI_UNAVAILABLE', message: 'Cloud AI is unavailable right now. Using the local helper instead.' }, 'unavailable'],
    [502, { code: 'AI_BAD_RESPONSE', message: 'The AI gave an unusable answer. Using the local helper instead.' }, 'unusable'],
    [503, { code: 'AI_MISCONFIGURED', message: 'Cloud AI is not configured correctly. Using the local helper instead.' }, 'configured'],
    [503, { code: 'AI_QUOTA_GLOBAL', message: 'Cloud AI is busy right now. Using the local helper instead.' }, 'busy'],
    [500, { success: false, message: 'Internal server error' }, 'unavailable'],
    [401, { success: false, message: 'expired' }, 'unavailable'],
  ])('HTTP %s %j -> local answer with a notice containing "%s"', async (status, body, word) => {
    const { ai, http } = setup();
    const result = await failWith(ai.parseTask('Buy milk tomorrow'), http, 'parse-task', status, body);
    expect(result.source).toBe('local');
    expect(result.value.title).toBe('Buy milk'); // the local parser did the work
    expect(result.notice).toContain(word);
  });

  it('a dropped connection says the cloud could not be reached', async () => {
    const { ai, http } = setup();
    const pending = ai.deconstruct('Fix login bug');
    http.expectOne(`${API}/deconstruct`).error(new ProgressEvent('error'));
    const result = await pending;
    expect(result.source).toBe('local');
    expect(result.value[0]).toBe('Reproduce the problem');
    expect(result.notice).toBe('Cloud AI could not be reached. Using the local helper instead.');
  });

  it('consent withdrawn elsewhere: switches to local, remembers it, and stops calling the server', async () => {
    const { ai, http } = setup();
    const first = await failWith(ai.chat('hi'), http, 'chat', 403, { code: 'AI_CONSENT_REQUIRED', message: 'Turn on cloud AI in the Copilot settings first.' });
    expect(first.source).toBe('local');
    expect(ai.status()!.consent).toBe(false);
    expect(ai.mode()).toBe('local');
    await ai.chat('again');
    http.expectNone(() => true);
  });

  it('daily limit reached on the server: allowance drops to zero and further calls stay local', async () => {
    const { ai, http } = setup();
    const first = await failWith(ai.summarizeNote('n', 'Some text.'), http, 'summarize-note', 429, { code: 'AI_QUOTA_USER', message: 'You have used all 50 cloud AI requests for today. The local helper still works.' });
    expect(first.notice).toContain('50 cloud AI requests');
    expect(ai.status()!.remaining).toBe(0);
    await ai.parseTask('x');
    http.expectNone(() => true);
  });

  it('server says the provider is off: marks it unavailable', async () => {
    const { ai, http } = setup();
    await failWith(ai.chat('hi'), http, 'chat', 503, { code: 'AI_DISABLED', message: 'Cloud AI is not available. Using the local helper instead.' });
    expect(ai.status()!.available).toBe(false);
  });

  it('does not trust a malformed 200 answer', async () => {
    const bad: [string, () => Promise<unknown>, object][] = [];
    const cases: [string, string, object][] = [
      ['parse-task', 'task: wrong priority', { task: { title: 'x', priorityCode: 'URGENT', estimatedPomodoros: 2, dueDate: null, dueTime: null } }],
      ['parse-task', 'task: missing', {}],
      ['parse-task', 'task: empty title', { task: { title: '  ', priorityCode: 'LOW', estimatedPomodoros: 2, dueDate: null, dueTime: null } }],
      ['deconstruct', 'too few', { subtasks: ['a', 'b'] }],
      ['deconstruct', 'not strings', { subtasks: [1, 2, 3] }],
      ['summarize-note', 'no summary', { actionItems: [] }],
      ['summarize-note', 'bad items', { summary: 's', actionItems: 'nope' }],
      ['chat', 'empty reply', { reply: '   ' }],
      ['chat', 'wrong type', { reply: { html: '<script>' } }],
    ];
    void bad;
    for (const [path, name, data] of cases) {
      const { ai, http } = setup();
      const call =
        path === 'parse-task' ? ai.parseTask('Buy milk') : path === 'deconstruct' ? ai.deconstruct('Fix bug') : path === 'summarize-note' ? ai.summarizeNote('n', 'Text here.') : ai.chat('hi');
      http.expectOne(`${API}/${path}`).flush({ success: true, data });
      const result = (await call) as { source: string; notice?: string };
      expect(result.source, `${path} ${name}`).toBe('local');
      expect(result.notice, `${path} ${name}`).toContain('unusable');
    }
  });
});

describe('AiService.recommend', () => {
  it('ranks real tasks without any network call', async () => {
    const { ai, http, tasks } = setup();
    const make = (title: string, dueDate: string | null) =>
      tasks.create({ title, description: '', statusCode: 'TODO', priorityCode: 'MEDIUM', estimatedPomodoros: 2, dueDate, dueTime: null, subtasks: [] });
    await make('later', '2099-01-01');
    await make('overdue', '2020-01-01');
    await vi.waitFor(() => expect(tasks.all()).toHaveLength(2));
    const ranked = ai.recommend();
    expect(ranked.map((r) => r.task.title)).toEqual(['overdue', 'later']);
    expect(ranked[0]!.overdue).toBe(true);
    http.expectNone(() => true);
  });

  it('is empty with no tasks', () => {
    expect(setup().ai.recommend()).toEqual([]);
  });
});

describe('AiService chat history', () => {
  it('stores messages in order, updates them, and clears them', async () => {
    const { ai } = setup();
    const a = await ai.addMessage({ role: 'user', kind: 'text', text: 'hello' });
    await new Promise((r) => setTimeout(r, 3));
    const b = await ai.addMessage({ role: 'assistant', kind: 'text', text: 'hi there', source: 'local' });
    await vi.waitFor(() => expect(ai.messages().map((m) => m.id)).toEqual([a.id, b.id]));

    await ai.updateMessage(b.id, { text: 'edited' });
    await vi.waitFor(() => expect(ai.messages()[1]!.text).toBe('edited'));

    await ai.clearHistory();
    await vi.waitFor(() => expect(ai.messages()).toEqual([]));
  });

  it(`keeps only the newest ${MAX_STORED_MESSAGES} messages`, async () => {
    const { ai } = setup();
    for (let i = 0; i < MAX_STORED_MESSAGES + 5; i++) {
      await ai.addMessage({ role: 'user', kind: 'text', text: `m${i}` });
    }
    await vi.waitFor(() => expect(ai.messages()).toHaveLength(MAX_STORED_MESSAGES));
    expect(ai.messages()[0]!.text).toBe('m5');
    expect(ai.messages().at(-1)!.text).toBe(`m${MAX_STORED_MESSAGES + 4}`);
  }, 30_000);

  it('keeps each account\'s history separate', async () => {
    const first = setup();
    await first.ai.addMessage({ role: 'user', kind: 'text', text: 'private to alice' });
    await vi.waitFor(() => expect(first.ai.messages()).toHaveLength(1));
    const second = setup();
    TestBed.tick();
    await new Promise((r) => setTimeout(r, 20));
    expect(second.ai.messages()).toEqual([]);
  });
});
