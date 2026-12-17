import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { DialogDirective } from '../../components/dialog.directive';
import { IconComponent } from '../../components/icon.component';
import { AiSource } from '../../models/ai.models';
import { AiService } from '../../services/ai.service';
import { NoteService } from '../../services/note.service';
import { ToastService } from '../../services/toast.service';

interface Item {
  id: number;
  text: string;
  selected: boolean;
}

/** Summarizes the open note and offers its action items as tasks. Nothing is saved until the user chooses. */
@Component({
  selector: 'app-note-summary-dialog',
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
        aria-labelledby="summary-title"
        class="relative flex max-h-[88vh] w-full max-w-lg flex-col rounded-3xl border border-card bg-surface shadow-soft-lg"
      >
        <header class="flex items-start justify-between gap-4 px-6 pt-6">
          <h2 id="summary-title" class="font-display text-xl font-bold tracking-tight">Note summary</h2>
          <button type="button" class="icon-btn -mr-2 -mt-2" aria-label="Close" (click)="close.emit()"><app-icon name="close" /></button>
        </header>

        <div class="mt-4 flex-1 overflow-y-auto px-6">
          @if (loading()) {
            <p class="py-10 text-center text-sm text-muted" role="status"><span class="thinking">Reading your note…</span></p>
          } @else {
            <div class="mb-3 flex flex-wrap items-center gap-2">
              <span class="badge">{{ source() === 'cloud' ? 'Cloud AI' : 'Local helper' }}</span>
              @if (notice()) {
                <span class="text-xs text-muted" role="status">{{ notice() }}</span>
              }
            </div>

            <p class="whitespace-pre-wrap break-words text-sm leading-relaxed">{{ summary() }}</p>

            <h3 class="field-label mt-5">Action items</h3>
            @if (items().length === 0) {
              <p class="text-sm text-muted">No action items found.</p>
            } @else {
              <ul class="flex flex-col gap-2" role="list">
                @for (item of items(); track item.id; let i = $index) {
                  <li class="flex items-center gap-2">
                    <button type="button" role="checkbox" class="check-box" [attr.aria-checked]="item.selected" [attr.aria-label]="item.text" (click)="toggle(item.id)">
                      @if (item.selected) { <app-icon name="check" [size]="14" /> }
                    </button>
                    <span class="min-w-0 flex-1 break-words text-sm">{{ item.text }}</span>
                  </li>
                }
              </ul>
            }
          }
        </div>

        <footer class="flex flex-wrap items-center justify-between gap-3 px-6 py-5">
          <button type="button" class="btn-ghost" [disabled]="loading() || !summary()" (click)="insert()">Insert summary into note</button>
          <div class="flex gap-3">
            <button type="button" class="btn-ghost" data-autofocus (click)="close.emit()">Close</button>
            <button type="button" class="btn-primary" [disabled]="loading() || selectedCount() === 0" (click)="createTasks()">
              Create {{ selectedCount() }} {{ selectedCount() === 1 ? 'task' : 'tasks' }}
            </button>
          </div>
        </footer>
      </div>
    </div>
  `,
})
export class NoteSummaryDialogComponent {
  private readonly ai = inject(AiService);
  private readonly notes = inject(NoteService);
  private readonly toast = inject(ToastService);

  readonly noteId = input.required<string>();
  readonly noteTitle = input('');
  readonly content = input.required<string>();
  /** Asks the notepad to append the summary to the note text. */
  readonly insertSummary = output<string>();
  readonly close = output();

  protected readonly loading = signal(true);
  protected readonly summary = signal('');
  protected readonly items = signal<Item[]>([]);
  protected readonly source = signal<AiSource>('local');
  protected readonly notice = signal('');
  private nextId = 1;

  constructor() {
    queueMicrotask(() => void this.load());
  }

  protected selectedCount(): number {
    return this.items().filter((i) => i.selected).length;
  }

  private async load(): Promise<void> {
    const result = await this.ai.summarizeNote(this.noteTitle(), this.content());
    this.summary.set(result.value.summary);
    this.items.set(result.value.actionItems.map((text) => ({ id: this.nextId++, text, selected: true })));
    this.source.set(result.source);
    this.notice.set(result.notice ?? '');
    this.loading.set(false);
  }

  protected toggle(id: number): void {
    this.items.update((list) => list.map((i) => (i.id === id ? { ...i, selected: !i.selected } : i)));
  }

  protected insert(): void {
    this.insertSummary.emit(this.summary());
    this.toast.show('Summary added to the end of the note');
    this.close.emit();
  }

  protected async createTasks(): Promise<void> {
    const texts = this.items().filter((i) => i.selected).map((i) => i.text);
    const { created, skipped } = await this.notes.createTasksFromTexts(this.noteId(), texts);
    this.toast.show(
      created
        ? `Created ${created} ${created === 1 ? 'task' : 'tasks'}${skipped ? ` (${skipped} already existed)` : ''}`
        : 'Those items were already turned into tasks',
    );
    this.close.emit();
  }
}
