import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { DatePickerComponent } from '../../components/date-picker.component';
import { DialogDirective } from '../../components/dialog.directive';
import { IconComponent } from '../../components/icon.component';
import { PRIORITIES, STATUSES, StatusCode, Subtask, TASK_LIMITS, TaskDraft } from '../../models/task.models';
import { TaskService, newId } from '../../services/task.service';
import { UiService } from '../../services/ui.service';
import { TimerService } from '../../services/timer.service';
import { ToastService } from '../../services/toast.service';
import { formatDue, isOverdue } from '../../utils/dates';

type Mode = 'view' | 'edit' | 'create';

@Component({
  selector: 'app-task-drawer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, DialogDirective, IconComponent, DatePickerComponent],
  template: `
    <div class="fixed inset-0 z-50">
      <div class="absolute inset-0 bg-midnight-nebula/40 backdrop-blur-sm" (click)="requestClose()"></div>

      <aside
        appDialog
        (dialogClose)="requestClose()"
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        class="drawer-enter absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-card bg-surface/95 shadow-soft-lg backdrop-blur-xl"
      >
        <header class="flex items-start justify-between gap-3 border-b border-card px-6 py-4">
          <div class="min-w-0">
            @if (mode() === 'view' && task(); as t) {
              <span class="badge mb-2" [class]="'badge-' + t.priorityCode.toLowerCase()">{{ priorityLabel(t.priorityCode) }} priority</span>
              <h2 id="drawer-title" class="break-words font-display text-xl font-bold leading-tight tracking-tight" [class.line-through]="t.statusCode === 'DONE'">{{ t.title }}</h2>
            } @else {
              <h2 id="drawer-title" class="font-display text-xl font-bold tracking-tight">{{ mode() === 'create' ? 'New task' : 'Edit task' }}</h2>
            }
          </div>
          <button type="button" class="icon-btn -mr-2 -mt-1" aria-label="Close" (click)="requestClose()">
            <app-icon name="close" />
          </button>
        </header>

        <div class="flex-1 overflow-y-auto px-6 py-5">
          @if (mode() === 'view' && task(); as t) {
            <!-- ============================ VIEW ============================ -->
            <div class="flex flex-col gap-5">
              <div>
                <label class="field-label" for="drawer-status">Status</label>
                <select id="drawer-status" class="field-input" [value]="t.statusCode" (change)="changeStatus($any($event.target).value)">
                  @for (s of statuses; track s.code) {
                    <option [value]="s.code">{{ s.label }}</option>
                  }
                </select>
              </div>

              @if (t.description) {
                <p class="whitespace-pre-wrap break-words text-sm">{{ t.description }}</p>
              } @else {
                <p class="text-sm text-muted">No description.</p>
              }

              <div class="grid grid-cols-2 gap-3">
                <div class="rounded-2xl border border-card bg-surface-inset p-3">
                  <p class="field-label !mb-1">Pomodoros</p>
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-lg font-bold">{{ t.completedPomodoros }}/{{ t.estimatedPomodoros }}</span>
                    <button type="button" class="btn-ghost !px-2 !py-1 text-xs" (click)="tasks.addPomodoro(t.id)" aria-label="Add one completed Pomodoro">+1</button>
                  </div>
                </div>
                <div class="rounded-2xl border border-card bg-surface-inset p-3">
                  <p class="field-label !mb-1">Due</p>
                  @if (t.dueDate) {
                    <p class="text-sm font-semibold" [class.text-danger]="overdue()">
                      {{ due() }}@if (overdue()) { · Overdue }
                    </p>
                  } @else {
                    <p class="text-sm text-muted">No due date</p>
                  }
                </div>
              </div>

              @if (t.statusCode !== 'DONE') {
                <button type="button" class="btn-primary w-full" (click)="focusOnTask(t.id)">
                  <app-icon name="timer" [size]="18" /> Focus on this task
                </button>
              }

              <section aria-labelledby="subtasks-heading">
                <div class="mb-2 flex items-center justify-between gap-2">
                  <h3 id="subtasks-heading" class="field-label !mb-0">Subtasks</h3>
                  <div class="flex items-center gap-2">
                    @if (t.subtasks.length) {
                      <span class="font-mono text-xs text-muted">{{ doneCount() }}/{{ t.subtasks.length }}</span>
                    }
                    <button type="button" class="btn-ghost !px-2.5 !py-1 text-xs" (click)="ui.deconstructTaskId.set(t.id)">
                      <app-icon name="sparkles" [size]="14" /> AI Deconstruct
                    </button>
                  </div>
                </div>
                @if (t.subtasks.length) {
                  <div
                    class="mb-3 h-2 overflow-hidden rounded-full bg-surface-inset shadow-soft-inset"
                    role="progressbar"
                    aria-label="Subtask progress"
                    aria-valuemin="0"
                    aria-valuemax="100"
                    [attr.aria-valuenow]="percent()"
                  >
                    <div class="h-full rounded-full bg-abyssal transition-all duration-300 dark:bg-mint" [style.width.%]="percent()"></div>
                  </div>
                }
                <ul class="flex flex-col gap-1">
                  @for (s of t.subtasks; track s.id) {
                    <li class="flex items-center gap-2 rounded-xl px-1 py-1 hover:bg-surface-inset">
                      <button
                        type="button"
                        role="checkbox"
                        class="check-box"
                        [attr.aria-checked]="s.completed"
                        [attr.aria-label]="s.title"
                        (click)="tasks.toggleSubtask(t.id, s.id)"
                      >
                        @if (s.completed) { <app-icon name="check" [size]="14" /> }
                      </button>
                      <span class="min-w-0 flex-1 break-words text-sm" [class.line-through]="s.completed" [class.text-muted]="s.completed">{{ s.title }}</span>
                      <button type="button" class="icon-btn h-8 w-8" [attr.aria-label]="'Remove subtask ' + s.title" (click)="tasks.removeSubtask(t.id, s.id)">
                        <app-icon name="close" [size]="14" />
                      </button>
                    </li>
                  }
                </ul>
                <form class="mt-2 flex gap-2" (submit)="$event.preventDefault(); addInline(t.id, newSub)">
                  <input #newSub type="text" class="field-input" placeholder="Add a subtask" aria-label="New subtask" [maxLength]="limits.subtaskTitleMax" />
                  <button type="submit" class="btn-ghost shrink-0" aria-label="Add subtask"><app-icon name="plus" [size]="16" /></button>
                </form>
              </section>
            </div>
          } @else {
            <!-- ======================= EDIT / CREATE ======================= -->
            <form id="task-form" [formGroup]="form" (ngSubmit)="save()" class="flex flex-col gap-4" novalidate>
              <div>
                <label class="field-label" for="f-title">Title</label>
                <input
                  id="f-title"
                  type="text"
                  class="field-input"
                  formControlName="title"
                  data-autofocus
                  [maxLength]="limits.titleMax"
                  [attr.aria-invalid]="titleInvalid()"
                  [attr.aria-describedby]="titleInvalid() ? 'f-title-error' : null"
                />
                @if (titleInvalid()) {
                  <p id="f-title-error" class="field-error">A title is required.</p>
                }
              </div>

              <div>
                <label class="field-label" for="f-desc">Description</label>
                <textarea id="f-desc" rows="4" class="field-input" formControlName="description" [maxLength]="limits.descriptionMax"></textarea>
              </div>

              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="field-label" for="f-priority">Priority</label>
                  <select id="f-priority" class="field-input" formControlName="priorityCode">
                    @for (p of priorities; track p.code) {
                      <option [value]="p.code">{{ p.label }}</option>
                    }
                  </select>
                </div>
                <div>
                  <label class="field-label" for="f-status">Status</label>
                  <select id="f-status" class="field-input" formControlName="statusCode">
                    @for (s of statuses; track s.code) {
                      <option [value]="s.code">{{ s.label }}</option>
                    }
                  </select>
                </div>
                <div>
                  <label class="field-label" for="f-est">Est. Pomodoros</label>
                  <input id="f-est" type="number" class="field-input" formControlName="estimatedPomodoros" [min]="limits.estimatedMin" [max]="limits.estimatedMax" />
                </div>
                <div></div>
                <div>
                  <label class="field-label" for="f-date">Due date</label>
                  <app-date-picker inputId="f-date" ariaLabel="Due date" [date]="form.controls.dueDate.value" (dateChange)="setDueDate($event)" />
                </div>
                <div>
                  <label class="field-label" for="f-time">Due time</label>
                  <input id="f-time" type="time" class="field-input" formControlName="dueTime" />
                </div>
              </div>

              <fieldset>
                <legend class="field-label">Subtasks</legend>
                <ul class="flex flex-col gap-2">
                  @for (s of draftSubtasks(); track s.id; let i = $index) {
                    <li class="flex items-center gap-2">
                      <input
                        type="text"
                        class="field-input"
                        [value]="s.title"
                        [attr.aria-label]="'Subtask ' + (i + 1)"
                        [maxLength]="limits.subtaskTitleMax"
                        (input)="renameDraft(s.id, $any($event.target).value)"
                      />
                      <button type="button" class="icon-btn shrink-0" [attr.aria-label]="'Remove subtask ' + (i + 1)" (click)="removeDraft(s.id)">
                        <app-icon name="close" [size]="16" />
                      </button>
                    </li>
                  }
                </ul>
                @if (draftSubtasks().length < limits.subtasksMax) {
                  <button type="button" class="btn-ghost mt-2 !py-1.5 text-xs" (click)="addDraft()"><app-icon name="plus" [size]="14" /> Add subtask</button>
                }
              </fieldset>
            </form>
          }
        </div>

        <footer class="flex items-center justify-between gap-3 border-t border-card px-6 py-4">
          @if (mode() === 'view' && task(); as t) {
            <button type="button" class="btn-ghost text-danger" (click)="requestDelete.emit(t.id)"><app-icon name="trash" [size]="16" /> Delete</button>
            <button type="button" class="btn-primary" (click)="startEdit()"><app-icon name="edit" [size]="16" /> Edit details</button>
          } @else {
            <button type="button" class="btn-ghost" (click)="cancelEdit()">Cancel</button>
            <button type="submit" form="task-form" class="btn-primary" [disabled]="saving()">{{ saving() ? 'Saving…' : mode() === 'create' ? 'Create task' : 'Save changes' }}</button>
          }
        </footer>
      </aside>
    </div>
  `,
})
export class TaskDrawerComponent {
  protected readonly tasks = inject(TaskService);
  private readonly timer = inject(TimerService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  protected readonly ui = inject(UiService);
  private readonly fb = inject(FormBuilder).nonNullable;

  /** The task to show, or null to create a new one. */
  readonly taskId = input<string | null>(null);
  /** Column a new task starts in (create mode). */
  readonly initialStatus = input<StatusCode>('TODO');
  /** Due date a new task starts with (create mode), as YYYY-MM-DD. Used when adding from the calendar. */
  readonly initialDueDate = input('');
  /** Starting values for a new task (for example from the Copilot's task preview). */
  readonly prefill = input<Partial<TaskDraft> | null>(null);

  readonly close = output();
  readonly requestDelete = output<string>();
  /** Emits the new task's id after a task is created from this drawer. */
  readonly saved = output<string>();

  protected readonly statuses = STATUSES;
  protected readonly priorities = PRIORITIES;
  protected readonly limits = TASK_LIMITS;

  protected readonly mode = signal<Mode>('view');
  protected readonly saving = signal(false);
  protected readonly draftSubtasks = signal<Subtask[]>([]);

  protected readonly task = computed(() => this.tasks.byId(this.taskId()));
  protected readonly doneCount = computed(() => this.task()?.subtasks.filter((s) => s.completed).length ?? 0);
  protected readonly percent = computed(() => {
    const total = this.task()?.subtasks.length ?? 0;
    return total ? Math.round((this.doneCount() / total) * 100) : 0;
  });
  protected readonly overdue = computed(() => {
    const t = this.task();
    return !!t && t.statusCode !== 'DONE' && isOverdue(t.dueDate, t.dueTime);
  });
  protected readonly due = computed(() => {
    const t = this.task();
    return t ? formatDue(t.dueDate, t.dueTime) : '';
  });

  protected readonly form = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(TASK_LIMITS.titleMax), (c: { value: string }) => (c.value.trim() ? null : { required: true })]],
    description: [''],
    statusCode: ['TODO' as StatusCode],
    priorityCode: ['MEDIUM' as 'HIGH' | 'MEDIUM' | 'LOW'],
    estimatedPomodoros: [2, [Validators.min(TASK_LIMITS.estimatedMin), Validators.max(TASK_LIMITS.estimatedMax)]],
    dueDate: [''],
    dueTime: [''],
  });

  constructor() {
    effect(() => {
      const id = this.taskId();
      untracked(() => {
        if (id === null) {
          this.mode.set('create');
          const p = this.prefill();
          this.form.reset({
            title: p?.title ?? '',
            description: p?.description ?? '',
            statusCode: p?.statusCode ?? this.initialStatus(),
            priorityCode: p?.priorityCode ?? 'MEDIUM',
            estimatedPomodoros: p?.estimatedPomodoros ?? 2,
            dueDate: p?.dueDate ?? this.initialDueDate(),
            dueTime: p?.dueTime ?? '',
          });
          this.syncTimeEnabled();
          this.draftSubtasks.set((p?.subtasks ?? []).map((s) => ({ ...s })));
        } else {
          this.mode.set('view');
        }
      });
    });
    // If the open task disappears (deleted elsewhere), close the drawer.
    effect(() => {
      if (this.taskId() !== null && this.mode() !== 'create' && !this.task()) untracked(() => this.close.emit());
    });
  }

  protected priorityLabel = (code: string) => PRIORITIES.find((p) => p.code === code)?.label ?? code;

  protected titleInvalid(): boolean {
    const c = this.form.controls.title;
    return c.invalid && (c.touched || c.dirty);
  }

  // ---------------------------------------------------------------- view actions

  protected changeStatus(status: StatusCode): void {
    const id = this.taskId();
    if (id) void this.tasks.move(id, status, 0);
  }

  protected addInline(taskId: string, input: HTMLInputElement): void {
    void this.tasks.addSubtask(taskId, input.value);
    input.value = '';
    input.focus();
  }

  protected async focusOnTask(id: string): Promise<void> {
    this.timer.bindTask(id);
    if (this.timer.mode() !== 'Focus') this.timer.setMode('Focus');
    this.close.emit();
    await this.router.navigate(['/pomodoro']);
    await this.timer.start();
  }

  // ---------------------------------------------------------------- edit actions

  protected startEdit(): void {
    const t = this.task();
    if (!t) return;
    this.form.reset({
      title: t.title,
      description: t.description,
      statusCode: t.statusCode,
      priorityCode: t.priorityCode,
      estimatedPomodoros: t.estimatedPomodoros,
      dueDate: t.dueDate ?? '',
      dueTime: t.dueTime ?? '',
    });
    this.draftSubtasks.set(t.subtasks.map((s) => ({ ...s })));
    this.syncTimeEnabled();
    this.mode.set('edit');
  }

  protected setDueDate(date: string): void {
    this.form.controls.dueDate.setValue(date);
    this.form.controls.dueDate.markAsDirty();
    this.syncTimeEnabled();
  }

  /** A due time only makes sense with a due date. */
  private syncTimeEnabled(): void {
    const time = this.form.controls.dueTime;
    if (this.form.controls.dueDate.value) time.enable({ emitEvent: false });
    else time.disable({ emitEvent: false });
  }

  protected cancelEdit(): void {
    if (this.mode() === 'create') this.close.emit();
    else this.mode.set('view');
  }

  protected requestClose(): void {
    this.close.emit();
  }

  protected addDraft(): void {
    this.draftSubtasks.update((l) => [...l, { id: newId(), title: '', completed: false }]);
    queueMicrotask(() => {
      const inputs = document.querySelectorAll<HTMLInputElement>('fieldset input[type="text"]');
      inputs[inputs.length - 1]?.focus();
    });
  }

  protected renameDraft(id: string, title: string): void {
    this.draftSubtasks.update((l) => l.map((s) => (s.id === id ? { ...s, title } : s)));
  }

  protected removeDraft(id: string): void {
    this.draftSubtasks.update((l) => l.filter((s) => s.id !== id));
  }

  protected async save(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    try {
      const v = this.form.getRawValue();
      const draft = {
        title: v.title,
        description: v.description,
        statusCode: v.statusCode,
        priorityCode: v.priorityCode,
        estimatedPomodoros: Number(v.estimatedPomodoros),
        dueDate: v.dueDate || null,
        dueTime: v.dueDate && v.dueTime ? v.dueTime : null,
        subtasks: this.draftSubtasks(),
      };
      if (this.mode() === 'create') {
        const created = await this.tasks.create(draft);
        this.saved.emit(created.id);
        this.toast.show('Task created');
        this.close.emit();
      } else {
        const id = this.taskId();
        if (id) await this.tasks.update(id, draft);
        this.mode.set('view');
      }
    } finally {
      this.saving.set(false);
    }
  }
}
