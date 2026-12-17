import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DayBucket } from '../../utils/analytics-calc';
import { dayOfMonth, longWeekday, shortWeekday } from '../../utils/calendar-dates';

const hours = (minutes: number) => `${Math.round((minutes / 60) * 10) / 10} h`;

@Component({
  selector: 'app-weekly-activity-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  host: { class: 'bento-card block p-5 md:p-6' },
  template: `
    <div class="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h3 id="weekly-title" class="font-display text-lg font-bold tracking-tight">This week</h3>
        <p class="text-sm text-muted">{{ summary() }}</p>
      </div>
      <button type="button" class="btn-ghost !px-3 !py-1.5 text-xs" [attr.aria-pressed]="tableMode()" (click)="tableMode.set(!tableMode())">
        {{ tableMode() ? 'View as chart' : 'View as table' }}
      </button>
    </div>

    @if (tableMode()) {
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <caption class="sr-only">Focus sessions per day this week</caption>
          <thead>
            <tr class="border-b border-card text-left">
              <th scope="col" class="py-2 pr-4 font-semibold">Day</th>
              <th scope="col" class="py-2 pr-4 font-semibold">Pomodoros</th>
              <th scope="col" class="py-2 font-semibold">Focus time</th>
            </tr>
          </thead>
          <tbody>
            @for (d of buckets(); track d.date) {
              <tr class="border-b border-card/50">
                <th scope="row" class="py-2 pr-4 text-left font-medium">{{ dayName(d.date) }}@if (d.date === today()) { <span class="text-muted"> (today)</span> }</th>
                <td class="py-2 pr-4 font-mono">{{ d.pomodoros }}</td>
                <td class="py-2 font-mono">{{ hoursText(d.minutes) }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    } @else {
      <figure class="relative">
        <div
          class="rounded-2xl bg-surface-inset p-4 pt-8 shadow-soft-inset"
          role="group"
          aria-labelledby="weekly-title"
        >
          <div class="grid grid-cols-7 items-end gap-2 sm:gap-3">
            @for (d of buckets(); track d.date) {
              <div
                class="group relative flex h-44 flex-col items-center justify-end gap-1 rounded-lg outline-offset-4"
                role="img"
                tabindex="0"
                [attr.aria-label]="label(d)"
                (pointerenter)="active.set(d.date)"
                (pointerleave)="active.set(null)"
                (focus)="active.set(d.date)"
                (blur)="active.set(null)"
                (keydown.escape)="active.set(null)"
              >
                @if (active() === d.date) {
                  <div class="tip" aria-hidden="true">
                    <strong>{{ dayName(d.date) }}</strong>
                    <span>{{ d.pomodoros }} {{ d.pomodoros === 1 ? 'Pomodoro' : 'Pomodoros' }}</span>
                    <span>{{ hoursText(d.minutes) }} focus</span>
                  </div>
                }
                <span class="font-mono text-xs font-semibold" aria-hidden="true">{{ d.pomodoros || '' }}</span>
                <div
                  class="w-full max-w-10 rounded-t-lg bg-abyssal transition-all duration-300"
                  [style.height.%]="barHeight(d)"
                  aria-hidden="true"
                ></div>
              </div>
            }
          </div>
          <div class="mt-2 grid grid-cols-7 gap-2 sm:gap-3" aria-hidden="true">
            @for (d of buckets(); track d.date) {
              <div class="flex flex-col items-center text-xs" [class.font-bold]="d.date === today()" [class.text-muted]="d.date !== today()">
                <span>{{ short(d.date) }}</span>
                <span class="font-mono">{{ num(d.date) }}</span>
                @if (d.date === today()) {
                  <span class="mt-0.5 h-1 w-4 rounded-full bg-abyssal dark:bg-mint"></span>
                } @else if (d.date === peakDate()) {
                  <span class="mt-0.5 text-[0.7rem] font-semibold">Peak</span>
                }
              </div>
            }
          </div>
        </div>

        @if (isEmpty()) {
          <figcaption class="mt-3 text-sm text-muted">
            No focus sessions this week yet.
            <a routerLink="/pomodoro" class="font-semibold text-link underline underline-offset-2">Start a focus session</a>
          </figcaption>
        }
      </figure>
    }
  `,
  styles: `
    .tip {
      position: absolute;
      bottom: calc(100% + 0.25rem);
      left: 50%;
      z-index: 10;
      display: flex;
      min-width: 8rem;
      transform: translateX(-50%);
      flex-direction: column;
      gap: 0.1rem;
      border-radius: 0.75rem;
      border: 1px solid var(--border-card);
      background: var(--surface);
      padding: 0.5rem 0.75rem;
      font-size: 0.75rem;
      white-space: nowrap;
      box-shadow: var(--shadow-md);
      pointer-events: none;
    }
  `,
})
export class WeeklyActivityChartComponent {
  readonly buckets = input.required<DayBucket[]>();
  readonly today = input.required<string>();
  readonly peakDate = input<string | null>(null);

  protected readonly active = signal<string | null>(null);
  protected readonly tableMode = signal(false);

  protected readonly max = computed(() => Math.max(1, ...this.buckets().map((b) => b.pomodoros)));
  protected readonly total = computed(() => this.buckets().reduce((n, b) => n + b.pomodoros, 0));
  protected readonly minutes = computed(() => this.buckets().reduce((n, b) => n + b.minutes, 0));
  protected readonly isEmpty = computed(() => this.total() === 0);
  protected readonly summary = computed(() =>
    this.isEmpty()
      ? 'Monday to Sunday'
      : `${this.total()} ${this.total() === 1 ? 'Pomodoro' : 'Pomodoros'} · ${hours(this.minutes())} focus`,
  );

  protected short = shortWeekday;
  protected num = dayOfMonth;
  protected hoursText = hours;
  protected dayName = (date: string) => `${longWeekday(date)} ${dayOfMonth(date)}`;

  /** Bars scale to the busiest day; a day with sessions always shows at least a small stub. */
  protected barHeight(d: DayBucket): number {
    if (d.pomodoros === 0) return 2;
    return Math.max(8, (d.pomodoros / this.max()) * 78);
  }

  protected label(d: DayBucket): string {
    const today = d.date === this.today() ? ' (today)' : '';
    const peak = d.date === this.peakDate() ? ', the busiest day' : '';
    return `${this.dayName(d.date)}${today}: ${d.pomodoros} ${d.pomodoros === 1 ? 'Pomodoro' : 'Pomodoros'}, ${hours(d.minutes)} of focus${peak}`;
  }
}
