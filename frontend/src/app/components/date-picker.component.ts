import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  addMonths,
  calendarBounds,
  clampDate,
  dayOfMonth,
  dayTitle,
  isSameMonth,
  monthGrid,
  monthTitle,
  moveFocusedDate,
  nextMonday,
  shortWeekday,
  weekDates,
} from '../utils/calendar-dates';
import { addDays, isValidDateString, parseDateString, todayString } from '../utils/dates';
import { IconComponent } from './icon.component';

/**
 * A Soft UI date picker: a button that opens a month grid with keyboard support (arrow keys, Home/End,
 * PageUp/PageDown, Esc) and shortcuts for Today, Tomorrow and Next Monday. On touch devices it renders the
 * browser's own date input instead, which is usually a better experience there.
 * The value is a `YYYY-MM-DD` string, or an empty string for "no date".
 */
@Component({
  selector: 'app-date-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  host: {
    class: 'relative block',
    '(document:click)': 'onDocumentClick($event)',
    '(keydown.escape)': 'onEscape($event)',
    '(focusout)': 'onFocusOut($event)',
  },
  template: `
    @if (coarse) {
      <input type="date" class="field-input" [id]="inputId()" [value]="date()" [attr.aria-label]="ariaLabel()" (change)="dateChange.emit($any($event.target).value)" />
    } @else {
      <button
        #trigger
        type="button"
        class="field-input flex items-center justify-between gap-2 text-left"
        [id]="inputId()"
        aria-haspopup="dialog"
        [attr.aria-expanded]="open()"
        [attr.aria-label]="ariaLabel() + (date() ? ': ' + display() : ': none')"
        (click)="toggle()"
      >
        <span [class.text-muted]="!date()">{{ display() }}</span>
        <app-icon name="calendarSmall" [size]="16" />
      </button>

      @if (open()) {
        <div role="dialog" aria-label="Choose a date" class="menu-panel absolute left-0 top-full z-50 mt-1 w-72 p-3">
          <div class="mb-2 flex items-center justify-between gap-2">
            <button type="button" class="icon-btn h-8 w-8" aria-label="Previous month" [disabled]="!canPrev()" (click)="shiftMonth(-1)">
              <app-icon name="chevronLeft" [size]="16" />
            </button>
            <span class="text-sm font-semibold" aria-live="polite">{{ title() }}</span>
            <button type="button" class="icon-btn h-8 w-8" aria-label="Next month" [disabled]="!canNext()" (click)="shiftMonth(1)">
              <app-icon name="chevronRight" [size]="16" />
            </button>
          </div>

          <div role="grid" [attr.aria-label]="title()">
            <div role="row" class="grid grid-cols-7">
              @for (d of headerDays(); track d) {
                <span role="columnheader" class="py-1 text-center text-xs font-semibold text-muted">{{ short(d).slice(0, 2) }}</span>
              }
            </div>
            @for (week of weeks(); track week[0]) {
              <div role="row" class="grid grid-cols-7">
                @for (d of week; track d) {
                  <button
                    type="button"
                    role="gridcell"
                    class="pick-day"
                    [class.outside]="!inMonth(d)"
                    [class.today]="d === today"
                    [attr.data-date]="d"
                    [attr.tabindex]="d === focusDate() ? 0 : -1"
                    [attr.aria-selected]="d === date()"
                    [attr.aria-current]="d === today ? 'date' : null"
                    [attr.aria-label]="dayTitle(d)"
                    [disabled]="isDisabled(d)"
                    (click)="pick(d)"
                    (keydown)="onDayKeydown($event, d)"
                  >{{ num(d) }}</button>
                }
              </div>
            }
          </div>

          <div class="mt-3 flex flex-wrap gap-1.5 border-t border-card pt-3">
            <button type="button" class="btn-ghost !px-2.5 !py-1 text-xs" (click)="pick(today)">Today</button>
            <button type="button" class="btn-ghost !px-2.5 !py-1 text-xs" (click)="pick(tomorrow)">Tomorrow</button>
            <button type="button" class="btn-ghost !px-2.5 !py-1 text-xs" (click)="pick(upcomingMonday)">Next Monday</button>
            @if (date()) {
              <button type="button" class="btn-ghost !px-2.5 !py-1 text-xs" (click)="clear()">Clear</button>
            }
          </div>
        </div>
      }
    }
  `,
  styles: `
    .pick-day {
      height: 2.1rem;
      border-radius: 0.6rem;
      font-size: 0.8125rem;
      font-weight: 500;
      color: var(--primary);
      transition: background-color 120ms ease;
    }
    .pick-day:hover:not(:disabled) {
      background: var(--surface-inset);
    }
    .pick-day.outside {
      color: var(--text-muted);
      opacity: 0.75;
    }
    .pick-day.today {
      border: 1px solid var(--focus-ring);
    }
    .pick-day[aria-selected='true'] {
      background: var(--nav-active-bg);
      color: var(--nav-active-fg);
      font-weight: 700;
    }
    .pick-day:disabled {
      opacity: 0.35;
      cursor: not-allowed;
    }
  `,
})
export class DatePickerComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  readonly inputId = input('date-picker');
  readonly date = input('');
  readonly ariaLabel = input('Date');
  readonly dateChange = output<string>();

  protected readonly coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  protected readonly open = signal(false);
  protected readonly viewDate = signal(todayString());
  protected readonly focusDate = signal(todayString());

  protected readonly today = todayString();
  protected readonly tomorrow = addDays(this.today, 1);
  protected readonly upcomingMonday = nextMonday(this.today);
  private readonly bounds = calendarBounds(this.today);

  protected readonly title = computed(() => monthTitle(this.viewDate()));
  protected readonly weeks = computed(() => {
    const cells = monthGrid(this.viewDate());
    return Array.from({ length: 6 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  });
  protected readonly headerDays = computed(() => weekDates(this.viewDate()));
  protected readonly canPrev = computed(() => addMonths(this.viewDate(), -1) >= this.bounds.min);
  protected readonly canNext = computed(() => addMonths(this.viewDate(), 1) <= this.bounds.max);
  protected readonly display = computed(() => {
    const d = this.date();
    if (!d || !isValidDateString(d)) return 'No date';
    return parseDateString(d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  });

  protected short = shortWeekday;
  protected num = dayOfMonth;
  protected dayTitle = dayTitle;
  protected inMonth = (d: string) => isSameMonth(d, this.viewDate());
  protected isDisabled = (d: string) => d < this.bounds.min || d > this.bounds.max;

  protected toggle(): void {
    if (this.open()) {
      this.close(true);
      return;
    }
    const start = this.date() && isValidDateString(this.date()) ? this.date() : this.today;
    const clamped = clampDate(start, this.bounds.min, this.bounds.max);
    this.viewDate.set(clamped);
    this.focusDate.set(clamped);
    this.open.set(true);
    this.focusAfterRender();
  }

  protected close(restoreFocus: boolean): void {
    if (!this.open()) return;
    this.open.set(false);
    if (restoreFocus) afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>('button[aria-haspopup]')?.focus(), { injector: this.injector });
  }

  protected pick(d: string): void {
    if (this.isDisabled(d)) return;
    this.dateChange.emit(d);
    this.close(true);
  }

  protected clear(): void {
    this.dateChange.emit('');
    this.close(true);
  }

  protected shiftMonth(direction: -1 | 1): void {
    const next = addMonths(this.viewDate(), direction);
    this.viewDate.set(next);
    this.focusDate.set(clampDate(next, this.bounds.min, this.bounds.max));
  }

  protected onDayKeydown(event: KeyboardEvent, d: string): void {
    const next = moveFocusedDate(d, event.key);
    if (!next) return;
    event.preventDefault();
    const clamped = clampDate(next, this.bounds.min, this.bounds.max);
    this.focusDate.set(clamped);
    this.viewDate.set(clamped);
    this.focusAfterRender();
  }

  protected onEscape(event: Event): void {
    if (!this.open()) return;
    event.stopPropagation(); // closes the picker, not the dialog or drawer it sits in
    this.close(true);
  }

  protected onDocumentClick(event: Event): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.close(false);
  }

  protected onFocusOut(event: FocusEvent): void {
    const to = event.relatedTarget as Node | null;
    if (this.open() && to && !this.host.nativeElement.contains(to)) this.close(false);
  }

  private focusAfterRender(): void {
    afterNextRender(
      () => this.host.nativeElement.querySelector<HTMLElement>(`[data-date="${this.focusDate()}"]`)?.focus(),
      { injector: this.injector },
    );
  }
}
