import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { ConfirmDialogComponent } from '../../components/confirm-dialog.component';
import { PageHeaderComponent } from '../../components/page-header.component';
import { IconComponent } from '../../components/icon.component';
import { PRIORITIES, PriorityCode, STATUSES, StatusCode, Task } from '../../models/task.models';
import { SearchService, matchesQuery } from '../../services/search.service';
import { TaskService } from '../../services/task.service';
import { ToastService } from '../../services/toast.service';
import { UiService } from '../../services/ui.service';
import { fullInsertIndex, stepTargetIndex } from './kanban-order';
import { CardMove, TaskCardComponent } from './task-card.component';
import { TaskDrawerComponent } from './task-drawer.component';

/** Done can grow without bound, so the board shows the newest cards and a "Show all" link. */
export const DONE_VISIBLE_LIMIT = 50;

interface Column {
  code: StatusCode;
  label: string;
  /** Every card in the column, in order. */
  full: Task[];
  /** Cards that pass the search and priority filter. */
  matched: Task[];
  /** What is rendered (Done is capped). */
  visible: Task[];
}

@Component({
  selector: 'app-kanban',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CdkDropListGroup, CdkDropList, CdkDrag, TaskCardComponent, TaskDrawerComponent, ConfirmDialogComponent, IconComponent, PageHeaderComponent],
  template: `
    <app-page-header title="Kanban Tasks" subtitle="Plan, track and finish" />

    @if (tasks.isEmpty()) {
      <section class="bento-card mx-auto mt-6 flex max-w-xl flex-col items-center gap-4 p-10 text-center">
        <span class="flex h-14 w-14 items-center justify-center rounded-2xl bg-celeste text-ancient-forest shadow-soft-sm">
          <app-icon name="kanban" [size]="28" />
        </span>
        <h2 class="font-display text-2xl font-bold tracking-tight">Your board is empty</h2>
        <p class="text-sm text-muted">Create a task to get started, or load a few sample tasks to see how the board works.</p>
        <div class="flex flex-wrap justify-center gap-3">
          <button type="button" class="btn-primary" (click)="openCreate('TODO')"><app-icon name="plus" [size]="16" /> Create your first task</button>
          <button type="button" class="btn-ghost" (click)="loadSamples()">Load sample data</button>
        </div>
      </section>
    } @else {
      <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-3">
          <button type="button" class="btn-primary" (click)="openCreate('TODO')"><app-icon name="plus" [size]="16" /> New task</button>
          <div class="segmented" role="group" aria-label="Filter by priority">
            @for (f of filters; track f.code) {
              <button type="button" [attr.aria-pressed]="priorityFilter() === f.code" (click)="priorityFilter.set(f.code)">{{ f.label }}</button>
            }
          </div>
        </div>
        <button type="button" class="btn-ghost" (click)="ui.archivedOpen.set(true)">
          <app-icon name="archive" [size]="16" /> Archived ({{ tasks.archived().length }})
        </button>
      </div>

      @if (filtering()) {
        <p class="mb-3 text-sm text-muted" role="status">
          Showing {{ matchedTotal() }} of {{ activeTotal() }} tasks.
          <button type="button" class="font-semibold text-link underline underline-offset-2" (click)="clearFilters()">Clear filters</button>
        </p>
      }

      <div cdkDropListGroup class="grid grid-cols-1 gap-4 md:grid-cols-3">
        @for (col of columns(); track col.code) {
          <section class="flex min-w-0 flex-col rounded-3xl border border-card bg-surface-inset/60 p-3" [attr.aria-labelledby]="'col-' + col.code">
            <header class="mb-3 flex items-center justify-between gap-2 px-1">
              <div class="flex items-center gap-2">
                <h2 [id]="'col-' + col.code" class="font-display text-base font-bold tracking-tight">{{ col.label }}</h2>
                <span class="rounded-full border border-card bg-surface px-2 py-0.5 font-mono text-xs font-semibold">{{ col.matched.length }}</span>
              </div>
              <div class="flex items-center gap-1">
                @if (col.code === 'DONE' && col.full.length) {
                  <button type="button" class="icon-btn h-8 w-8" aria-label="Archive completed tasks" title="Archive completed tasks" (click)="archiveCompleted()">
                    <app-icon name="archive" [size]="16" />
                  </button>
                }
                <button type="button" class="icon-btn h-8 w-8" [attr.aria-label]="'Add task to ' + col.label" (click)="openCreate(col.code)">
                  <app-icon name="plus" [size]="16" />
                </button>
              </div>
            </header>

            <div
              cdkDropList
              [cdkDropListData]="col.code"
              (cdkDropListDropped)="drop($event)"
              role="list"
              [attr.aria-label]="col.label + ' tasks'"
              class="flex min-h-28 flex-1 flex-col gap-3 rounded-2xl"
            >
              @for (t of col.visible; track t.id; let i = $index) {
                <div cdkDrag [cdkDragData]="t.id" [cdkDragStartDelay]="{ touch: 200, mouse: 0 }" role="listitem" class="cursor-grab active:cursor-grabbing">
                  <app-task-card
                    [task]="t"
                    [canMoveUp]="i > 0"
                    [canMoveDown]="i < col.visible.length - 1"
                    (open)="openTask(t.id)"
                    (move)="onCardMove(t, col, $event)"
                    (delete)="deleteTarget.set(t)"
                  />
                </div>
              } @empty {
                <p class="rounded-2xl border border-dashed border-card px-3 py-8 text-center text-xs text-muted">
                  {{ filtering() ? 'No matching tasks' : 'Drag cards here or press + to add' }}
                </p>
              }
            </div>

            @if (col.code === 'DONE' && col.matched.length > col.visible.length) {
              <button type="button" class="mt-3 text-xs font-semibold text-link underline underline-offset-2" (click)="showAllDone.set(true)">
                Show all {{ col.matched.length }}
              </button>
            } @else if (col.code === 'DONE' && showAllDone() && col.matched.length > doneLimit) {
              <button type="button" class="mt-3 text-xs font-semibold text-link underline underline-offset-2" (click)="showAllDone.set(false)">
                Show newest {{ doneLimit }}
              </button>
            }
          </section>
        }
      </div>
    }

    <div class="sr-only" role="status" aria-live="polite">{{ announcement() }}</div>

    @if (drawer(); as d) {
      <app-task-drawer [taskId]="d.taskId" [initialStatus]="d.status" (close)="drawer.set(null)" (requestDelete)="requestDelete($event)" />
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
export class KanbanComponent {
  protected readonly tasks = inject(TaskService);
  protected readonly ui = inject(UiService);
  private readonly search = inject(SearchService);
  private readonly toast = inject(ToastService);

  protected readonly doneLimit = DONE_VISIBLE_LIMIT;
  protected readonly filters: { code: 'ALL' | PriorityCode; label: string }[] = [
    { code: 'ALL', label: 'All' },
    ...PRIORITIES,
  ];

  protected readonly priorityFilter = signal<'ALL' | PriorityCode>('ALL');
  protected readonly showAllDone = signal(false);
  protected readonly drawer = signal<{ taskId: string | null; status: StatusCode } | null>(null);
  protected readonly deleteTarget = signal<Task | null>(null);
  protected readonly announcement = signal('');

  protected readonly filtering = computed(() => !!this.search.query().trim() || this.priorityFilter() !== 'ALL');

  protected readonly columns = computed<Column[]>(() => {
    const query = this.search.query();
    const priority = this.priorityFilter();
    const showAll = this.showAllDone();
    const sources: Record<StatusCode, Task[]> = {
      TODO: this.tasks.todo(),
      IN_PROGRESS: this.tasks.inProgress(),
      DONE: this.tasks.done(),
    };
    return STATUSES.map(({ code, label }) => {
      const full = sources[code];
      const matched = full.filter(
        (t) => (priority === 'ALL' || t.priorityCode === priority) && matchesQuery(query, t.title, t.description),
      );
      const visible = code === 'DONE' && !showAll ? matched.slice(0, DONE_VISIBLE_LIMIT) : matched;
      return { code, label, full, matched, visible };
    });
  });

  protected readonly matchedTotal = computed(() => this.columns().reduce((n, c) => n + c.matched.length, 0));
  protected readonly activeTotal = computed(() => this.tasks.active().length);

  constructor() {
    // Search is global; reset the Done cap whenever the filter changes so results are never hidden.
    effect(() => {
      this.search.query();
      this.priorityFilter();
      untracked(() => this.showAllDone.set(false));
    });
  }

  protected openCreate(status: StatusCode): void {
    this.drawer.set({ taskId: null, status });
  }

  protected openTask(id: string): void {
    this.drawer.set({ taskId: id, status: 'TODO' });
  }

  protected clearFilters(): void {
    this.search.clear();
    this.priorityFilter.set('ALL');
  }

  protected async loadSamples(): Promise<void> {
    await this.tasks.loadSampleData();
    this.toast.show('Sample tasks added');
  }

  // ---------------------------------------------------------------- moving

  protected async drop(event: CdkDragDrop<StatusCode>): Promise<void> {
    const id = event.item.data as string;
    const target = event.container.data;
    const col = this.columns().find((c) => c.code === target);
    if (!col) return;
    const index = fullInsertIndex(
      col.full.map((t) => t.id),
      col.visible.map((t) => t.id),
      id,
      event.currentIndex,
    );
    await this.moveAndAnnounce(id, target, index);
  }

  protected async onCardMove(task: Task, col: Column, move: CardMove): Promise<void> {
    if ('status' in move) {
      await this.moveAndAnnounce(task.id, move.status, 0);
      return;
    }
    const visibleIds = col.visible.map((t) => t.id);
    const target = stepTargetIndex(visibleIds, task.id, move.step);
    if (target === null) return;
    const index = fullInsertIndex(col.full.map((t) => t.id), visibleIds, task.id, target);
    await this.moveAndAnnounce(task.id, col.code, index);
  }

  private async moveAndAnnounce(id: string, status: StatusCode, index: number): Promise<void> {
    const task = this.tasks.byId(id);
    await this.tasks.move(id, status, index);
    const label = STATUSES.find((s) => s.code === status)?.label ?? status;
    this.announcement.set(task ? `Moved ${task.title} to ${label}` : '');
  }

  // ---------------------------------------------------------------- delete / archive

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

  protected async archiveCompleted(): Promise<void> {
    const count = await this.tasks.archiveCompleted();
    this.toast.show(count ? `Archived ${count} completed ${count === 1 ? 'task' : 'tasks'}. Restore them from Archived.` : 'No completed tasks to archive');
  }
}
