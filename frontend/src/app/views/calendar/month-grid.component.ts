import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  untracked,
} from '@angular/core';
import { dayTitle, isSameMonth, longWeekday, monthGrid, monthTitle, moveFocusedDate, shortWeekday, weekDates, dayOfMonth } from '../../utils/calendar-dates';
import { Task } from '../../models/task.models';
import { CalendarItemComponent } from './calendar-item.component';

const MAX_CHIPS = 3;

@Component({
  selector: 'app-month-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CalendarItemComponent],
  host: { class: 'block' },
  template: `
    <div role="grid" [attr.aria-label]="gridLabel()" class="overflow-hidden rounded-2xl border border-card bg-surface shadow-soft-sm">
      <div role="row" class="grid grid-cols-7 border-b border-card bg-surface-inset">
        @for (d of headerDays(); track d) {
          <div role="columnheader" class="px-2 py-2 text-center text-xs font-semibold uppercase tracking-wide text-muted">
            <abbr [attr.title]="long(d)" class="no-underline">{{ short(d) }}</abbr>
          </div>
        }
      </div>
      @for (week of weeks(); track week[0]) {
        <div role="row" class="grid grid-cols-7">
          @for (d of week; track d) {
            <div
              role="gridcell"
              class="month-cell"
              [class.outside]="!inMonth(d)"
              [class.today]="d === today()"
              [attr.data-date]="d"
              [attr.tabindex]="d === anchor() ? 0 : -1"
              [attr.aria-current]="d === today() ? 'date' : null"
              [attr.aria-selected]="d === anchor()"
              [attr.aria-disabled]="isDisabled(d) ? 'true' : null"
              [attr.aria-label]="cellLabel(d)"
              (keydown)="onKeydown($event, d)"
              (click)="activate(d)"
            >
              <span class="day-number" aria-hidden="true">{{ num(d) }}</span>
              <div class="mt-1 flex flex-col gap-1">
                @for (t of chips(d); track t.id) {
                  <app-calendar-item [task]="t" (open)="openTask.emit($event)" />
                }
                @if (extra(d) > 0) {
                  <button type="button" class="more-link" tabindex="-1" (click)="openDay.emit(d); $event.stopPropagation()">+{{ extra(d) }} more</button>
                }
              </div>
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .month-cell {
      min-height: 6.5rem;
      border-right: 1px solid var(--border-card);
      border-bottom: 1px solid var(--border-card);
      padding: 0.4rem;
      cursor: pointer;
      min-width: 0;
    }
    .month-cell:nth-child(7n) {
      border-right: 0;
    }
    .month-cell:hover {
      background: var(--surface-inset);
    }
    .month-cell.outside .day-number {
      color: var(--text-muted);
      opacity: 0.7;
    }
    .month-cell[aria-selected='true'] {
      outline: 2px solid var(--focus-ring);
      outline-offset: -2px;
    }
    .month-cell[aria-disabled='true'] {
      cursor: not-allowed;
      opacity: 0.45;
    }
    .day-number {
      display: inline-flex;
      height: 1.6rem;
      min-width: 1.6rem;
      align-items: center;
      justify-content: center;
      border-radius: 9999px;
      font-size: 0.8125rem;
      font-weight: 600;
    }
    .month-cell.today .day-number {
      background: var(--nav-active-bg);
      color: var(--nav-active-fg);
      box-shadow: var(--shadow-sm);
    }
    .more-link {
      border-radius: 0.5rem;
      padding: 0.1rem 0.4rem;
      text-align: left;
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--link);
      text-decoration: underline;
      text-underline-offset: 2px;
    }
    @media (max-width: 640px) {
      .month-cell { min-height: 4.5rem; padding: 0.25rem; }
    }
  `,
})
export class MonthGridComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  /** The selected day. It is also the one grid cell in the tab order. */
  readonly anchor = input.required<string>();
  readonly today = input.required<string>();
  readonly byDate = input.required<Map<string, Task[]>>();
  readonly bounds = input.required<{ min: string; max: string }>();

  readonly anchorChange = output<string>();
  readonly openDay = output<string>();
  readonly openTask = output<string>();

  protected readonly cells = computed(() => monthGrid(this.anchor()));
  protected readonly weeks = computed(() => Array.from({ length: 6 }, (_, i) => this.cells().slice(i * 7, i * 7 + 7)));
  protected readonly headerDays = computed(() => weekDates(this.anchor()));
  protected readonly gridLabel = computed(() => `${monthTitle(this.anchor())} calendar`);

  private focusAfterRender = false;

  constructor() {
    effect(() => {
      this.anchor();
      if (!this.focusAfterRender) return;
      this.focusAfterRender = false;
      afterNextRender(() => this.focusCell(untracked(this.anchor)), { injector: this.injector });
    });
  }

  protected short = shortWeekday;
  protected long = longWeekday;
  protected num = dayOfMonth;
  protected inMonth = (d: string) => isSameMonth(d, this.anchor());
  protected isDisabled = (d: string) => d < this.bounds().min || d > this.bounds().max;

  protected chips(d: string): Task[] {
    return (this.byDate().get(d) ?? []).slice(0, MAX_CHIPS);
  }

  protected extra(d: string): number {
    return Math.max(0, (this.byDate().get(d)?.length ?? 0) - MAX_CHIPS);
  }

  protected cellLabel(d: string): string {
    const n = this.byDate().get(d)?.length ?? 0;
    return `${dayTitle(d)}, ${n === 0 ? 'no tasks' : n === 1 ? '1 task' : `${n} tasks`}`;
  }

  protected activate(d: string): void {
    if (this.isDisabled(d)) return;
    this.openDay.emit(d);
  }

  protected onKeydown(event: KeyboardEvent, d: string): void {
    if (event.target !== event.currentTarget) return; // keys inside chips keep their own meaning
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.activate(d);
      return;
    }
    const next = moveFocusedDate(d, event.key);
    if (!next) return;
    event.preventDefault();
    const { min, max } = this.bounds();
    const clamped = next < min ? min : next > max ? max : next;
    if (clamped === d) return;
    this.focusAfterRender = true;
    this.anchorChange.emit(clamped);
    // Same-month moves do not re-render the cells, so focus right away as well.
    if (isSameMonth(clamped, this.anchor())) this.focusCell(clamped);
  }

  private focusCell(date: string): void {
    this.host.nativeElement.querySelector<HTMLElement>(`[data-date="${date}"]`)?.focus();
  }
}
