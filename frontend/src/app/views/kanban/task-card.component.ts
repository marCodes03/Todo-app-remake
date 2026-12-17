import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { IconComponent } from '../../components/icon.component';
import { MenuNavDirective } from '../../components/menu-nav.directive';
import { PRIORITIES, STATUSES, StatusCode, Task } from '../../models/task.models';
import { formatDue, isOverdue } from '../../utils/dates';

export type CardMove = { status: StatusCode } | { step: -1 | 1 };

@Component({
  selector: 'app-task-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, MenuNavDirective],
  host: {
    class: 'relative block',
    '(document:click)': 'onDocumentClick($event)',
    '(keydown.escape)': 'closeMenu(true)',
  },
  template: `
    <article
      class="group rounded-2xl border border-card bg-surface p-4 shadow-soft-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-soft-md"
    >
      <div class="flex items-start justify-between gap-2">
        <button
          type="button"
          class="min-w-0 flex-1 text-left"
          [attr.aria-label]="'Open task: ' + task().title"
          (click)="open.emit()"
        >
          <span class="block break-words text-sm font-semibold leading-snug" [class.line-through]="task().statusCode === 'DONE'" [class.text-muted]="task().statusCode === 'DONE'">
            {{ task().title }}
          </span>
        </button>

        <div class="relative -mr-1 -mt-1 shrink-0">
          <button
            #trigger
            type="button"
            class="icon-btn h-8 w-8"
            aria-haspopup="menu"
            [attr.aria-expanded]="menuOpen()"
            [attr.aria-label]="'Actions for ' + task().title"
            (click)="toggleMenu()"
          >
            <app-icon name="more" [size]="18" />
          </button>
          @if (menuOpen()) {
            <div appMenuNav role="menu" [attr.aria-label]="'Move or delete ' + task().title" class="menu-panel absolute right-0 top-full z-30 mt-1 w-52">
              @for (s of otherStatuses(); track s.code) {
                <button type="button" role="menuitem" class="menu-row" (click)="choose({ status: s.code })">
                  <app-icon name="arrowRight" [size]="16" /> Move to {{ s.label }}
                </button>
              }
              <button type="button" role="menuitem" class="menu-row" [disabled]="!canMoveUp()" (click)="choose({ step: -1 })">
                <app-icon name="arrowUp" [size]="16" /> Move up
              </button>
              <button type="button" role="menuitem" class="menu-row" [disabled]="!canMoveDown()" (click)="choose({ step: 1 })">
                <app-icon name="arrowDown" [size]="16" /> Move down
              </button>
              <div class="my-1 border-t border-card"></div>
              <button type="button" role="menuitem" class="menu-row text-danger" (click)="onDelete()">
                <app-icon name="trash" [size]="16" /> Delete
              </button>
            </div>
          }
        </div>
      </div>

      @if (task().description) {
        <p class="mt-1.5 line-clamp-2 text-xs text-muted">{{ task().description }}</p>
      }

      <div class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
        <span class="badge" [class]="'badge-' + priorityClass()">{{ priorityLabel() }}</span>

        @if (task().dueDate) {
          <span class="inline-flex items-center gap-1 font-medium" [class.text-danger]="overdue()">
            <app-icon [name]="overdue() ? 'clock' : 'calendarSmall'" [size]="14" />
            {{ due() }}@if (overdue()) {<span class="font-semibold"> · Overdue</span>}
          </span>
        }

        <span class="inline-flex items-center gap-1 font-mono text-muted" [attr.aria-label]="task().completedPomodoros + ' of ' + task().estimatedPomodoros + ' Pomodoros'">
          <app-icon name="timer" [size]="14" /> {{ task().completedPomodoros }}/{{ task().estimatedPomodoros }}
        </span>

        @if (task().subtasks.length) {
          <span class="inline-flex items-center gap-1 font-mono text-muted" [attr.aria-label]="subtasksDone() + ' of ' + task().subtasks.length + ' subtasks done'">
            <app-icon name="check" [size]="14" /> {{ subtasksDone() }}/{{ task().subtasks.length }}
          </span>
        }
      </div>
    </article>
  `,
})
export class TaskCardComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly trigger = viewChild<ElementRef<HTMLButtonElement>>('trigger');

  readonly task = input.required<Task>();
  readonly canMoveUp = input(false);
  readonly canMoveDown = input(false);

  readonly open = output();
  readonly move = output<CardMove>();
  readonly delete = output();

  protected readonly menuOpen = signal(false);

  protected readonly otherStatuses = computed(() => STATUSES.filter((s) => s.code !== this.task().statusCode));
  protected readonly priorityLabel = computed(() => PRIORITIES.find((p) => p.code === this.task().priorityCode)?.label ?? '');
  protected readonly priorityClass = computed(() => this.task().priorityCode.toLowerCase());
  protected readonly subtasksDone = computed(() => this.task().subtasks.filter((s) => s.completed).length);
  protected readonly overdue = computed(
    () => this.task().statusCode !== 'DONE' && isOverdue(this.task().dueDate, this.task().dueTime),
  );
  protected readonly due = computed(() => formatDue(this.task().dueDate, this.task().dueTime));

  protected toggleMenu(): void {
    this.menuOpen.update((v) => !v);
    if (this.menuOpen()) {
      queueMicrotask(() => this.host.nativeElement.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus());
    }
  }

  protected closeMenu(restoreFocus = false): void {
    if (!this.menuOpen()) return;
    this.menuOpen.set(false);
    if (restoreFocus) this.trigger()?.nativeElement.focus();
  }

  protected choose(move: CardMove): void {
    this.closeMenu();
    this.move.emit(move);
  }

  protected onDelete(): void {
    this.closeMenu();
    this.delete.emit();
  }

  protected onDocumentClick(event: Event): void {
    if (this.menuOpen() && !this.host.nativeElement.contains(event.target as Node)) this.menuOpen.set(false);
  }
}
