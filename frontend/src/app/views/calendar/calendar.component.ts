import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { ConfirmDialogComponent } from '../../components/confirm-dialog.component';
import { PageHeaderComponent } from '../../components/page-header.component';
import { IconComponent } from '../../components/icon.component';
import { Task } from '../../models/task.models';
import { SearchService } from '../../services/search.service';
import { TaskService } from '../../services/task.service';
import { ToastService } from '../../services/toast.service';
import { addMonths, calendarBounds, clampDate, dayTitle, monthTitle, weekTitle } from '../../utils/calendar-dates';
import { addDays, todayString } from '../../utils/dates';
import { TaskDrawerComponent } from '../kanban/task-drawer.component';
import { groupByDate } from './calendar-data';
import { DayViewComponent } from './day-view.component';
import { MonthGridComponent } from './month-grid.component';
import { WeekViewComponent } from './week-view.component';

type View = 'month' | 'week' | 'day';
const VIEW_KEY = 'aether-calendar-view';
const VIEWS: { code: View; label: string }[] = [
  { code: 'month', label: 'Month' },
  { code: 'week', label: 'Week' },
  { code: 'day', label: 'Day' },
];

function readView(): View {
  try {
    const v = localStorage.getItem(VIEW_KEY);
    if (v === 'month' || v === 'week' || v === 'day') return v;
  } catch {
    // ignore
  }
  return 'month';
}

@Component({
  selector: 'app-calendar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MonthGridComponent, WeekViewComponent, DayViewComponent, TaskDrawerComponent, ConfirmDialogComponent, IconComponent, PageHeaderComponent],
  template: `
    <app-page-header title="Schedule" subtitle="Deadlines at a glance" />

    <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-2">
        <button type="button" class="icon-btn border border-card bg-surface shadow-soft-sm" aria-label="Previous" [disabled]="!canPrev()" (click)="step(-1)">
          <app-icon name="chevronLeft" />
        </button>
        <button type="button" class="icon-btn border border-card bg-surface shadow-soft-sm" aria-label="Next" [disabled]="!canNext()" (click)="step(1)">
          <app-icon name="chevronRight" />
        </button>
        <button type="button" class="btn-ghost !py-2" (click)="goToday()">Today</button>
        <h2 class="ml-1 font-display text-xl font-bold tracking-tight md:text-2xl" aria-live="polite">{{ title() }}</h2>
      </div>
      <div class="segmented" role="group" aria-label="Calendar view">
        @for (v of views; track v.code) {
          <button type="button" [attr.aria-pressed]="view() === v.code" (click)="setView(v.code)">{{ v.label }}</button>
        }
      </div>
    </div>

    @switch (view()) {
      @case ('month') {
        <app-month-grid
          [anchor]="anchor()"
          [today]="today()"
          [byDate]="byDate()"
          [bounds]="bounds()"
          (anchorChange)="anchor.set($event)"
          (openDay)="openDay($event)"
          (openTask)="openTask($event)"
        />
      }
      @case ('week') {
        <app-week-view [anchor]="anchor()" [today]="today()" [byDate]="byDate()" (openDay)="openDay($event)" (openTask)="openTask($event)" />
      }
      @case ('day') {
        <app-day-view [date]="anchor()" [byDate]="byDate()" (openTask)="openTask($event)" (addTask)="addTask($event)" />
      }
    }

    @if (search.query().trim()) {
      <p class="mt-3 text-sm text-muted" role="status">
        Filtering by “{{ search.query() }}”.
        <button type="button" class="font-semibold text-link underline underline-offset-2" (click)="search.clear()">Clear</button>
      </p>
    }

    @if (drawer(); as d) {
      <app-task-drawer [taskId]="d.taskId" [initialDueDate]="d.dueDate" (close)="drawer.set(null)" (requestDelete)="requestDelete($event)" />
    }

    @if (deleteTarget(); as t) {
      <app-confirm-dialog
        title="Delete this task?"
        [message]="'“' + t.title + '” and its subtasks will be removed. You can undo this right after.'"
        confirmLabel="Delete"
        [danger]="true"
        (confirm)="confirmDelete()"
        (cancel)="deleteTarget.set(null)"
      />
    }
  `,
})
export class CalendarComponent {
  private readonly tasks = inject(TaskService);
  protected readonly search = inject(SearchService);
  private readonly toast = inject(ToastService);

  protected readonly views = VIEWS;
  protected readonly view = signal<View>(readView());
  protected readonly today = signal(todayString());
  protected readonly anchor = signal(todayString());
  protected readonly drawer = signal<{ taskId: string | null; dueDate: string } | null>(null);
  protected readonly deleteTarget = signal<Task | null>(null);

  protected readonly bounds = computed(() => calendarBounds(this.today()));
  protected readonly byDate = computed(() => groupByDate(this.tasks.all(), this.search.query()));

  protected readonly title = computed(() => {
    const a = this.anchor();
    switch (this.view()) {
      case 'month':
        return monthTitle(a);
      case 'week':
        return weekTitle(a);
      default:
        return dayTitle(a);
    }
  });

  protected readonly canPrev = computed(() => this.target(-1) >= this.bounds().min);
  protected readonly canNext = computed(() => this.target(1) <= this.bounds().max);

  constructor() {
    // Keep "today" correct if the page stays open past midnight.
    const timer = setInterval(() => this.today.set(todayString()), 60_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  private target(direction: -1 | 1): string {
    const a = this.anchor();
    switch (this.view()) {
      case 'month':
        return addMonths(a, direction);
      case 'week':
        return addDays(a, 7 * direction);
      default:
        return addDays(a, direction);
    }
  }

  protected step(direction: -1 | 1): void {
    const { min, max } = this.bounds();
    this.anchor.set(clampDate(this.target(direction), min, max));
  }

  protected goToday(): void {
    this.anchor.set(this.today());
  }

  /** Switching views keeps the selected date. */
  protected setView(view: View): void {
    this.view.set(view);
    try {
      localStorage.setItem(VIEW_KEY, view);
    } catch {
      // ignore
    }
  }

  protected openDay(date: string): void {
    this.anchor.set(date);
    this.setView('day');
  }

  protected openTask(id: string): void {
    this.drawer.set({ taskId: id, dueDate: '' });
  }

  protected addTask(date: string): void {
    this.drawer.set({ taskId: null, dueDate: date });
  }

  protected requestDelete(id: string): void {
    this.deleteTarget.set(this.tasks.byId(id) ?? null);
  }

  protected async confirmDelete(): Promise<void> {
    const task = this.deleteTarget();
    this.deleteTarget.set(null);
    if (!task) return;
    await this.tasks.delete(task.id);
    if (this.drawer()?.taskId === task.id) this.drawer.set(null);
    this.toast.show('Task deleted', { actionLabel: 'Undo', action: () => void this.tasks.restoreDeleted(task.id) });
  }
}
