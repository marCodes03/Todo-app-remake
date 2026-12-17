import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Task } from '../../models/task.models';
import { dayOfMonth, dayTitle, shortWeekday, weekDates } from '../../utils/calendar-dates';
import { CalendarItemComponent } from './calendar-item.component';

@Component({
  selector: 'app-week-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CalendarItemComponent],
  host: { class: 'block' },
  template: `
    <div class="grid gap-3 md:grid-cols-7">
      @for (d of days(); track d) {
        <section
          class="flex min-h-40 min-w-0 flex-col rounded-2xl border border-card bg-surface p-3 shadow-soft-sm"
          [class.ring-2]="d === today()"
          [attr.aria-label]="label(d)"
        >
          <button type="button" class="mb-2 flex items-baseline gap-2 text-left" [attr.aria-label]="'Open ' + title(d)" (click)="openDay.emit(d)">
            <span class="text-xs font-semibold uppercase tracking-wide text-muted">{{ short(d) }}</span>
            <span
              class="inline-flex h-7 min-w-7 items-center justify-center rounded-full text-sm font-bold"
              [class.today-badge]="d === today()"
              [attr.aria-current]="d === today() ? 'date' : null"
            >{{ num(d) }}</span>
          </button>
          <div class="flex flex-1 flex-col gap-1.5">
            @for (t of tasksOn(d); track t.id) {
              <app-calendar-item [task]="t" (open)="openTask.emit($event)" />
            } @empty {
              <p class="text-xs text-muted">Nothing scheduled</p>
            }
          </div>
        </section>
      }
    </div>
  `,
  styles: `
    .today-badge {
      background: var(--nav-active-bg);
      color: var(--nav-active-fg);
      box-shadow: var(--shadow-sm);
    }
    section.ring-2 {
      --tw-ring-color: var(--focus-ring);
    }
  `,
})
export class WeekViewComponent {
  readonly anchor = input.required<string>();
  readonly today = input.required<string>();
  readonly byDate = input.required<Map<string, Task[]>>();

  readonly openDay = output<string>();
  readonly openTask = output<string>();

  protected readonly days = computed(() => weekDates(this.anchor()));
  protected short = shortWeekday;
  protected num = dayOfMonth;
  protected title = dayTitle;

  protected tasksOn(d: string): Task[] {
    return this.byDate().get(d) ?? [];
  }

  protected label(d: string): string {
    const n = this.tasksOn(d).length;
    return `${dayTitle(d)}, ${n === 0 ? 'no tasks' : n === 1 ? '1 task' : `${n} tasks`}`;
  }
}
