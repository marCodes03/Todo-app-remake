import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { DialogDirective } from '../../components/dialog.directive';
import { IconComponent } from '../../components/icon.component';
import { AiSource } from '../../models/ai.models';
import { TASK_LIMITS } from '../../models/task.models';
import { AiService } from '../../services/ai.service';
import { TaskService } from '../../services/task.service';
import { ToastService } from '../../services/toast.service';

interface Suggestion {
  id: number;
  text: string;
  selected: boolean;
}

/**
 * "AI Deconstruct": proposes subtasks for a task and lets the user deselect, rename, and choose whether to
 * add them to or replace the existing ones before anything is saved. Used from the task drawer and the Copilot.
 */
@Component({
  selector: 'app-subtask-suggestions-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DialogDirective, IconComponent],
  template: `
    <div class="fixed inset-0 z-[52] flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-midnight-nebula/50 backdrop-blur-sm" (click)="close.emit()"></div>
      <div
        appDialog
        (dialogClose)="close.emit()"
        role="dialog"
        aria-modal="true"
        aria-labelledby="suggest-title"
        class="relative flex max-h-[88vh] w-full max-w-lg flex-col rounded-3xl border border-card bg-surface shadow-soft-lg"
      >
        <header class="flex items-start justify-between gap-4 px-6 pt-6">
          <div class="min-w-0">
            <h2 id="suggest-title" class="font-display text-xl font-bold tracking-tight">Suggested subtasks</h2>
            @if (task(); as t) {
              <p class="mt-1 truncate text-sm text-muted">for “{{ t.title }}”</p>
            }
          </div>
          <button type="button" class="icon-btn -mr-2 -mt-2" aria-label="Close" (click)="close.emit()"><app-icon name="close" /></button>
        </header>

        <div class="mt-4 flex-1 overflow-y-auto px-6">
          @if (loading()) {
            <p class="py-10 text-center text-sm text-muted" role="status"><span class="thinking">Thinking…</span></p>
          } @else {
            <div class="mb-3 flex flex-wrap items-center gap-2">
              <span class="badge">{{ source() === 'cloud' ? 'Cloud AI' : 'Local helper' }}</span>
              @if (notice()) {
                <span class="text-xs text-muted" role="status">{{ notice() }}</span>
              }
            </div>

            <ul class="flex flex-col gap-2" role="list">
              @for (s of items(); track s.id; let i = $index) {
                <li class="flex items-center gap-2">
                  <button
                    type="button"
                    role="checkbox"
                    class="check-box"
                    [attr.aria-checked]="s.selected"
                    [attr.aria-label]="'Include subtask ' + (i + 1)"
                    (click)="toggle(s.id)"
                  >
                    @if (s.selected) { <app-icon name="check" [size]="14" /> }
                  </button>
                  <input
                    type="text"
                    class="field-input"
                    [value]="s.text"
                    [maxLength]="limits.subtaskTitleMax"
                    [attr.aria-label]="'Subtask ' + (i + 1) + ' text'"
                    (input)="rename(s.id, $any($event.target).value)"
                  />
                </li>
              }
            </ul>

            @if (existingCount() > 0) {
              <fieldset class="mt-4 rounded-2xl border border-card bg-surface-inset p-3">
                <legend class="field-label px-1">This task already has {{ existingCount() }} {{ existingCount() === 1 ? 'subtask' : 'subtasks' }}</legend>
                <label class="mr-4 inline-flex items-center gap-2 text-sm">
                  <input type="radio" name="suggest-mode" [checked]="!replace()" (change)="replace.set(false)" /> Add to them
                </label>
                <label class="inline-flex items-center gap-2 text-sm">
                  <input type="radio" name="suggest-mode" [checked]="replace()" (change)="replace.set(true)" /> Replace them
                </label>
              </fieldset>
            }
          }
        </div>

        <footer class="flex items-center justify-between gap-3 px-6 py-5">
          <button type="button" class="btn-ghost" [disabled]="loading()" (click)="generate()">Try again</button>
          <div class="flex gap-3">
            <button type="button" class="btn-ghost" (click)="close.emit()">Cancel</button>
            <button type="button" class="btn-primary" data-autofocus [disabled]="loading() || selectedCount() === 0" (click)="accept()">
              {{ replace() && existingCount() ? 'Replace with' : 'Add' }} {{ selectedCount() }} {{ selectedCount() === 1 ? 'subtask' : 'subtasks' }}
            </button>
          </div>
        </footer>
      </div>
    </div>
  `,
})
export class SubtaskSuggestionsDialogComponent {
  private readonly ai = inject(AiService);
  private readonly tasks = inject(TaskService);
  private readonly toast = inject(ToastService);

  readonly taskId = input.required<string>();
  readonly close = output();

  protected readonly limits = TASK_LIMITS;
  protected readonly loading = signal(true);
  protected readonly items = signal<Suggestion[]>([]);
  protected readonly source = signal<AiSource>('local');
  protected readonly notice = signal('');
  protected readonly replace = signal(false);
  private nextId = 1;

  protected readonly task = computed(() => this.tasks.byId(this.taskId()));
  protected readonly existingCount = computed(() => this.task()?.subtasks.length ?? 0);
  protected readonly selectedCount = computed(() => this.items().filter((i) => i.selected && i.text.trim()).length);

  constructor() {
    queueMicrotask(() => void this.generate());
  }

  protected async generate(): Promise<void> {
    const task = this.task();
    if (!task) {
      this.close.emit();
      return;
    }
    this.loading.set(true);
    const result = await this.ai.deconstruct(task.title, task.description);
    this.items.set(result.value.map((text) => ({ id: this.nextId++, text, selected: true })));
    this.source.set(result.source);
    this.notice.set(result.notice ?? '');
    this.loading.set(false);
  }

  protected toggle(id: number): void {
    this.items.update((list) => list.map((i) => (i.id === id ? { ...i, selected: !i.selected } : i)));
  }

  protected rename(id: number, text: string): void {
    this.items.update((list) => list.map((i) => (i.id === id ? { ...i, text } : i)));
  }

  protected async accept(): Promise<void> {
    const titles = this.items().filter((i) => i.selected && i.text.trim()).map((i) => i.text);
    if (!titles.length) return;
    const replacing = this.replace() && this.existingCount() > 0;
    const count = replacing ? await this.tasks.replaceSubtasks(this.taskId(), titles) : await this.tasks.addSubtasks(this.taskId(), titles);
    const skipped = titles.length - count;
    this.toast.show(
      `${replacing ? 'Replaced with' : 'Added'} ${count} ${count === 1 ? 'subtask' : 'subtasks'}` +
        (skipped > 0 ? ` (${skipped} left out: a task can have at most ${TASK_LIMITS.subtasksMax})` : ''),
    );
    this.close.emit();
  }
}
