import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, effect, inject, signal, untracked, viewChild, Injector } from '@angular/core';
import { Router } from '@angular/router';
import { ConfirmDialogComponent } from '../components/confirm-dialog.component';
import { DialogDirective } from '../components/dialog.directive';
import { IconComponent } from '../components/icon.component';
import { AiMessage, MAX_MESSAGE_LENGTH, TaskPreview } from '../models/ai.models';
import { TaskDraft } from '../models/task.models';
import { AiService } from '../services/ai.service';
import { TaskService } from '../services/task.service';
import { TimerService } from '../services/timer.service';
import { ToastService } from '../services/toast.service';
import { UiService } from '../services/ui.service';
import { formatDue } from '../utils/dates';
import { HELP_TEXT, classifyIntent } from '../utils/local-ai';
import { TaskDrawerComponent } from '../views/kanban/task-drawer.component';

const CHIPS = [
  { label: 'Schedule tomorrow', prefill: 'Add task  tomorrow at 9am' },
  { label: 'Focus next', send: 'What should I focus on next?' },
  { label: 'Deconstruct task', send: 'Deconstruct a task' },
];

@Component({
  selector: 'app-copilot',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DialogDirective, IconComponent, ConfirmDialogComponent, TaskDrawerComponent],
  template: `
    <button
      type="button"
      class="ai-fab"
      aria-label="Open Aether Copilot"
      aria-haspopup="dialog"
      [attr.aria-expanded]="ui.copilotOpen()"
      title="Copilot (Ctrl+J)"
      (click)="ui.copilotOpen.set(true)"
    >
      <app-icon name="sparkles" [size]="24" />
    </button>

    @if (ui.copilotOpen()) {
      <div class="fixed inset-0 z-40">
        <div class="absolute inset-0 bg-midnight-nebula/30" (click)="close()"></div>

        <aside
          appDialog
          (dialogClose)="close()"
          role="dialog"
          aria-modal="true"
          aria-labelledby="copilot-title"
          class="drawer-enter absolute inset-y-0 right-0 flex w-full flex-col border-l border-card bg-canvas/90 shadow-soft-lg backdrop-blur-md sm:w-96"
        >
          <!-- ------------------------------------------------------------ header -->
          <header class="border-b border-card px-4 py-3">
            <div class="flex items-center justify-between gap-2">
              <div class="flex min-w-0 items-center gap-2">
                <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-celeste text-ancient-forest shadow-soft-sm" aria-hidden="true">
                  <app-icon name="sparkles" [size]="16" />
                </span>
                <h2 id="copilot-title" class="truncate font-display text-lg font-bold tracking-tight">Aether Copilot</h2>
              </div>
              <div class="flex shrink-0 items-center">
                <button type="button" class="icon-btn" aria-label="Copilot settings" [attr.aria-expanded]="settingsOpen()" aria-controls="copilot-settings" (click)="settingsOpen.set(!settingsOpen())">
                  <app-icon name="sliders" />
                </button>
                <button type="button" class="icon-btn" aria-label="Close Copilot" data-autofocus (click)="close()"><app-icon name="close" /></button>
              </div>
            </div>
            <p class="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
              <span class="badge" [attr.data-mode]="ai.mode()">{{ ai.mode() === 'cloud' ? 'Cloud AI' : 'Local helper' }}</span>
              @if (ai.mode() === 'local' && ai.localReason()) {
                <span>{{ ai.localReason() }}</span>
              }
              @if (!ai.online()) {
                <span class="font-semibold">Offline</span>
              }
            </p>
          </header>

          <!-- ------------------------------------------------------------ settings -->
          @if (settingsOpen()) {
            <section id="copilot-settings" class="border-b border-card bg-surface/80 px-4 py-3 text-sm" aria-label="Copilot settings">
              <div class="flex items-start justify-between gap-3">
                <div>
                  <p class="font-semibold" id="cloud-switch-label">Use cloud AI (Gemini)</p>
                  <p class="mt-0.5 text-xs text-muted" id="cloud-switch-help">
                    Off by default. When on, the text you send here and the tasks or notes you ask about are sent to Google's Gemini API to write answers.
                    On Google's free tier, Google may use this content to improve its products, so avoid sending anything sensitive.
                    You can turn this off at any time; the local helper works without it.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  class="check-box !h-6 !w-11 shrink-0 !rounded-full"
                  aria-labelledby="cloud-switch-label"
                  aria-describedby="cloud-switch-help"
                  [attr.aria-checked]="!!ai.status()?.consent"
                  [disabled]="consentBusy() || !ai.status()?.available"
                  (click)="toggleConsent()"
                >
                  <span class="block h-4 w-4 rounded-full bg-white shadow transition-transform" [class.translate-x-2.5]="ai.status()?.consent" [class.-translate-x-2.5]="!ai.status()?.consent"></span>
                </button>
              </div>
              @if (ai.status(); as s) {
                @if (!s.available) {
                  <p class="mt-2 text-xs text-muted">Cloud AI is not available on this server, so the local helper is used.</p>
                } @else {
                  <p class="mt-2 text-xs text-muted">Used {{ s.used }} of {{ s.limit }} today. Resets at {{ resetTime() }}.</p>
                }
              } @else {
                <p class="mt-2 text-xs text-muted">Could not reach the server to check cloud AI. The local helper is being used.</p>
              }
              @if (consentError()) {
                <p class="field-error" role="alert">{{ consentError() }}</p>
              }
              <button type="button" class="btn-ghost mt-3 !px-3 !py-1.5 text-xs" [disabled]="ai.messages().length === 0" (click)="confirmClear.set(true)">
                <app-icon name="trash" [size]="14" /> Clear chat history
              </button>
            </section>
          }

          <!-- ------------------------------------------------------------ messages -->
          <div #log class="flex-1 space-y-3 overflow-y-auto px-4 py-4" role="log" aria-live="polite" aria-relevant="additions" aria-label="Conversation">
            @if (ai.messages().length === 0 && !busy()) {
              <div class="rounded-2xl border border-dashed border-card px-4 py-6 text-center text-sm text-muted">
                <p class="font-semibold text-primary">How can I help?</p>
                <p class="mt-1">{{ help }}</p>
              </div>
            }

            @for (m of ai.messages(); track m.id) {
              <div class="flex" [class.justify-end]="m.role === 'user'">
                <div class="max-w-[88%] min-w-0" [class]="m.role === 'user' ? 'bubble-user' : 'bubble-ai'">
                  <p class="whitespace-pre-wrap break-words text-sm">{{ m.text }}</p>

                  @if (m.notice) {
                    <p class="mt-1.5 text-xs text-muted">{{ m.notice }}</p>
                  }

                  @if (m.kind === 'taskPreview' && m.taskPreview; as p) {
                    <div class="mt-2 rounded-xl border border-card bg-surface-inset p-3 text-sm" [attr.data-state]="p.state">
                      <p class="break-words font-semibold" [class.line-through]="p.state === 'dismissed'">{{ p.title }}</p>
                      <dl class="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs text-muted">
                        <dt>Priority</dt><dd class="text-primary">{{ priorityLabel(p) }}</dd>
                        <dt>Estimate</dt><dd class="text-primary">{{ p.estimatedPomodoros }} {{ p.estimatedPomodoros === 1 ? 'Pomodoro' : 'Pomodoros' }}</dd>
                        <dt>Due</dt><dd class="text-primary">{{ dueText(p) }}</dd>
                      </dl>
                      @if (p.dateStatus === 'unclear') {
                        <p class="mt-1.5 text-xs text-muted">I could not tell which date you meant, so this task has no due date.</p>
                      }
                      @if (p.state === 'pending') {
                        <div class="mt-2.5 flex flex-wrap gap-2">
                          <button type="button" class="btn-primary !px-3 !py-1.5 text-xs" (click)="addPreview(m)">Add to Kanban</button>
                          <button type="button" class="btn-ghost !px-3 !py-1.5 text-xs" (click)="editPreview(m)">Edit before adding</button>
                          <button type="button" class="btn-ghost !px-3 !py-1.5 text-xs" (click)="dismissPreview(m)">Dismiss</button>
                        </div>
                      } @else {
                        <p class="mt-2 text-xs font-semibold">{{ p.state === 'added' ? 'Added to your board.' : 'Dismissed.' }}</p>
                      }
                    </div>
                  }

                  @if (m.kind === 'recommendation' && m.recommendation; as r) {
                    <button type="button" class="btn-primary mt-2 !px-3 !py-1.5 text-xs" (click)="startFocus(r.taskId)">
                      <app-icon name="timer" [size]="14" /> Start focus timer on this
                    </button>
                  }

                  @if (m.kind === 'deconstructPick' && m.picks) {
                    <div class="mt-2 flex flex-col gap-1.5">
                      @for (pick of m.picks; track pick.taskId) {
                        <button type="button" class="btn-ghost !justify-start !px-3 !py-1.5 text-left text-xs" (click)="deconstruct(pick.taskId)">{{ pick.title }}</button>
                      }
                    </div>
                  }

                  @if (m.role === 'assistant' && m.source) {
                    <p class="mt-1.5 text-[0.7rem] uppercase tracking-wide text-muted">{{ m.source === 'cloud' ? 'Cloud AI' : 'Local helper' }}</p>
                  }
                </div>
              </div>
            }

            @if (busy()) {
              <div class="bubble-ai max-w-[60%]" role="status"><span class="thinking text-sm">Thinking…</span></div>
            }
          </div>

          <!-- ------------------------------------------------------------ composer -->
          <div class="border-t border-card px-4 pb-4 pt-3">
            <div class="mb-2 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Quick prompts">
              @for (chip of chips; track chip.label) {
                <button type="button" class="chip" (click)="useChip(chip)">{{ chip.label }}</button>
              }
            </div>
            <form class="flex items-end gap-2" (submit)="$event.preventDefault(); send()">
              <label for="copilot-input" class="sr-only">Message to Copilot</label>
              <textarea
                #box
                id="copilot-input"
                rows="2"
                class="field-input max-h-32 min-h-[2.75rem] flex-1 resize-none"
                placeholder="Ask, or type: Add task call Sam friday 3pm"
                [maxLength]="maxLength"
                [value]="input()"
                (input)="input.set($any($event.target).value)"
                (keydown.enter)="onEnter($event)"
              ></textarea>
              <button type="submit" class="btn-primary !px-3 !py-2.5" aria-label="Send message" [disabled]="busy() || !input().trim()">
                <app-icon name="send" [size]="18" />
              </button>
            </form>
          </div>
        </aside>
      </div>
    }

    @if (confirmClear()) {
      <app-confirm-dialog
        title="Clear chat history?"
        message="This removes the conversation from this device. Tasks you already added stay on your board."
        confirmLabel="Clear"
        [danger]="true"
        (confirm)="clearHistory()"
        (cancel)="confirmClear.set(false)"
      />
    }

    @if (editing(); as e) {
      <app-task-drawer [taskId]="null" [prefill]="e.prefill" (saved)="onEditedSaved(e.messageId)" (close)="editing.set(null)" />
    }
  `,
  styles: `
    .bubble-user {
      border-radius: 1rem 1rem 0.25rem 1rem;
      border: 1px solid var(--border-card);
      background: var(--surface-inset);
      padding: 0.6rem 0.8rem;
      box-shadow: var(--shadow-inset);
    }
    .bubble-ai {
      border-radius: 1rem 1rem 1rem 0.25rem;
      border: 1px solid var(--border-card);
      background: var(--surface);
      padding: 0.6rem 0.8rem;
      box-shadow: var(--shadow-sm);
    }
    .chip {
      flex-shrink: 0;
      border-radius: 9999px;
      border: 1px solid var(--border-card);
      background: var(--surface);
      padding: 0.3rem 0.75rem;
      font-size: 0.75rem;
      font-weight: 600;
      white-space: nowrap;
      transition: background-color 150ms ease;
    }
    .chip:hover {
      background: var(--surface-inset);
    }
  `,
})
export class CopilotComponent {
  protected readonly ai = inject(AiService);
  protected readonly ui = inject(UiService);
  private readonly tasks = inject(TaskService);
  private readonly timer = inject(TimerService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  private readonly log = viewChild<ElementRef<HTMLElement>>('log');
  private readonly box = viewChild<ElementRef<HTMLTextAreaElement>>('box');

  protected readonly chips = CHIPS;
  protected readonly help = HELP_TEXT;
  protected readonly maxLength = MAX_MESSAGE_LENGTH;

  protected readonly input = signal('');
  protected readonly busy = signal(false);
  protected readonly settingsOpen = signal(false);
  protected readonly consentBusy = signal(false);
  protected readonly consentError = signal('');
  protected readonly confirmClear = signal(false);
  protected readonly editing = signal<{ messageId: string; prefill: Partial<TaskDraft> } | null>(null);

  protected readonly resetTime = computed(() => {
    const at = this.ai.status()?.resetsAt;
    return at ? new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
  });

  constructor() {
    // Opening the Copilot refreshes the allowance and consent from the server and jumps to the latest message.
    effect(() => {
      if (!this.ui.copilotOpen()) return;
      untracked(() => {
        void this.ai.refreshStatus();
        this.scrollToEnd();
      });
    });
    effect(() => {
      this.ai.messages().length;
      this.busy();
      untracked(() => this.scrollToEnd());
    });
  }

  protected close(): void {
    this.ui.copilotOpen.set(false);
    this.settingsOpen.set(false);
  }

  private scrollToEnd(): void {
    afterNextRender(
      () => {
        const el = this.log()?.nativeElement;
        if (el) el.scrollTop = el.scrollHeight;
      },
      { injector: this.injector },
    );
  }

  // ------------------------------------------------------------------------------------------ settings
  protected async toggleConsent(): Promise<void> {
    this.consentBusy.set(true);
    this.consentError.set('');
    const ok = await this.ai.setConsent(!this.ai.status()?.consent);
    if (!ok) this.consentError.set('Could not save that choice. Check your connection and try again.');
    this.consentBusy.set(false);
  }

  protected async clearHistory(): Promise<void> {
    this.confirmClear.set(false);
    await this.ai.clearHistory();
    this.toast.show('Chat history cleared');
  }

  // ------------------------------------------------------------------------------------------ sending
  protected useChip(chip: (typeof CHIPS)[number]): void {
    if ('send' in chip && chip.send) {
      void this.send(chip.send);
      return;
    }
    // A template to finish: put the cursor right after "task" so the user can type the title.
    this.input.set(chip.prefill ?? '');
    afterNextRender(
      () => {
        const el = this.box()?.nativeElement;
        if (!el) return;
        el.focus();
        const at = (chip.prefill ?? '').indexOf('task') + 5;
        el.setSelectionRange(at, at);
      },
      { injector: this.injector },
    );
  }

  protected onEnter(event: Event): void {
    const e = event as KeyboardEvent;
    if (e.shiftKey || e.isComposing) return; // Shift+Enter inserts a new line
    e.preventDefault();
    void this.send();
  }

  protected async send(preset?: string): Promise<void> {
    const text = (preset ?? this.input()).trim().slice(0, MAX_MESSAGE_LENGTH);
    if (!text || this.busy()) return;
    this.input.set('');
    this.busy.set(true);
    try {
      await this.ai.addMessage({ role: 'user', kind: 'text', text });
      await this.respond(text);
    } finally {
      this.busy.set(false);
    }
  }

  private async respond(text: string): Promise<void> {
    switch (classifyIntent(text)) {
      case 'create': {
        const r = await this.ai.parseTask(text);
        const preview: TaskPreview = { ...r.value, state: 'pending', source: r.source };
        await this.ai.addMessage({
          role: 'assistant',
          kind: 'taskPreview',
          text: 'Here is the task I understood. Check it before adding.',
          taskPreview: preview,
          source: r.source,
          ...(r.notice ? { notice: r.notice } : {}),
        });
        return;
      }
      case 'recommend': {
        const ranked = this.ai.recommend();
        const top = ranked[0];
        if (!top) {
          await this.ai.addMessage({ role: 'assistant', kind: 'text', text: 'You have no open tasks. Add one, or type "Add task …".', source: 'local' });
          return;
        }
        const others = ranked.slice(1, 3).map((r) => `“${r.task.title}”`);
        await this.ai.addMessage({
          role: 'assistant',
          kind: 'recommendation',
          text: `Focus on “${top.task.title}”. ${top.reason}${others.length ? ` After that: ${others.join(', then ')}.` : ''}`,
          recommendation: { taskId: top.task.id, title: top.task.title, reason: top.reason },
          source: 'local',
        });
        return;
      }
      case 'deconstruct': {
        const picks = this.ai
          .recommend()
          .slice(0, 5)
          .map((r) => ({ taskId: r.task.id, title: r.task.title }));
        await this.ai.addMessage(
          picks.length
            ? { role: 'assistant', kind: 'deconstructPick', text: 'Which task should I break down?', picks, source: 'local' }
            : { role: 'assistant', kind: 'text', text: 'You have no open tasks to break down yet.', source: 'local' },
        );
        return;
      }
      case 'summarize':
        await this.ai.addMessage({ role: 'assistant', kind: 'text', text: 'Open the note in the Notepad and use Summarize there; I will summarize it and list its action items.', source: 'local' });
        return;
      case 'help':
        await this.ai.addMessage({ role: 'assistant', kind: 'text', text: HELP_TEXT, source: 'local' });
        return;
      default: {
        const r = await this.ai.chat(text);
        await this.ai.addMessage({ role: 'assistant', kind: 'text', text: r.value, source: r.source, ...(r.notice ? { notice: r.notice } : {}) });
      }
    }
  }

  // ------------------------------------------------------------------------------------------ message actions
  protected priorityLabel(p: TaskPreview): string {
    return p.priorityCode === 'HIGH' ? 'High' : p.priorityCode === 'LOW' ? 'Low' : 'Medium';
  }

  protected dueText(p: TaskPreview): string {
    return p.dueDate ? formatDue(p.dueDate, p.dueTime) : 'No due date';
  }

  private draftOf(p: TaskPreview): TaskDraft {
    return {
      title: p.title,
      description: '',
      statusCode: 'TODO',
      priorityCode: p.priorityCode,
      estimatedPomodoros: p.estimatedPomodoros,
      dueDate: p.dueDate,
      dueTime: p.dueTime,
      subtasks: [],
    };
  }

  private async setPreviewState(m: AiMessage, state: TaskPreview['state']): Promise<void> {
    if (m.taskPreview) await this.ai.updateMessage(m.id, { taskPreview: { ...m.taskPreview, state } });
  }

  protected async addPreview(m: AiMessage): Promise<void> {
    if (!m.taskPreview || m.taskPreview.state !== 'pending') return;
    await this.tasks.create(this.draftOf(m.taskPreview));
    await this.setPreviewState(m, 'added');
    this.toast.show('Task added to the board', { actionLabel: 'Open board', action: () => void this.router.navigate(['/kanban']) });
  }

  protected editPreview(m: AiMessage): void {
    if (!m.taskPreview) return;
    this.editing.set({ messageId: m.id, prefill: this.draftOf(m.taskPreview) });
  }

  protected onEditedSaved(messageId: string): void {
    const m = this.ai.messages().find((x) => x.id === messageId);
    if (m) void this.setPreviewState(m, 'added');
  }

  protected dismissPreview(m: AiMessage): void {
    void this.setPreviewState(m, 'dismissed');
  }

  protected async startFocus(taskId: string): Promise<void> {
    this.timer.bindTask(taskId);
    if (this.timer.mode() !== 'Focus') this.timer.setMode('Focus');
    this.close();
    await this.router.navigate(['/pomodoro']);
    await this.timer.start();
  }

  protected deconstruct(taskId: string): void {
    this.ui.deconstructTaskId.set(taskId);
  }
}
