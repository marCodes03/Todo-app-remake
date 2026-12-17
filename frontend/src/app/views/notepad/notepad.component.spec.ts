import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { AetherDbService } from '../../services/aether-db.service';
import { NoteService } from '../../services/note.service';
import { SearchService } from '../../services/search.service';
import { ToastService } from '../../services/toast.service';
import { NotepadComponent } from './notepad.component';

async function setup() {
  localStorage.clear();
  localStorage.setItem('aether-user', JSON.stringify({ id: crypto.randomUUID(), email: 'a@b.co', name: 'Ada', role: 'user' }));
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  const fixture = TestBed.createComponent(NotepadComponent);
  fixture.detectChanges();
  await fixture.whenStable();
  return {
    fixture,
    notes: TestBed.inject(NoteService),
    db: TestBed.inject(AetherDbService).db()!,
    search: TestBed.inject(SearchService),
    toast: TestBed.inject(ToastService),
  };
}

const el = (f: ComponentFixture<NotepadComponent>) => f.nativeElement as HTMLElement;
const button = (root: ParentNode, text: string) =>
  Array.from(root.querySelectorAll('button')).find((b) => b.textContent!.trim().includes(text)) as HTMLButtonElement | undefined;
const body = (f: ComponentFixture<NotepadComponent>) => el(f).querySelector<HTMLTextAreaElement>('textarea[aria-label="Note body"]')!;
const titleBox = (f: ComponentFixture<NotepadComponent>) => el(f).querySelector<HTMLInputElement>('input[aria-label="Note title"]')!;
const clickRow = (f: ComponentFixture<NotepadComponent>, text: string) =>
  Array.from(el(f).querySelectorAll<HTMLButtonElement>('.note-row')).find((r) => r.textContent!.includes(text))!.click();
const rows = (f: ComponentFixture<NotepadComponent>) => Array.from(el(f).querySelectorAll('.note-row')).map((r) => r.textContent!);

async function until(f: ComponentFixture<NotepadComponent>, check: () => void) {
  await vi.waitFor(() => {
    f.detectChanges();
    check();
  });
}

function type(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

describe('NotepadComponent', () => {
  it('shows an empty state with a welcome-note option for a new account', async () => {
    const { fixture } = await setup();
    expect(el(fixture).textContent).toContain('No notes yet');
    button(el(fixture), 'Add a welcome note')!.click();
    await until(fixture, () => expect(titleBox(fixture).value).toBe('Welcome to your notes'));
    expect(body(fixture).value).toContain('# Welcome');
  });

  it('creates a note, focuses the title, and autosaves typing after a short pause', async () => {
    const { fixture, db } = await setup();
    button(el(fixture), 'Create your first note')!.click();
    await until(fixture, () => expect(titleBox(fixture)).toBeTruthy());

    type(titleBox(fixture), 'Ideas');
    type(body(fixture), 'First thought');
    fixture.detectChanges();
    expect(el(fixture).textContent).toContain('Unsaved changes');

    await vi.waitFor(async () => {
      const saved = (await db.notes.toArray())[0]!;
      expect(saved).toMatchObject({ title: 'Ideas', content: 'First thought' });
    });
    await until(fixture, () => expect(el(fixture).textContent).toContain('Saved'));
  });

  it('flushes pending edits when the user leaves, without waiting for the pause', async () => {
    const { fixture, db } = await setup();
    button(el(fixture), 'Create your first note')!.click();
    await until(fixture, () => expect(body(fixture)).toBeTruthy());

    type(body(fixture), 'typed right before navigating away');
    fixture.destroy(); // route change
    await vi.waitFor(async () => expect((await db.notes.toArray())[0]!.content).toBe('typed right before navigating away'));
  });

  it('switching notes saves the one being edited first', async () => {
    const { fixture, notes, db } = await setup();
    const a = await notes.create('A', 'a body');
    await new Promise((r) => setTimeout(r, 5));
    const b = await notes.create('B', 'b body');
    await until(fixture, () => expect(rows(fixture)).toHaveLength(2));
    clickRow(fixture, 'B');
    await until(fixture, () => expect(titleBox(fixture).value).toBe('B'));

    type(body(fixture), 'b edited');
    clickRow(fixture, 'A');
    await until(fixture, () => expect(titleBox(fixture).value).toBe('A'));
    expect(body(fixture).value).toBe('a body');
    await vi.waitFor(async () => expect((await db.notes.get(b.id))!.content).toBe('b edited'));
    expect((await db.notes.get(a.id))!.content).toBe('a body');
  });

  it('Preview renders Markdown and keeps the editor (and what was typed) intact when switching back', async () => {
    const { fixture } = await setup();
    button(el(fixture), 'Create your first note')!.click();
    await until(fixture, () => expect(body(fixture)).toBeTruthy());
    const textarea = body(fixture);
    type(textarea, '# Heading\n\n- [x] done\n- [ ] open');

    button(el(fixture), 'Preview')!.click();
    fixture.detectChanges();
    expect(button(el(fixture), 'Preview')!.getAttribute('aria-pressed')).toBe('true');
    expect(textarea.classList.contains('hidden')).toBe(true);
    expect(el(fixture).querySelector('.markdown-body h1')!.textContent).toBe('Heading');
    expect(el(fixture).querySelectorAll('.markdown-body [role="checkbox"]')).toHaveLength(2);

    button(el(fixture), 'Edit')!.click();
    fixture.detectChanges();
    expect(body(fixture)).toBe(textarea); // same element: caret and scroll position survive
    expect(textarea.value).toBe('# Heading\n\n- [x] done\n- [ ] open');
    expect(el(fixture).querySelector('.markdown-body')).toBeNull();
  });

  it('never executes or renders hostile HTML typed into a note', async () => {
    const { fixture } = await setup();
    button(el(fixture), 'Create your first note')!.click();
    await until(fixture, () => expect(body(fixture)).toBeTruthy());
    (globalThis as { __pwned?: boolean }).__pwned = false;
    type(body(fixture), '<img src=x onerror="globalThis.__pwned=true"><script>globalThis.__pwned=true</script>[x](javascript:globalThis.__pwned=true)');

    button(el(fixture), 'Preview')!.click();
    fixture.detectChanges();
    const preview = el(fixture).querySelector('.markdown-body')!;
    expect(preview.querySelector('script, img, iframe')).toBeNull();
    expect(Array.from(preview.querySelectorAll('a')).every((a) => !/^javascript:/i.test(a.getAttribute('href') ?? ''))).toBe(true);
    await new Promise((r) => setTimeout(r, 20));
    expect((globalThis as { __pwned?: boolean }).__pwned).toBe(false);
  });

  it('Extract tasks creates tasks once, then reports they are already extracted', async () => {
    const { fixture, notes, db, toast } = await setup();
    await notes.create('Sprint', '- [ ] write spec\n- [ ] review PR\n- [x] shipped');
    await until(fixture, () => expect(body(fixture)?.value).toContain('write spec'));

    button(el(fixture), 'Extract tasks')!.click();
    await vi.waitFor(async () => expect(await db.tasks.count()).toBe(2), { timeout: 5000 });
    expect(toast.toasts().at(-1)!.message).toBe('Created 2 tasks from this note');

    button(el(fixture), 'Extract tasks')!.click();
    await vi.waitFor(() => expect(toast.toasts().at(-1)!.message).toContain('already turned into tasks'), { timeout: 5000 });
    expect(await db.tasks.count()).toBe(2);
  });

  it('tells the user when there is nothing to extract', async () => {
    const { fixture, notes, toast } = await setup();
    await notes.create('Plain', 'just text');
    await until(fixture, () => expect(body(fixture)?.value).toBe('just text'));
    button(el(fixture), 'Extract tasks')!.click();
    await vi.waitFor(() => expect(toast.toasts().at(-1)!.message).toContain('No unchecked items found'));
  });

  it('delete asks first, then offers Undo and selects another note', async () => {
    const { fixture, notes, toast } = await setup();
    await notes.create('Keep');
    await new Promise((r) => setTimeout(r, 5));
    await notes.create('Remove me');
    await until(fixture, () => expect(rows(fixture)).toHaveLength(2));
    clickRow(fixture, 'Remove me');
    await until(fixture, () => expect(titleBox(fixture)?.value).toBe('Remove me'));

    el(fixture).querySelector<HTMLButtonElement>('button[aria-label="Delete note"]')!.click();
    fixture.detectChanges();
    const dialog = el(fixture).querySelector('app-confirm-dialog')!;
    expect(dialog.textContent).toContain('Delete this note?');
    button(dialog, 'Cancel')!.click();
    fixture.detectChanges();
    expect(rows(fixture)).toHaveLength(2);

    el(fixture).querySelector<HTMLButtonElement>('button[aria-label="Delete note"]')!.click();
    fixture.detectChanges();
    button(el(fixture).querySelector('app-confirm-dialog')!, 'Delete')!.click();
    await until(fixture, () => expect(rows(fixture)).toHaveLength(1));
    await until(fixture, () => expect(titleBox(fixture).value).toBe('Keep'));

    toast.toasts().find((t) => t.actionLabel === 'Undo')!.action!();
    await until(fixture, () => expect(rows(fixture)).toHaveLength(2));
    await until(fixture, () => expect(titleBox(fixture).value).toBe('Remove me'));
  });

  it('the global search filters the note list by title and body', async () => {
    const { fixture, notes, search } = await setup();
    await notes.create('Groceries', 'milk and eggs');
    await new Promise((r) => setTimeout(r, 5));
    await notes.create('Work', 'quarterly report');
    await until(fixture, () => expect(rows(fixture)).toHaveLength(2));

    search.query.set('eggs');
    await until(fixture, () => expect(rows(fixture)).toHaveLength(1));
    expect(rows(fixture)[0]).toContain('Groceries');

    search.query.set('zzz');
    await until(fixture, () => expect(el(fixture).textContent).toContain('No notes match your search.'));
  });

  it('shows a live word count', async () => {
    const { fixture } = await setup();
    button(el(fixture), 'Create your first note')!.click();
    await until(fixture, () => expect(body(fixture)).toBeTruthy());
    expect(el(fixture).textContent).toContain('0 words');
    type(body(fixture), 'one two  three\nfour');
    fixture.detectChanges();
    expect(el(fixture).textContent).toContain('4 words');
  });
});

describe('NotepadComponent: Summarize', () => {
  it('is disabled for an empty note, and opens the summary dialog for a note with text', async () => {
    const { fixture, notes } = await setup();
    await notes.create('Meeting', '');
    await until(fixture, () => expect(button(el(fixture), 'Summarize')).toBeTruthy());
    expect(button(el(fixture), 'Summarize')!.disabled).toBe(true);

    type(body(fixture), 'We agreed on the plan. - [ ] send the notes');
    fixture.detectChanges();
    expect(button(el(fixture), 'Summarize')!.disabled).toBe(false);
    button(el(fixture), 'Summarize')!.click();
    fixture.detectChanges();
    expect(el(fixture).querySelector('app-note-summary-dialog')).toBeTruthy();
    await until(fixture, () => expect(el(fixture).querySelector('app-note-summary-dialog')!.textContent).toContain('We agreed on the plan.'));
  });

  it('inserting the summary appends a "Summary" section to the note and saves it', async () => {
    const { fixture, notes, db } = await setup();
    await notes.create('Meeting', 'We agreed on the plan.');
    await until(fixture, () => expect(body(fixture)?.value).toBe('We agreed on the plan.'));
    button(el(fixture), 'Summarize')!.click();
    fixture.detectChanges();
    const dialog = () => el(fixture).querySelector('app-note-summary-dialog')!;
    await until(fixture, () => expect(button(dialog(), 'Insert summary into note')!.disabled).toBe(false));
    button(dialog(), 'Insert summary into note')!.click();
    fixture.detectChanges();

    expect(el(fixture).querySelector('app-note-summary-dialog')).toBeNull();
    expect(body(fixture).value).toBe('We agreed on the plan.\n\n## Summary\n\nWe agreed on the plan.\n');
    await vi.waitFor(async () => expect((await db.notes.toArray())[0]!.content).toContain('## Summary'));
  });
});
