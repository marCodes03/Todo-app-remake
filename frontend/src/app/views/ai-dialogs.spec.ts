import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { AiStatus } from '../models/ai.models';
import { TaskDraft } from '../models/task.models';
import { AiService } from '../services/ai.service';
import { NoteService } from '../services/note.service';
import { TaskService } from '../services/task.service';
import { ToastService } from '../services/toast.service';
import { UiService } from '../services/ui.service';
import { SubtaskSuggestionsDialogComponent } from './kanban/subtask-suggestions-dialog.component';
import { TaskDrawerComponent } from './kanban/task-drawer.component';
import { NoteSummaryDialogComponent } from './notepad/note-summary-dialog.component';

const API = 'http://localhost:4400/api/v1/ai';
const READY: AiStatus = { available: true, consent: true, used: 1, limit: 50, remaining: 49, resetsAt: '2026-10-30T00:00:00.000Z' };

const draft = (title: string, over: Partial<TaskDraft> = {}): TaskDraft => ({
  title,
  description: '',
  statusCode: 'TODO',
  priorityCode: 'MEDIUM',
  estimatedPomodoros: 2,
  dueDate: null,
  dueTime: null,
  subtasks: [],
  ...over,
});

function bootstrap() {
  localStorage.clear();
  localStorage.setItem('aether-user', JSON.stringify({ id: crypto.randomUUID(), email: 'a@b.co', name: 'Ada', role: 'user' }));
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  const ai = TestBed.inject(AiService);
  TestBed.tick();
  return { ai, http: TestBed.inject(HttpTestingController), tasks: TestBed.inject(TaskService), notes: TestBed.inject(NoteService), toast: TestBed.inject(ToastService), ui: TestBed.inject(UiService) };
}

const el = (f: ComponentFixture<unknown>) => f.nativeElement as HTMLElement;
const button = (root: ParentNode, text: string) =>
  Array.from(root.querySelectorAll('button')).find((b) => b.textContent!.trim().includes(text)) as HTMLButtonElement | undefined;
async function until<T>(f: ComponentFixture<T>, check: () => void) {
  await vi.waitFor(
    () => {
      f.detectChanges();
      check();
    },
    { timeout: 5000 },
  );
}
const inputs = (f: ComponentFixture<unknown>) => Array.from(el(f).querySelectorAll<HTMLInputElement>('input[type="text"]'));
const nextRequest = async (http: HttpTestingController, url: string) => {
  let found!: ReturnType<HttpTestingController['expectOne']>;
  await vi.waitFor(() => {
    found = http.expectOne(url);
  });
  return found;
};

// ================================================================================== subtask suggestions
describe('SubtaskSuggestionsDialogComponent', () => {
  async function open(title: string, over: Partial<TaskDraft> = {}, status: AiStatus | null = null) {
    const ctx = bootstrap();
    ctx.ai.status.set(status);
    const task = await ctx.tasks.create(draft(title, over));
    await vi.waitFor(() => expect(ctx.tasks.all()).toHaveLength(1));
    const fixture = TestBed.createComponent(SubtaskSuggestionsDialogComponent);
    fixture.componentRef.setInput('taskId', task.id);
    fixture.detectChanges();
    return { ...ctx, fixture, task };
  }

  it('proposes local suggestions, labelled as such, and adds the selected ones', async () => {
    const { fixture, tasks, task } = await open('Fix login bug');
    await until(fixture, () => expect(inputs(fixture)).toHaveLength(5));
    expect(el(fixture).textContent).toContain('Local helper');
    expect(el(fixture).querySelector('[role="dialog"]')!.getAttribute('aria-modal')).toBe('true');
    expect(inputs(fixture)[0]!.value).toBe('Reproduce the problem');

    button(el(fixture), 'Add 5 subtasks')!.click();
    await vi.waitFor(() => expect(tasks.byId(task.id)!.subtasks).toHaveLength(5));
    expect(tasks.byId(task.id)!.subtasks[0]).toMatchObject({ title: 'Reproduce the problem', completed: false });
  });

  it('lets the user deselect and rename suggestions before anything is saved', async () => {
    const { fixture, tasks, task } = await open('Write the report');
    await until(fixture, () => expect(inputs(fixture).length).toBeGreaterThan(2));
    const total = inputs(fixture).length;

    el(fixture).querySelector<HTMLButtonElement>('button[aria-label="Include subtask 2"]')!.click();
    fixture.detectChanges();
    expect(button(el(fixture), `Add ${total - 1} subtasks`)).toBeTruthy();

    inputs(fixture)[0]!.value = '  My own first step  ';
    inputs(fixture)[0]!.dispatchEvent(new Event('input'));
    button(el(fixture), `Add ${total - 1} subtasks`)!.click();
    await vi.waitFor(() => expect(tasks.byId(task.id)!.subtasks).toHaveLength(total - 1));
    expect(tasks.byId(task.id)!.subtasks[0]!.title).toBe('My own first step');
  });

  it('cannot be accepted with nothing selected, and Cancel changes nothing', async () => {
    const { fixture, tasks, task } = await open('Fix a crash');
    await until(fixture, () => expect(inputs(fixture).length).toBeGreaterThan(0));
    for (let i = 1; i <= inputs(fixture).length; i++) {
      el(fixture).querySelector<HTMLButtonElement>(`button[aria-label="Include subtask ${i}"]`)!.click();
    }
    fixture.detectChanges();
    expect(button(el(fixture), 'Add 0 subtasks')!.disabled).toBe(true);
    button(el(fixture), 'Cancel')!.click();
    expect(tasks.byId(task.id)!.subtasks).toHaveLength(0);
  });

  it('offers add-or-replace only when the task already has subtasks, and replace swaps them', async () => {
    const plain = await open('Plain task');
    await until(plain.fixture, () => expect(inputs(plain.fixture).length).toBeGreaterThan(0));
    expect(el(plain.fixture).querySelector('fieldset')).toBeNull();

    const { fixture, tasks, task } = await open('Fix flaky test', { subtasks: [{ id: 'old', title: 'old step', completed: true }] });
    await until(fixture, () => expect(el(fixture).querySelector('fieldset')).toBeTruthy());
    expect(el(fixture).querySelector('fieldset')!.textContent).toContain('already has 1 subtask');
    const count = inputs(fixture).length;

    el(fixture).querySelector<HTMLInputElement>('input[type="radio"]:not(:checked)')!.click();
    fixture.detectChanges();
    button(el(fixture), `Replace with ${count} subtasks`)!.click();
    await vi.waitFor(() => expect(tasks.byId(task.id)!.subtasks).toHaveLength(count));
    expect(tasks.byId(task.id)!.subtasks.some((s) => s.title === 'old step')).toBe(false);
  });

  it('respects the 50-subtask limit and says what was left out', async () => {
    const existing = Array.from({ length: 48 }, (_, i) => ({ id: `s${i}`, title: `s${i}`, completed: false }));
    const { fixture, tasks, task, toast } = await open('Big task to fix', { subtasks: existing });
    await until(fixture, () => expect(inputs(fixture).length).toBeGreaterThan(2));
    const total = inputs(fixture).length;
    button(el(fixture), `Add ${total} subtasks`)!.click();
    await vi.waitFor(() => expect(tasks.byId(task.id)!.subtasks).toHaveLength(50));
    expect(toast.toasts().at(-1)!.message).toContain('left out');
  });

  it('uses the cloud when opted in, and "Try again" asks again', async () => {
    const { fixture, http } = await open('Plan the offsite', {}, READY);
    (await nextRequest(http, `${API}/deconstruct`)).flush({ success: true, data: { subtasks: ['Pick dates', 'Book a venue', 'Invite people'] } });
    await until(fixture, () => expect(inputs(fixture).map((i) => i.value)).toEqual(['Pick dates', 'Book a venue', 'Invite people']));
    expect(el(fixture).textContent).toContain('Cloud AI');

    button(el(fixture), 'Try again')!.click();
    (await nextRequest(http, `${API}/deconstruct`)).flush({ success: true, data: { subtasks: ['A', 'B', 'C', 'D'] } });
    await until(fixture, () => expect(inputs(fixture)).toHaveLength(4));
  });

  it('when the cloud fails it shows local suggestions with the reason', async () => {
    const { fixture, http } = await open('Fix login bug', {}, READY);
    (await nextRequest(http, `${API}/deconstruct`)).flush(
      { success: false, status: 503, code: 'AI_UNAVAILABLE', message: 'Cloud AI is unavailable right now. Using the local helper instead.' },
      { status: 503, statusText: 'x' },
    );
    await until(fixture, () => expect(inputs(fixture)).toHaveLength(5));
    expect(el(fixture).textContent).toContain('Local helper');
    expect(el(fixture).textContent).toContain('Cloud AI is unavailable right now.');
  });

  it('closes itself if the task no longer exists', async () => {
    const ctx = bootstrap();
    const fixture = TestBed.createComponent(SubtaskSuggestionsDialogComponent);
    fixture.componentRef.setInput('taskId', 'missing');
    const closed = vi.fn();
    fixture.componentInstance.close.subscribe(closed);
    fixture.detectChanges();
    await vi.waitFor(() => expect(closed).toHaveBeenCalled());
    void ctx;
  });
});

// ================================================================================== note summary
describe('NoteSummaryDialogComponent', () => {
  async function open(content: string, status: AiStatus | null = null) {
    const ctx = bootstrap();
    ctx.ai.status.set(status);
    const note = await ctx.notes.create('Standup', content);
    const fixture = TestBed.createComponent(NoteSummaryDialogComponent);
    fixture.componentRef.setInput('noteId', note.id);
    fixture.componentRef.setInput('noteTitle', 'Standup');
    fixture.componentRef.setInput('content', content);
    const inserted = vi.fn();
    fixture.componentInstance.insertSummary.subscribe(inserted);
    fixture.detectChanges();
    return { ...ctx, fixture, note, inserted };
  }
  const NOTE = 'We reviewed the release plan. Sam owns the docs.\n\n- [ ] Book the demo room\n- [ ] Email the client\nTODO: update the changelog';

  it('summarizes locally and lists action items, all selected', async () => {
    const { fixture } = await open(NOTE);
    await until(fixture, () => expect(el(fixture).textContent).toContain('We reviewed the release plan.'));
    expect(el(fixture).textContent).toContain('Local helper');
    const items = Array.from(el(fixture).querySelectorAll('[role="checkbox"]'));
    expect(items).toHaveLength(3);
    expect(items.every((i) => i.getAttribute('aria-checked') === 'true')).toBe(true);
    expect(button(el(fixture), 'Create 3 tasks')).toBeTruthy();
  });

  it('creates tasks only for the selected items, once (no duplicates on a second run)', async () => {
    const { fixture, tasks, note, notes } = await open(NOTE);
    await until(fixture, () => expect(button(el(fixture), 'Create 3 tasks')).toBeTruthy());
    el(fixture).querySelector<HTMLButtonElement>('[role="checkbox"][aria-label="Email the client"]')!.click();
    fixture.detectChanges();
    button(el(fixture), 'Create 2 tasks')!.click();
    await vi.waitFor(() => expect(tasks.all().map((t) => t.title).sort()).toEqual(['Book the demo room', 'update the changelog']));
    expect(tasks.all()[0]!.description).toBe('From note: Standup');

    const again = await notes.createTasksFromTexts(note.id, ['Book the demo room', '  UPDATE the changelog ', 'Email the client']);
    expect(again).toEqual({ created: 1, skipped: 2 });
    expect(tasks.all()).toHaveLength(3);
  });

  it('"Insert summary into note" hands the text to the notepad', async () => {
    const { fixture, inserted } = await open(NOTE);
    await until(fixture, () => expect(button(el(fixture), 'Insert summary into note')!.disabled).toBe(false));
    button(el(fixture), 'Insert summary into note')!.click();
    expect(inserted).toHaveBeenCalledWith(expect.stringContaining('We reviewed the release plan.'));
  });

  it('uses the cloud summary when opted in, and falls back with a reason when it fails', async () => {
    const cloud = await open(NOTE, READY);
    (await nextRequest(cloud.http, `${API}/summarize-note`)).flush({ success: true, data: { summary: 'The team planned the release.', actionItems: ['Book the room'] } });
    await until(cloud.fixture, () => expect(el(cloud.fixture).textContent).toContain('The team planned the release.'));
    expect(el(cloud.fixture).textContent).toContain('Cloud AI');
    expect(button(el(cloud.fixture), 'Create 1 task')).toBeTruthy();

    const failed = await open(NOTE, READY);
    (await nextRequest(failed.http, `${API}/summarize-note`)).error(new ProgressEvent('error'));
    await until(failed.fixture, () => expect(el(failed.fixture).textContent).toContain('We reviewed the release plan.'));
    expect(el(failed.fixture).textContent).toContain('could not be reached');
  });

  it('shows plain text only, even if a cloud summary contains markup', async () => {
    const { fixture, http } = await open(NOTE, READY);
    (await nextRequest(http, `${API}/summarize-note`)).flush({ success: true, data: { summary: '<img src=x onerror=alert(1)> done', actionItems: ['<b>bold</b> item'] } });
    await until(fixture, () => expect(el(fixture).textContent).toContain('<img src=x onerror=alert(1)> done'));
    expect(el(fixture).querySelector('img, b')).toBeNull();
  });
});

// ================================================================================== task drawer additions
describe('TaskDrawerComponent: Copilot hooks', () => {
  it('"AI Deconstruct" asks the app to open the suggestions dialog for that task', async () => {
    const { tasks, ui } = bootstrap();
    const task = await tasks.create(draft('Plan a trip'));
    await vi.waitFor(() => expect(tasks.all()).toHaveLength(1));
    const fixture = TestBed.createComponent(TaskDrawerComponent);
    fixture.componentRef.setInput('taskId', task.id);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    button(el(fixture), 'AI Deconstruct')!.click();
    expect(ui.deconstructTaskId()).toBe(task.id);
  });

  it('can start from prefilled values and reports the id of the task it creates', async () => {
    const { tasks } = bootstrap();
    const fixture = TestBed.createComponent(TaskDrawerComponent);
    fixture.componentRef.setInput('taskId', null);
    fixture.componentRef.setInput('prefill', draft('From the Copilot', { priorityCode: 'HIGH', estimatedPomodoros: 4, dueDate: '2026-11-03', dueTime: '14:00' }));
    const saved = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect((el(fixture).querySelector('#f-title') as HTMLInputElement).value).toBe('From the Copilot');
    expect((el(fixture).querySelector('#f-priority') as HTMLSelectElement).value).toBe('HIGH');
    expect((el(fixture).querySelector('#f-est') as HTMLInputElement).value).toBe('4');
    expect((el(fixture).querySelector('#f-time') as HTMLInputElement).value).toBe('14:00');

    button(el(fixture), 'Create task')!.click();
    await vi.waitFor(() => expect(tasks.all()).toHaveLength(1));
    expect(tasks.all()[0]).toMatchObject({ title: 'From the Copilot', priorityCode: 'HIGH', dueDate: '2026-11-03', dueTime: '14:00' });
    expect(saved).toHaveBeenCalledWith(tasks.all()[0]!.id);
  });
});

// ================================================================================== service additions
describe('TaskService subtask helpers', () => {
  it('addSubtasks appends clean titles up to the limit; replaceSubtasks swaps the whole list', async () => {
    const { tasks } = bootstrap();
    const t = await tasks.create(draft('A task'));
    expect(await tasks.addSubtasks(t.id, [' one ', '', '   ', 'two'])).toBe(2);
    expect(await tasks.addSubtasks(t.id, Array.from({ length: 60 }, (_, i) => `x${i}`))).toBe(48);
    await vi.waitFor(() => expect(tasks.byId(t.id)!.subtasks).toHaveLength(50));
    expect(await tasks.addSubtasks(t.id, ['overflow'])).toBe(0);

    expect(await tasks.replaceSubtasks(t.id, ['fresh 1', 'fresh 2'])).toBe(2);
    await vi.waitFor(() => expect(tasks.byId(t.id)!.subtasks.map((s) => s.title)).toEqual(['fresh 1', 'fresh 2']));
    expect(await tasks.replaceSubtasks(t.id, Array.from({ length: 80 }, (_, i) => `r${i}`))).toBe(50);
  });
});
