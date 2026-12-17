import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { IconComponent } from '../../components/icon.component';
import { STATUSES, Task } from '../../models/task.models';
import { isOverdue } from '../../utils/dates';
import { PRIORITY_LETTER, PRIORITY_NAME } from './calendar-data';

/**
 * One task on the calendar. Priority is shown as a letter and spoken in the label (never by color alone);
 * overdue open tasks get an icon and the word "Overdue".
 */
@Component({
  selector: 'app-calendar-item',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  host: { class: 'block min-w-0' },
  template: `
    <button
      type="button"
      class="cal-item"
      [class.cal-row]="variant() === 'row'"
      [class.done]="task().statusCode === 'DONE'"
      [attr.data-priority]="task().priorityCode"
      [attr.aria-label]="label()"
      (click)="open.emit(task().id); $event.stopPropagation()"
    >
      <span class="cal-letter" aria-hidden="true">{{ letter() }}</span>
      @if (task().dueTime) {
        <span class="shrink-0 font-mono text-xs opacity-80" aria-hidden="true">{{ task().dueTime }}</span>
      }
      <span class="min-w-0 flex-1 truncate" [class.line-through]="task().statusCode === 'DONE'">{{ task().title }}</span>
      @if (overdue()) {
        <app-icon name="clock" [size]="14" />
      }
      @if (variant() === 'row') {
        <span class="shrink-0 text-xs text-muted" aria-hidden="true">{{ statusLabel() }}</span>
      }
    </button>
  `,
  styles: `
    .cal-item {
      display: flex;
      width: 100%;
      align-items: center;
      gap: 0.4rem;
      border-radius: 0.6rem;
      border: 1px solid var(--border-card);
      border-left-width: 3px;
      background: var(--surface);
      padding: 0.15rem 0.4rem;
      text-align: left;
      font-size: 0.75rem;
      font-weight: 600;
      line-height: 1.3;
      color: var(--primary);
      transition: background-color 150ms ease, transform 150ms ease;
    }
    .cal-item:hover {
      background: var(--surface-inset);
    }
    .cal-row {
      padding: 0.6rem 0.75rem;
      font-size: 0.875rem;
      border-radius: 0.9rem;
    }
    .cal-item[data-priority='HIGH'] { border-left-color: var(--color-alert-red); }
    .cal-item[data-priority='MEDIUM'] { border-left-color: var(--color-gold); }
    .cal-item[data-priority='LOW'] { border-left-color: var(--color-abyssal); }
    .cal-item.done {
      opacity: 0.7;
    }
    .cal-letter {
      display: inline-flex;
      height: 1.1rem;
      width: 1.1rem;
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      border-radius: 9999px;
      background: var(--surface-inset);
      border: 1px solid var(--border-card);
      font-size: 0.65rem;
      font-weight: 700;
    }
  `,
})
export class CalendarItemComponent {
  readonly task = input.required<Task>();
  readonly variant = input<'chip' | 'row'>('chip');
  readonly open = output<string>();

  protected readonly letter = computed(() => PRIORITY_LETTER[this.task().priorityCode]);
  protected readonly overdue = computed(() => this.task().statusCode !== 'DONE' && isOverdue(this.task().dueDate, this.task().dueTime));
  protected readonly statusLabel = computed(() => STATUSES.find((s) => s.code === this.task().statusCode)?.label ?? '');
  protected readonly label = computed(() => {
    const t = this.task();
    const parts = [t.title, `${PRIORITY_NAME[t.priorityCode]} priority`];
    if (t.dueTime) parts.push(`at ${t.dueTime}`);
    if (t.statusCode === 'DONE') parts.push('done');
    if (this.overdue()) parts.push('overdue');
    return parts.join(', ');
  });
}
