import { Injectable, computed, inject, signal } from '@angular/core';
import { completionRate, priorityBreakdown, streak, totals, trend, weeklyBuckets } from '../utils/analytics-calc';
import { todayString } from '../utils/dates';
import { NoteService } from './note.service';
import { PomodoroLogService } from './pomodoro-log.service';
import { TaskService } from './task.service';

/**
 * Dashboard metrics. Everything is computed in the browser from the local database through live signals, so
 * the numbers follow new sessions and tasks immediately and nothing is ever sent over the network.
 */
@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private readonly tasks = inject(TaskService);
  private readonly logs = inject(PomodoroLogService);
  private readonly notes = inject(NoteService);

  /** Local calendar day; call `refreshToday` periodically so the week rolls over at midnight. */
  readonly today = signal(todayString());

  readonly totals = computed(() => totals(this.logs.logs()));
  readonly completionRate = computed(() => completionRate(this.tasks.all()));
  /** The same population the completion rate uses: non-archived tasks. */
  readonly taskCounts = computed(() => {
    const live = this.tasks.all().filter((t) => !t.archived);
    return { done: live.filter((t) => t.statusCode === 'DONE').length, total: live.length };
  });
  readonly notesCount = this.notes.count;
  readonly week = computed(() => weeklyBuckets(this.logs.logs(), this.today()));
  readonly weekTotals = computed(() => ({
    pomodoros: this.week().reduce((n, d) => n + d.pomodoros, 0),
    minutes: this.week().reduce((n, d) => n + d.minutes, 0),
  }));
  /** The day with the most sessions this week (first one on ties), or null when the week is empty. */
  readonly peakDate = computed(() => {
    let best: { date: string; pomodoros: number } | null = null;
    for (const d of this.week()) if (d.pomodoros > (best?.pomodoros ?? 0)) best = d;
    return best?.date ?? null;
  });
  readonly priority = computed(() => priorityBreakdown(this.tasks.all()));
  readonly priorityTotal = computed(() => this.priority().reduce((n, p) => n + p.count, 0));
  readonly streak = computed(() => streak(this.logs.logs(), this.today()));
  readonly trend = computed(() => trend(this.logs.logs(), this.today()));

  refreshToday(): void {
    const now = todayString();
    if (now !== this.today()) this.today.set(now);
  }
}
