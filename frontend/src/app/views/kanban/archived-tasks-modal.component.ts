import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { DialogDirective } from '../../components/dialog.directive';
import { IconComponent } from '../../components/icon.component';
import { TaskService } from '../../services/task.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-archived-tasks-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DialogDirective, IconComponent],
  template: `
    <div class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-midnight-nebula/50 backdrop-blur-sm" (click)="close.emit()"></div>
      <div
        appDialog
        (dialogClose)="close.emit()"
        role="dialog"
        aria-modal="true"
        aria-labelledby="archived-title"
        class="relative flex max-h-[85vh] w-full max-w-lg flex-col rounded-3xl border border-card bg-surface shadow-soft-lg"
      >
        <header class="flex items-start justify-between gap-4 px-6 pt-6">
          <div>
            <h2 id="archived-title" class="font-display text-xl font-bold tracking-tight">Archived tasks</h2>
            <p class="mt-1 text-sm text-muted">Done tasks are archived automatically after 30 days. Restore returns a task to Done.</p>
          </div>
          <button type="button" class="icon-btn -mr-2 -mt-2" aria-label="Close" data-autofocus (click)="close.emit()">
            <app-icon name="close" />
          </button>
        </header>

        <div class="mt-4 flex-1 overflow-y-auto px-6 pb-6">
          @if (tasks.archived().length === 0) {
            <p class="rounded-2xl border border-dashed border-card px-4 py-8 text-center text-sm text-muted">Nothing archived yet.</p>
          } @else {
            <ul class="flex flex-col gap-2">
              @for (t of tasks.archived(); track t.id) {
                <li class="flex items-center gap-3 rounded-2xl border border-card bg-surface-inset px-4 py-3">
                  <div class="min-w-0 flex-1">
                    <p class="truncate text-sm font-semibold">{{ t.title }}</p>
                    @if (t.completedDate) {
                      <p class="text-xs text-muted">Completed {{ formatDate(t.completedDate) }}</p>
                    }
                  </div>
                  @if (confirmingId() === t.id) {
                    <button type="button" class="btn-primary btn-danger !px-3 !py-1.5 text-xs" (click)="purge(t.id)">Delete forever</button>
                    <button type="button" class="btn-ghost !px-3 !py-1.5 text-xs" (click)="confirmingId.set(null)">Keep</button>
                  } @else {
                    <button type="button" class="btn-ghost !px-3 !py-1.5 text-xs" (click)="restore(t.id)">Restore</button>
                    <button type="button" class="icon-btn text-danger" [attr.aria-label]="'Delete ' + t.title + ' permanently'" (click)="confirmingId.set(t.id)">
                      <app-icon name="trash" [size]="16" />
                    </button>
                  }
                </li>
              }
            </ul>
          }
        </div>
      </div>
    </div>
  `,
})
export class ArchivedTasksModalComponent {
  protected readonly tasks = inject(TaskService);
  private readonly toast = inject(ToastService);

  readonly close = output();
  protected readonly confirmingId = signal<string | null>(null);

  protected formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }

  protected async restore(id: string): Promise<void> {
    await this.tasks.restoreArchived(id);
    this.toast.show('Task restored to Done');
  }

  protected async purge(id: string): Promise<void> {
    this.confirmingId.set(null);
    await this.tasks.purge(id);
    this.toast.show('Task deleted permanently');
  }
}
