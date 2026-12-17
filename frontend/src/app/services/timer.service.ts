import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { PomodoroMode } from '../models/task.models';
import { AudioService } from './audio.service';
import { AuthService } from './auth.service';
import { PomodoroLogService } from './pomodoro-log.service';
import { TaskService } from './task.service';

export interface TimerSettings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  dailyGoal: number;
  muted: boolean;
}

export const DEFAULT_SETTINGS: TimerSettings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  dailyGoal: 8,
  muted: false,
};

export const SETTING_LIMITS = {
  focusMinutes: { min: 1, max: 120 },
  shortBreakMinutes: { min: 1, max: 30 },
  longBreakMinutes: { min: 1, max: 60 },
  dailyGoal: { min: 1, max: 24 },
} as const;

/** A Long Break follows every Nth completed Focus. */
export const FOCUS_BEFORE_LONG_BREAK = 4;

export const MODE_LABELS: Record<PomodoroMode, string> = {
  Focus: 'Focus',
  ShortBreak: 'Short Break',
  LongBreak: 'Long Break',
};

/**
 * What survives a reload or is shared with other tabs. The countdown is stored as an absolute end time
 * (not a tick counter), so throttled or sleeping tabs can never make it drift.
 */
interface PersistedTimer {
  mode: PomodoroMode;
  endsAt: number | null;
  pausedMs: number;
  boundTaskId: string | null;
  cycle: number;
}

const TICK_MS = 250;
const TITLE_PREFIX = /^\(\d\d:\d\d\) /;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n)));

export function sanitizeSettings(input: Partial<TimerSettings>, base: TimerSettings = DEFAULT_SETTINGS): TimerSettings {
  const L = SETTING_LIMITS;
  const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
  return {
    focusMinutes: clamp(num(input.focusMinutes, base.focusMinutes), L.focusMinutes.min, L.focusMinutes.max),
    shortBreakMinutes: clamp(num(input.shortBreakMinutes, base.shortBreakMinutes), L.shortBreakMinutes.min, L.shortBreakMinutes.max),
    longBreakMinutes: clamp(num(input.longBreakMinutes, base.longBreakMinutes), L.longBreakMinutes.min, L.longBreakMinutes.max),
    dailyGoal: clamp(num(input.dailyGoal, base.dailyGoal), L.dailyGoal.min, L.dailyGoal.max),
    muted: typeof input.muted === 'boolean' ? input.muted : base.muted,
  };
}

@Injectable({ providedIn: 'root' })
export class TimerService {
  private readonly auth = inject(AuthService);
  private readonly tasks = inject(TaskService);
  private readonly logs = inject(PomodoroLogService);
  private readonly audio = inject(AudioService);

  private userId: string | null = null;
  private ticker: ReturnType<typeof setInterval> | null = null;

  readonly settings = signal<TimerSettings>(DEFAULT_SETTINGS);
  readonly mode = signal<PomodoroMode>('Focus');
  readonly boundTaskId = signal<string | null>(null);
  /** Completed Focus sessions since the last Long Break. */
  readonly cycle = signal(0);

  private readonly endsAt = signal<number | null>(null);
  private readonly pausedMs = signal(DEFAULT_SETTINGS.focusMinutes * 60_000);
  private readonly nowMs = signal(Date.now());

  readonly isRunning = computed(() => this.endsAt() !== null);
  readonly totalMs = computed(() => this.durationMs(this.mode()));
  readonly remainingMs = computed(() => {
    const end = this.endsAt();
    return end === null ? this.pausedMs() : Math.max(0, end - this.nowMs());
  });
  /** 0 at the start of an interval, 1 when it ends. */
  readonly progress = computed(() => {
    const total = this.totalMs();
    return total ? Math.min(1, Math.max(0, 1 - this.remainingMs() / total)) : 0;
  });
  readonly formatted = computed(() => {
    const secs = Math.ceil(this.remainingMs() / 1000);
    return `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
  });
  readonly modeLabel = computed(() => MODE_LABELS[this.mode()]);
  readonly boundTask = computed(() => this.tasks.byId(this.boundTaskId()));
  readonly todayCount = this.logs.todayCount;

  /** Set when an interval ends; the UI can show a one-off message. */
  readonly lastCompleted = signal<{ mode: PomodoroMode; at: number } | null>(null);

  constructor() {
    effect(() => {
      const id = this.auth.currentUser()?.id ?? null;
      untracked(() => this.switchUser(id));
    });
    if (typeof window !== 'undefined') {
      const onStorage = (e: StorageEvent) => {
        if (this.userId && (e.key === this.stateKey(this.userId) || e.key === this.settingsKey(this.userId))) {
          untracked(() => this.loadFromStorage(false));
        }
      };
      window.addEventListener('storage', onStorage);
      inject(DestroyRef).onDestroy(() => {
        window.removeEventListener('storage', onStorage);
        this.stopTicker();
      });
    }
  }

  // ------------------------------------------------------------------ controls

  async start(): Promise<void> {
    if (this.isRunning()) return;
    void this.audio.unlock(); // inside a user gesture, so the browser allows audio later
    let remaining = this.pausedMs();
    if (remaining <= 0) remaining = this.durationMs(this.mode());
    const now = Date.now();
    this.nowMs.set(now);
    this.endsAt.set(now + remaining);
    this.persist();
    this.startTicker();
    this.updateTitle();
    const id = this.boundTaskId();
    if (this.mode() === 'Focus' && id) await this.tasks.markStarted(id);
  }

  pause(): void {
    if (!this.isRunning()) return;
    this.pausedMs.set(this.remainingMs());
    this.endsAt.set(null);
    this.stopTicker();
    this.persist();
    this.updateTitle();
  }

  toggle(): Promise<void> | void {
    return this.isRunning() ? this.pause() : this.start();
  }

  reset(): void {
    this.stopTicker();
    this.endsAt.set(null);
    this.pausedMs.set(this.durationMs(this.mode()));
    this.persist();
    this.updateTitle();
  }

  setMode(mode: PomodoroMode): void {
    this.stopTicker();
    this.endsAt.set(null);
    this.mode.set(mode);
    this.pausedMs.set(this.durationMs(mode));
    this.persist();
    this.updateTitle();
  }

  /** Jumps to the next interval without crediting the current one. */
  skip(): void {
    this.setMode(this.mode() === 'Focus' ? 'ShortBreak' : 'Focus');
  }

  bindTask(id: string | null): void {
    this.boundTaskId.set(id);
    this.persist();
  }

  updateSettings(patch: Partial<TimerSettings>): void {
    const before = this.settings();
    const next = sanitizeSettings(patch, before);
    this.settings.set(next);
    // An untouched, idle interval picks up its new length straight away.
    if (!this.isRunning() && this.pausedMs() === this.durationMsFor(this.mode(), before)) {
      this.pausedMs.set(this.durationMs(this.mode()));
    }
    this.persistSettings();
    this.persist();
  }

  // ------------------------------------------------------------------ internals

  private durationMsFor(mode: PomodoroMode, s: TimerSettings): number {
    const minutes = mode === 'Focus' ? s.focusMinutes : mode === 'ShortBreak' ? s.shortBreakMinutes : s.longBreakMinutes;
    return minutes * 60_000;
  }

  private durationMs(mode: PomodoroMode): number {
    return this.durationMsFor(mode, this.settings());
  }

  private startTicker(): void {
    if (this.ticker) return;
    this.ticker = setInterval(() => this.tick(), TICK_MS);
  }

  private stopTicker(): void {
    if (this.ticker) clearInterval(this.ticker);
    this.ticker = null;
  }

  /** Remaining time is always recomputed from the clock, so a throttled tab catches up in one step. */
  private tick(): void {
    this.nowMs.set(Date.now());
    if (this.endsAt() === null) return;
    if (this.remainingMs() <= 0) void this.complete(true);
    else this.updateTitle();
  }

  private async complete(announce: boolean): Promise<void> {
    const ended = this.endsAt();
    this.stopTicker();

    // Another tab may already have finished this exact interval: adopt its result instead of crediting twice.
    const stored = this.readStored();
    if (stored && stored.endsAt !== ended) {
      this.applyStored(stored);
      this.updateTitle();
      return;
    }

    const finished = this.mode();
    const boundId = this.boundTaskId();
    const minutes = this.durationMs(finished) / 60_000;

    let cycle = this.cycle();
    let next: PomodoroMode;
    if (finished === 'Focus') {
      cycle += 1;
      next = cycle % FOCUS_BEFORE_LONG_BREAK === 0 ? 'LongBreak' : 'ShortBreak';
    } else {
      if (finished === 'LongBreak') cycle = 0;
      next = 'Focus';
    }

    // Write the new state first so concurrent tabs see this interval as already handled.
    this.endsAt.set(null);
    this.mode.set(next);
    this.cycle.set(cycle);
    this.pausedMs.set(this.durationMs(next));
    this.persist();
    this.lastCompleted.set({ mode: finished, at: Date.now() });

    if (finished === 'Focus') {
      await this.logs.add({ taskId: boundId, durationMinutes: minutes, mode: 'Focus' });
      if (boundId) await this.tasks.addPomodoro(boundId);
    }
    this.updateTitle();
    if (announce) await this.announce(finished);
  }

  private async announce(finished: PomodoroMode): Promise<void> {
    let sounded = false;
    if (!this.settings().muted) sounded = await this.audio.chime();

    const message = finished === 'Focus' ? 'Focus session complete. Time for a break.' : 'Break over. Ready to focus?';
    const hidden = typeof document !== 'undefined' && document.hidden;
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && (hidden || !sounded)) {
      try {
        new Notification('Aether', { body: message });
      } catch {
        // some browsers only allow notifications from a service worker
      }
    }
    if (!sounded && typeof document !== 'undefined') this.flashTitle(message);
  }

  private flashTitle(message: string): void {
    const original = document.title.replace(TITLE_PREFIX, '');
    document.title = `🔔 ${message}`;
    const restore = () => {
      if (document.title.startsWith('🔔')) document.title = original;
      window.removeEventListener('focus', restore);
    };
    window.addEventListener('focus', restore);
    setTimeout(restore, 15_000);
  }

  private updateTitle(): void {
    if (typeof document === 'undefined') return;
    const base = document.title.replace(TITLE_PREFIX, '');
    document.title = this.isRunning() ? `(${this.formatted()}) ${base}` : base;
  }

  // ------------------------------------------------------------------ persistence

  private stateKey = (id: string) => `aether-timer:${id}`;
  private settingsKey = (id: string) => `aether-timer-settings:${id}`;

  private switchUser(id: string | null): void {
    this.stopTicker();
    this.userId = id;
    if (!id) {
      this.settings.set(DEFAULT_SETTINGS);
      this.endsAt.set(null);
      this.mode.set('Focus');
      this.boundTaskId.set(null);
      this.cycle.set(0);
      this.pausedMs.set(DEFAULT_SETTINGS.focusMinutes * 60_000);
      this.updateTitle();
      return;
    }
    this.loadFromStorage(true);
  }

  private loadFromStorage(fresh: boolean): void {
    if (!this.userId) return;
    try {
      const raw = localStorage.getItem(this.settingsKey(this.userId));
      this.settings.set(raw ? sanitizeSettings(JSON.parse(raw) as Partial<TimerSettings>) : DEFAULT_SETTINGS);
    } catch {
      this.settings.set(DEFAULT_SETTINGS);
    }
    const stored = this.readStored();
    if (!stored) {
      this.mode.set('Focus');
      this.endsAt.set(null);
      this.cycle.set(0);
      this.pausedMs.set(this.durationMs('Focus'));
      return;
    }
    this.applyStored(stored);

    // The interval ended while no tab was open: credit it exactly once, quietly.
    if (fresh && stored.endsAt !== null && stored.endsAt <= Date.now()) {
      this.nowMs.set(Date.now());
      void this.complete(false);
    }
  }

  private applyStored(s: PersistedTimer): void {
    this.mode.set(s.mode);
    this.boundTaskId.set(s.boundTaskId);
    this.cycle.set(s.cycle);
    this.pausedMs.set(s.pausedMs);
    this.endsAt.set(s.endsAt);
    this.nowMs.set(Date.now());
    if (s.endsAt !== null) this.startTicker();
    else this.stopTicker();
  }

  private readStored(): PersistedTimer | null {
    if (!this.userId) return null;
    try {
      const raw = localStorage.getItem(this.stateKey(this.userId));
      if (!raw) return null;
      const p = JSON.parse(raw) as Partial<PersistedTimer>;
      const modes: PomodoroMode[] = ['Focus', 'ShortBreak', 'LongBreak'];
      if (!p.mode || !modes.includes(p.mode)) return null;
      return {
        mode: p.mode,
        endsAt: typeof p.endsAt === 'number' ? p.endsAt : null,
        pausedMs: typeof p.pausedMs === 'number' && p.pausedMs >= 0 ? p.pausedMs : this.durationMs(p.mode),
        boundTaskId: typeof p.boundTaskId === 'string' ? p.boundTaskId : null,
        cycle: typeof p.cycle === 'number' && p.cycle >= 0 ? p.cycle : 0,
      };
    } catch {
      return null;
    }
  }

  private persist(): void {
    if (!this.userId) return;
    const state: PersistedTimer = {
      mode: this.mode(),
      endsAt: this.endsAt(),
      pausedMs: this.pausedMs(),
      boundTaskId: this.boundTaskId(),
      cycle: this.cycle(),
    };
    try {
      localStorage.setItem(this.stateKey(this.userId), JSON.stringify(state));
    } catch {
      // storage unavailable: the timer still works for this tab
    }
  }

  private persistSettings(): void {
    if (!this.userId) return;
    try {
      localStorage.setItem(this.settingsKey(this.userId), JSON.stringify(this.settings()));
    } catch {
      // ignore
    }
  }
}
