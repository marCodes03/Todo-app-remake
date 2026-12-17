import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { ConfirmDialogComponent } from '../../components/confirm-dialog.component';
import { PageHeaderComponent } from '../../components/page-header.component';
import { IconComponent } from '../../components/icon.component';
import { NOTE_LIMITS, Note } from '../../models/note.models';
import { NoteService } from '../../services/note.service';
import { SearchService, matchesQuery } from '../../services/search.service';
import { ToastService } from '../../services/toast.service';
import { Autosaver } from '../../utils/autosave';
import { relativeTime } from '../../utils/relative-time';
import { MarkdownPreviewComponent } from './markdown-preview.component';
import { NoteSummaryDialogComponent } from './note-summary-dialog.component';

interface Draft {
  id: string;
  title: string;
  content: string;
}

const SAVE_DELAY_MS = 300;

@Component({
  selector: 'app-notepad',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, MarkdownPreviewComponent, ConfirmDialogComponent, PageHeaderComponent, NoteSummaryDialogComponent],
  template: `
    <app-page-header title="Notepad" subtitle="Capture ideas in Markdown" />

    @if (notes.count() === 0) {
      <section class="bento-card mx-auto mt-6 flex max-w-xl flex-col items-center gap-4 p-10 text-center">
        <span class="flex h-14 w-14 items-center justify-center rounded-2xl bg-celeste text-ancient-forest shadow-soft-sm">
          <app-icon name="notepad" [size]="28" />
        </span>
        <h2 class="font-display text-2xl font-bold tracking-tight">No notes yet</h2>
        <p class="text-sm text-muted">Capture ideas in Markdown. Notes save automatically, and unchecked checklist items can become tasks.</p>
        <div class="flex flex-wrap justify-center gap-3">
          <button type="button" class="btn-primary" (click)="newNote()"><app-icon name="plus" [size]="16" /> Create your first note</button>
          <button type="button" class="btn-ghost" (click)="addWelcome()">Add a welcome note</button>
        </div>
      </section>
    } @else {
      <div class="grid gap-4 md:grid-cols-[18rem_minmax(0,1fr)]">
        <!-- ============================ list ============================ -->
        <aside class="bento-card flex max-h-64 flex-col overflow-hidden md:max-h-none md:min-h-[32rem]" aria-label="Notes">
          <div class="flex items-center justify-between gap-2 border-b border-card p-3">
            <h2 class="font-display text-base font-bold tracking-tight">Notes <span class="font-mono text-xs text-muted">({{ notes.count() }})</span></h2>
            <button type="button" class="btn-primary !px-3 !py-1.5 text-xs" (click)="newNote()"><app-icon name="plus" [size]="14" /> New note</button>
          </div>
          <ul class="flex-1 overflow-y-auto p-2" role="list">
            @for (n of visibleNotes(); track n.id) {
              <li>
                <button
                  type="button"
                  class="note-row"
                  [attr.aria-current]="n.id === selectedId() ? 'true' : null"
                  (click)="select(n.id)"
                >
                  <span class="block truncate text-sm font-semibold">{{ n.title.trim() || 'Untitled' }}</span>
                  <span class="mt-0.5 block truncate text-xs text-muted">{{ excerpt(n) }}</span>
                  <span class="mt-1 block text-xs text-muted">{{ ago(n) }}</span>
                </button>
              </li>
            } @empty {
              <li class="px-3 py-8 text-center text-sm text-muted">No notes match your search.</li>
            }
          </ul>
        </aside>

        <!-- ============================ editor ============================ -->
        <section class="bento-card flex min-h-[32rem] min-w-0 flex-col" aria-label="Note editor">
          @if (selected(); as note) {
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-card px-4 py-3">
              <div class="segmented" role="group" aria-label="Editor mode">
                <button type="button" [attr.aria-pressed]="mode() === 'edit'" (click)="setMode('edit')">Edit</button>
                <button type="button" [attr.aria-pressed]="mode() === 'preview'" (click)="setMode('preview')">Preview</button>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="font-mono text-xs text-muted">{{ wordCount() }} {{ wordCount() === 1 ? 'word' : 'words' }}</span>
                <span class="text-xs" [class.text-danger]="saveStatus() === 'error'" [class.text-muted]="saveStatus() !== 'error'">{{ statusLabel() }}</span>
                <button type="button" class="btn-ghost !px-3 !py-1.5 text-xs" (click)="extract()"><app-icon name="check" [size]="14" /> Extract tasks</button>
                <button type="button" class="btn-ghost !px-3 !py-1.5 text-xs" [disabled]="!content().trim()" (click)="summarizing.set(true)"><app-icon name="sparkles" [size]="14" /> Summarize</button>
                <button type="button" class="icon-btn h-8 w-8 text-danger" aria-label="Delete note" (click)="confirmDelete.set(true)"><app-icon name="trash" [size]="16" /></button>
              </div>
            </div>

            <div class="flex min-h-0 flex-1 flex-col px-4 pb-4 pt-3">
              <input
                #titleBox
                type="text"
                class="w-full bg-transparent font-display text-2xl font-bold tracking-tight outline-none placeholder:text-muted"
                placeholder="Untitled"
                aria-label="Note title"
                [maxLength]="limits.titleMax"
                [value]="title()"
                (input)="onTitle($any($event.target).value)"
                (blur)="flush()"
              />

              <!-- The textarea stays in the DOM in Preview mode (just hidden), so scroll position and caret survive toggling. -->
              <textarea
                #body
                class="mt-3 min-h-[22rem] w-full flex-1 resize-none bg-transparent text-sm leading-relaxed outline-none placeholder:text-muted"
                [class.hidden]="mode() === 'preview'"
                placeholder="Start writing... Markdown is supported."
                aria-label="Note body"
                [maxLength]="limits.contentMax"
                [value]="content()"
                (input)="onContent($any($event.target).value)"
                (blur)="flush()"
              ></textarea>

              @if (mode() === 'preview') {
                <div class="mt-3 flex-1 overflow-y-auto" tabindex="0" aria-label="Rendered note">
                  @if (content().trim()) {
                    <app-markdown-preview [source]="content()" />
                  } @else {
                    <p class="text-sm text-muted">Nothing to preview yet.</p>
                  }
                </div>
              }

              @if (nearLimit()) {
                <p class="mt-2 text-xs text-muted" [class.text-danger]="content().length >= limits.contentMax">
                  {{ content().length.toLocaleString() }} / {{ limits.contentMax.toLocaleString() }} characters
                </p>
              }
            </div>
          } @else {
            <p class="m-auto px-6 py-16 text-center text-sm text-muted">Select a note, or create a new one.</p>
          }
        </section>
      </div>
    }

    @if (summarizing() && selected(); as note) {
      <app-note-summary-dialog
        [noteId]="note.id"
        [noteTitle]="title()"
        [content]="content()"
        (insertSummary)="insertSummary($event)"
        (close)="summarizing.set(false)"
      />
    }

    <div class="sr-only" role="status" aria-live="polite">{{ saveStatus() === 'error' ? 'The note could not be saved. Retrying.' : '' }}</div>

    @if (confirmDelete() && selected(); as note) {
      <app-confirm-dialog
        title="Delete this note?"
        [message]="'“' + (note.title.trim() || 'Untitled') + '” will be removed. You can undo this right after.'"
        confirmLabel="Delete"
        [danger]="true"
        (confirm)="deleteSelected()"
        (cancel)="confirmDelete.set(false)"
      />
    }
  `,
  styles: `
    .note-row {
      display: block;
      width: 100%;
      border-radius: 0.9rem;
      border: 1px solid transparent;
      padding: 0.6rem 0.75rem;
      text-align: left;
      transition: background-color 150ms ease;
    }
    .note-row:hover {
      background-color: var(--surface-inset);
    }
    .note-row[aria-current='true'] {
      background-color: var(--nav-active-bg);
      color: var(--nav-active-fg);
      box-shadow: var(--shadow-sm);
    }
    .note-row[aria-current='true'] span {
      color: inherit;
    }
  `,
})
export class NotepadComponent {
  protected readonly notes = inject(NoteService);
  private readonly search = inject(SearchService);
  private readonly toast = inject(ToastService);
  private readonly document = inject(DOCUMENT);

  protected readonly limits = NOTE_LIMITS;
  private readonly titleBox = viewChild<ElementRef<HTMLInputElement>>('titleBox');

  protected readonly selectedId = signal<string | null>(null);
  protected readonly mode = signal<'edit' | 'preview'>('edit');
  protected readonly title = signal('');
  protected readonly content = signal('');
  protected readonly confirmDelete = signal(false);
  protected readonly summarizing = signal(false);
  private readonly now = signal(Date.now());

  private readonly saver = new Autosaver<Draft>((d) => this.notes.update(d.id, { title: d.title, content: d.content }), SAVE_DELAY_MS);
  protected readonly saveStatus = this.saver.status;
  private loadedId: string | null = null;

  protected readonly selected = computed(() => this.notes.byId(this.selectedId()));
  protected readonly visibleNotes = computed(() => {
    const q = this.search.query();
    return this.notes.all().filter((n) => matchesQuery(q, n.title, n.content));
  });
  protected readonly wordCount = computed(() => {
    const text = this.content().trim();
    return text ? text.split(/\s+/).length : 0;
  });
  protected readonly nearLimit = computed(() => this.content().length >= NOTE_LIMITS.contentMax * 0.9);
  protected readonly statusLabel = computed(() => {
    switch (this.saveStatus()) {
      case 'saved':
        return 'Saved';
      case 'saving':
        return 'Saving…';
      case 'error':
        return 'Could not save. Retrying';
      default:
        return 'Unsaved changes';
    }
  });

  constructor() {
    // Keep a note selected: the first one by default, and the next one after the open note disappears.
    effect(() => {
      const all = this.notes.all();
      const id = this.selectedId();
      if (!all.length) {
        if (id) untracked(() => this.selectedId.set(null));
      } else if (!id || !all.some((n) => n.id === id)) {
        untracked(() => this.selectedId.set(all[0]!.id));
      }
    });

    // Load the draft when the selection changes, saving whatever was being edited first.
    effect(() => {
      const note = this.selected();
      untracked(() => {
        if (!note) {
          this.loadedId = null;
          this.title.set('');
          this.content.set('');
          return;
        }
        if (note.id === this.loadedId) return;
        void this.saver.flush();
        this.loadedId = note.id;
        this.title.set(note.title);
        this.content.set(note.content);
      });
    });

    // Anything typed must reach storage before the user leaves, hides the tab or closes the page.
    const onHide = () => {
      if (this.document.visibilityState === 'hidden') void this.saver.flush();
    };
    const onUnload = () => void this.saver.flush();
    this.document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onUnload);
    window.addEventListener('beforeunload', onUnload);

    const minute = setInterval(() => this.now.set(Date.now()), 60_000);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(minute);
      this.document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onUnload);
      window.removeEventListener('beforeunload', onUnload);
      void this.saver.flush(); // leaving the page (route change) must not drop the last edit
    });
  }

  protected excerpt(n: Note): string {
    return n.content.replace(/[#>*_`\-\[\]()]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'No content';
  }

  protected ago(n: Note): string {
    return relativeTime(n.updatedAt, this.now());
  }

  protected flush(): void {
    void this.saver.flush();
  }

  protected setMode(mode: 'edit' | 'preview'): void {
    this.mode.set(mode);
  }

  protected async select(id: string): Promise<void> {
    if (id === this.selectedId()) return;
    await this.saver.flush();
    this.selectedId.set(id);
  }

  protected onTitle(value: string): void {
    this.title.set(value);
    this.queueSave();
  }

  protected onContent(value: string): void {
    this.content.set(value);
    this.queueSave();
  }

  private queueSave(): void {
    const id = this.loadedId;
    if (id) this.saver.schedule({ id, title: this.title(), content: this.content() });
  }

  /** Appends a summary section to the end of the note and saves it like any other edit. */
  protected insertSummary(summary: string): void {
    const current = this.content();
    const gap = !current ? '' : current.endsWith('\n\n') ? '' : current.endsWith('\n') ? '\n' : '\n\n';
    this.content.set(`${current}${gap}## Summary\n\n${summary}\n`.slice(0, NOTE_LIMITS.contentMax));
    this.queueSave();
    void this.saver.flush();
  }

  // ---------------------------------------------------------------- create / delete / extract

  protected async newNote(): Promise<void> {
    await this.saver.flush();
    const note = await this.notes.create();
    this.mode.set('edit');
    this.selectedId.set(note.id);
    queueMicrotask(() => setTimeout(() => this.titleBox()?.nativeElement.focus()));
  }

  protected async addWelcome(): Promise<void> {
    const note = await this.notes.createWelcomeNote();
    this.selectedId.set(note.id);
  }

  protected async deleteSelected(): Promise<void> {
    const id = this.selectedId();
    this.confirmDelete.set(false);
    if (!id) return;
    this.saver.cancel(); // never write to a note that is being deleted
    this.loadedId = null;
    await this.notes.delete(id);
    this.toast.show('Note deleted', {
      actionLabel: 'Undo',
      action: () => void this.notes.restoreDeleted(id).then(() => this.selectedId.set(id)),
    });
  }

  protected async extract(): Promise<void> {
    const id = this.selectedId();
    if (!id) return;
    await this.saver.flush();
    const { created, skipped } = await this.notes.extractTasks(id, this.content());
    if (created) {
      const extra = skipped ? ` (${skipped} already extracted)` : '';
      this.toast.show(`Created ${created} ${created === 1 ? 'task' : 'tasks'} from this note${extra}`);
    } else if (skipped) {
      this.toast.show(`All ${skipped} unchecked ${skipped === 1 ? 'item was' : 'items were'} already turned into tasks`);
    } else {
      this.toast.show('No unchecked items found. Add lines like "- [ ] Call Sam" first.');
    }
  }
}
