import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { liveQuery } from 'dexie';
import { firstValueFrom, from, map, of, switchMap } from 'rxjs';
import { API_BASE_URL } from '../config';
import { AiMessage, AiResult, AiStatus, MAX_STORED_MESSAGES } from '../models/ai.models';
import { ApiEnvelope } from '../models/auth.models';
import { todayString } from '../utils/dates';
import { classifyIntent, decomposeLocal, localChatReply, summarizeLocal } from '../utils/local-ai';
import type { NoteSummary } from '../utils/local-ai';
import { ParsedTask, parseTaskText } from '../utils/task-parser';
import { RankedTask, rankTasks } from '../utils/task-ranking';
import { AetherDbService } from './aether-db.service';
import { AuthService } from './auth.service';
import { TaskService, newId } from './task.service';

export { classifyIntent };

/**
 * Cloud answers are validated again here even though the server already checked them, so a misbehaving or
 * replaced server can never put malformed data into the app: anything unexpected falls back to the local helper.
 */
const isString = (v: unknown): v is string => typeof v === 'string';
const stringList = (v: unknown, max: number): string[] | null =>
  Array.isArray(v) && v.every(isString) ? v.map((s) => s.trim()).filter(Boolean).slice(0, max) : null;

@Injectable({ providedIn: 'root' })
export class AiService {
  private readonly http = inject(HttpClient);
  private readonly dbs = inject(AetherDbService);
  private readonly tasks = inject(TaskService);
  private readonly auth = inject(AuthService);

  /** The server's view of cloud AI for this user. Loaded when the Copilot opens; null until then. */
  readonly status = signal<AiStatus | null>(null);
  readonly online = signal(typeof navigator === 'undefined' ? true : navigator.onLine);

  /** Cloud AI will be tried: reachable, opted in, and allowance left. */
  readonly cloudReady = computed(() => {
    const s = this.status();
    return this.online() && !!s && s.available && s.consent && s.remaining > 0;
  });
  readonly mode = computed<'cloud' | 'local'>(() => (this.cloudReady() ? 'cloud' : 'local'));

  /** Why the local helper is in charge (empty in cloud mode). */
  readonly localReason = computed(() => {
    const s = this.status();
    if (this.cloudReady()) return '';
    if (!this.online()) return 'You are offline';
    if (!s) return 'Cloud AI is not reachable';
    if (!s.available) return 'Cloud AI is not available';
    if (!s.consent) return 'Cloud AI is off';
    return 'Daily cloud AI limit reached';
  });

  readonly messages = toSignal(
    toObservable(this.dbs.db).pipe(
      switchMap((db) => (db ? from(liveQuery(() => db.aiMessages.orderBy('timestamp').toArray())) : of([] as AiMessage[]))),
      map((rows) => rows),
    ),
    { initialValue: [] as AiMessage[] },
  );

  constructor() {
    const setOnline = () => this.online.set(navigator.onLine);
    window.addEventListener('online', setOnline);
    window.addEventListener('offline', setOnline);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('online', setOnline);
      window.removeEventListener('offline', setOnline);
    });

    // A different account must never see the previous account's allowance or consent.
    effect(() => {
      this.auth.currentUser();
      untracked(() => this.status.set(null));
    });
  }

  // ------------------------------------------------------------------------------------------ status / consent
  async refreshStatus(): Promise<void> {
    if (!this.auth.isAuthenticated() || !this.online()) return;
    try {
      const res = await firstValueFrom(this.http.get<ApiEnvelope<AiStatus>>(`${API_BASE_URL}/ai/status`));
      this.status.set(res.data);
    } catch {
      // Keep whatever we knew; the local helper covers the gap.
    }
  }

  /** Records the user's choice on the server (which refuses AI calls without it). Resolves false if it could not be saved. */
  async setConsent(enabled: boolean): Promise<boolean> {
    try {
      const res = await firstValueFrom(this.http.put<ApiEnvelope<AiStatus>>(`${API_BASE_URL}/ai/consent`, { enabled }));
      this.status.set(res.data);
      return true;
    } catch {
      return false;
    }
  }

  // ------------------------------------------------------------------------------------------ cloud calls
  /** Sends one request to the AI gateway. On any failure returns a short, friendly notice instead of throwing. */
  private async cloud<T extends object>(path: string, body: unknown): Promise<{ data: T } | { notice: string }> {
    try {
      const res = await firstValueFrom(this.http.post<ApiEnvelope<T & { usage?: AiStatus }>>(`${API_BASE_URL}/ai/${path}`, body));
      const usage = res.data.usage;
      if (usage) this.status.update((prev) => ({ ...(prev ?? usage), ...usage }));
      return { data: res.data };
    } catch (err) {
      return { notice: this.handleFailure(err) };
    }
  }

  private handleFailure(err: unknown): string {
    if (!(err instanceof HttpErrorResponse)) return 'Cloud AI is unavailable right now. Using the local helper instead.';
    if (err.status === 0) return 'Cloud AI could not be reached. Using the local helper instead.';
    const body = err.error as { code?: string; message?: string } | null;
    switch (body?.code) {
      case 'AI_CONSENT_REQUIRED':
        this.status.update((s) => (s ? { ...s, consent: false } : s));
        break;
      case 'AI_QUOTA_USER':
        this.status.update((s) => (s ? { ...s, remaining: 0 } : s));
        break;
      case 'AI_DISABLED':
        this.status.update((s) => (s ? { ...s, available: false } : s));
        break;
    }
    // Messages for AI_* codes are written for end users; anything else gets the generic line.
    return body?.code?.startsWith('AI_') && body.message ? body.message : 'Cloud AI is unavailable right now. Using the local helper instead.';
  }

  /** The notice to show when the local helper answers: only when the user had chosen cloud AI. */
  private skipNotice(): string | undefined {
    const s = this.status();
    return s?.consent && this.localReason() ? `${this.localReason()}. Using the local helper instead.` : undefined;
  }

  private local<T>(value: T, notice?: string): AiResult<T> {
    return notice ? { value, source: 'local', notice } : { value, source: 'local' };
  }

  // ------------------------------------------------------------------------------------------ operations
  async parseTask(text: string): Promise<AiResult<ParsedTask>> {
    const fallback = () => parseTaskText(text);
    if (!this.cloudReady()) return this.local(fallback(), this.skipNotice());

    const r = await this.cloud<{ task?: Record<string, unknown> }>('parse-task', { text, today: todayString() });
    if ('notice' in r) return this.local(fallback(), r.notice);

    const t = r.data.task;
    const priority = t?.['priorityCode'];
    const est = t?.['estimatedPomodoros'];
    const date = t?.['dueDate'];
    const time = t?.['dueTime'];
    if (
      !t ||
      !isString(t['title']) ||
      !t['title'].trim() ||
      (priority !== 'HIGH' && priority !== 'MEDIUM' && priority !== 'LOW') ||
      typeof est !== 'number' ||
      (date !== null && !isString(date)) ||
      (time !== null && !isString(time))
    ) {
      return this.local(fallback(), 'Cloud AI gave an unusable answer. Using the local helper instead.');
    }
    return {
      source: 'cloud',
      value: {
        title: t['title'].trim().slice(0, 255),
        priorityCode: priority,
        estimatedPomodoros: Math.min(20, Math.max(1, Math.round(est))),
        dueDate: date,
        dueTime: date ? time : null,
        dateStatus: date ? 'parsed' : 'none',
      },
    };
  }

  async deconstruct(title: string, description = ''): Promise<AiResult<string[]>> {
    const fallback = () => decomposeLocal(title, description);
    if (!this.cloudReady()) return this.local(fallback(), this.skipNotice());

    const r = await this.cloud<{ subtasks?: unknown }>('deconstruct', { title, description });
    if ('notice' in r) return this.local(fallback(), r.notice);
    const list = stringList(r.data.subtasks, 7);
    if (!list || list.length < 3) return this.local(fallback(), 'Cloud AI gave an unusable answer. Using the local helper instead.');
    return { value: list.map((s) => s.slice(0, 255)), source: 'cloud' };
  }

  async summarizeNote(title: string, content: string): Promise<AiResult<NoteSummary>> {
    const fallback = () => summarizeLocal(content);
    if (!this.cloudReady()) return this.local(fallback(), this.skipNotice());

    const r = await this.cloud<{ summary?: unknown; actionItems?: unknown }>('summarize-note', { title, content });
    if ('notice' in r) return this.local(fallback(), r.notice);
    const items = stringList(r.data.actionItems, 15);
    if (!isString(r.data.summary) || !r.data.summary.trim() || !items) {
      return this.local(fallback(), 'Cloud AI gave an unusable answer. Using the local helper instead.');
    }
    return { value: { summary: r.data.summary.trim().slice(0, 1500), actionItems: items }, source: 'cloud' };
  }

  async chat(message: string): Promise<AiResult<string>> {
    const ranked = rankTasks(this.tasks.all());
    const counts = { open: ranked.length, overdue: ranked.filter((r) => r.overdue).length };
    const fallback = () => localChatReply(message, counts);
    if (!this.cloudReady()) return this.local(fallback(), this.skipNotice());

    const context = {
      today: todayString(),
      tasks: ranked.slice(0, 10).map(({ task }) => ({
        title: task.title.slice(0, 255),
        priorityCode: task.priorityCode,
        dueDate: task.dueDate,
        statusCode: task.statusCode,
      })),
    };
    const r = await this.cloud<{ reply?: unknown }>('chat', { message, context });
    if ('notice' in r) return this.local(fallback(), r.notice);
    if (!isString(r.data.reply) || !r.data.reply.trim()) {
      return this.local(fallback(), 'Cloud AI gave an unusable answer. Using the local helper instead.');
    }
    return { value: r.data.reply.trim().slice(0, 2000), source: 'cloud' };
  }

  /** Deterministic and offline: no model involved. */
  recommend(): RankedTask[] {
    return rankTasks(this.tasks.all());
  }

  // ------------------------------------------------------------------------------------------ chat history
  private db() {
    const db = this.dbs.db();
    if (!db) throw new Error('Not signed in');
    return db;
  }

  async addMessage(message: Omit<AiMessage, 'id' | 'timestamp'>): Promise<AiMessage> {
    const db = this.db();
    const full: AiMessage = { ...message, id: newId(), timestamp: new Date().toISOString() };
    await db.aiMessages.add(full);
    const count = await db.aiMessages.count();
    if (count > MAX_STORED_MESSAGES) {
      const oldest = await db.aiMessages.orderBy('timestamp').limit(count - MAX_STORED_MESSAGES).primaryKeys();
      await db.aiMessages.bulkDelete(oldest);
    }
    return full;
  }

  async updateMessage(id: string, patch: Partial<AiMessage>): Promise<void> {
    await this.db().aiMessages.update(id, patch);
  }

  async clearHistory(): Promise<void> {
    await this.db().aiMessages.clear();
  }
}
