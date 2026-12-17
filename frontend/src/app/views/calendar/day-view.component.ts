import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { IconComponent } from '../../components/icon.component';
import { Task } from '../../models/task.models';
import { CalendarItemComponent } from './calendar-item.component';

@Component({
  selector: 'app-day-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CalendarItemComponent, IconComponent],
  host: { class: 'block' },
  template: `
    <div class="bento-card p-5 md:p-6">
      <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p class="text-sm text-muted">
          {{ tasks().length === 0 ? 'Nothing scheduled' : tasks().length === 1 ? '1 task' : tasks().length + ' tasks' }}
        </p>
        <button type="button" class="btn-primary" (click)="addTask.emit(date())"><app-icon name="plus" [size]="16" /> Add task</button>
      </div>

      @if (tasks().length === 0) {
        <div class="rounded-2xl border border-dashed border-card px-4 py-12 text-center">
          <p class="font-semibold">Nothing scheduled</p>
          <p class="mt-1 text-sm text-muted">Add a task for this day to see it here.</p>
        </div>
      } @else {
        @if (allDay().length) {
          <h3 class="field-label">All day</h3>
          <ul class="mb-5 flex flex-col gap-2" role="list">
            @for (t of allDay(); track t.id) {
              <li><app-calendar-item [task]="t" variant="row" (open)="openTask.emit($event)" /></li>
            }
          </ul>
        }
        @if (timed().length) {
          <h3 class="field-label">Scheduled</h3>
          <ul class="flex flex-col gap-2" role="list">
            @for (t of timed(); track t.id) {
              <li><app-calendar-item [task]="t" variant="row" (open)="openTask.emit($event)" /></li>
            }
          </ul>
        }
      }
    </div>
  `,
})
export class DayViewComponent {
  readonly date = input.required<string>();
  readonly byDate = input.required<Map<string, Task[]>>();

  readonly openTask = output<string>();
  readonly addTask = output<string>();

  protected readonly tasks = computed(() => this.byDate().get(this.date()) ?? []);
  protected readonly allDay = computed(() => this.tasks().filter((t) => !t.dueTime));
  protected readonly timed = computed(() => this.tasks().filter((t) => !!t.dueTime));
}
