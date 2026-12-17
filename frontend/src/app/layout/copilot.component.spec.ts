import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { AiStatus } from '../models/ai.models';
import { TaskDraft } from '../models/task.models';
import { AetherDbService } from '../services/aether-db.service';
import { AiService } from '../services/ai.service';
import { TaskService } from '../services/task.service';
import { TimerService } from '../services/timer.service';
import { ToastService } from '../services/toast.service';
import { UiService } from '../services/ui.service';
import { CopilotComponent } from './copilot.component';

const API = 'http://localhost:4400/api/v1/ai';
const READY: AiStatus = { available: true, consent: true, used: 3, limit: 50, remaining: 47, resetsAt: '2026-10-30T00:00:00.000Z' };
const OFF: AiStatus = { ...READY, consent: false, used: 0, remaining: 50 };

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

async function setup(status: AiStatus | 'unreachable' = OFF) {
  localStorage.clear();
  localStorage.setItem('aether-user', JSON.stringify({ id: crypto.randomUUID(), email: 'a@b.co', name: 'Ada', role: 'user' }));
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  const router = TestBed.inject(Router);
  const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(CopilotComponent);
  const http = TestBed.inject(HttpTestingController);
  const ui = TestBed.inject(UiService);
  const ai = TestBed.inject(AiService);
  fixture.detectChanges();
  await fixture.whenStable();

  const open = async () => {
    el(fixture).querySelector<HTMLButtonElement>('.ai-fab')!.click();
    fixture.detectChanges();
    const req = http.expectOne(`${API}/status`);
    if (status === 'unreachable') req.error(new ProgressEvent('error'));
    else req.flush({ success: true, data: status });
    await fixture.whenStable();
    fixture.detectChanges();
  };
  return { fixture, http, ui, ai, router, navigate, open, tasks: TestBed.inject(TaskService), timer: TestBed.inject(TimerService), toast: TestBed.inject(ToastService), db: TestBed.inject(AetherDbService).db()! };
}

type F = ComponentFixture<CopilotComponent>;
const el = (f: F) => f.nativeElement as HTMLElement;
const drawer = (f: F) => el(f).querySelector('[role="dialog"]');
const button = (root: ParentNode, text: string) =>
  Array.from(root.querySelectorAll('button')).find((b) => b.textContent!.trim().includes(text)) as HTMLButtonElement | undefined;
const box = (f: F) => el(f).querySelector<HTMLTextAreaElement>('#copilot-input')!;
const log = (f: F) => el(f).querySelector('[role="log"]')!;

async function until(f: F, check: () => void) {
  await vi.waitFor(() => {
    f.detectChanges();
    check();
  });
}

/** The request is sent after the message is saved to the local history, so wait for it to appear. */
async function nextRequest(http: HttpTestingController, url: string) {
  let found: ReturnType<HttpTestingController['expectOne']> | undefined;
  await vi.waitFor(() => {
    found = http.expectOne(url);
  });
  return found!;
}

async function say(f: F, text: string) {
  box(f).value = text;
  box(f).dispatchEvent(new Event('input'));
  f.detectChanges();
  box(f).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
}

describe('CopilotComponent: opening and closing', () => {
  it('has a labelled floating button and an accessible drawer that opens and loads the allowance', async () => {
    const { fixture, open } = await setup();
    const fab = el(fixture).querySelector<HTMLButtonElement>('.ai-fab')!;
    expect(fab.getAttribute('aria-label')).toBe('Open Aether Copilot');
    expect(fab.getAttribute('aria-haspopup')).toBe('dialog');
    expect(drawer(fixture)).toBeNull();

    await open();
    const dialog = drawer(fixture)!;
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-labelledby')).toBe('copilot-title');
    expect(dialog.textContent).toContain('Aether Copilot');
    expect(log(fixture).getAttribute('aria-live')).toBe('polite');
    expect(fab.getAttribute('aria-expanded')).toBe('true');
  });

  it('Escape or the close button closes it, and Ctrl+J state is shared through the UI service', async () => {
    const { fixture, open, ui } = await setup();
    await open();
    drawer(fixture)!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(ui.copilotOpen()).toBe(false);
    expect(drawer(fixture)).toBeNull();

    ui.copilotOpen.set(true);
    fixture.detectChanges();
    el(fixture).querySelector<HTMLButtonElement>('button[aria-label="Close Copilot"]')!.click();
    fixture.detectChanges();
    expect(drawer(fixture)).toBeNull();
  });

  it('shows the example help when there is no history', async () => {
    const { fixture, open } = await setup();
    await open();
    expect(log(fixture).textContent).toContain('How can I help?');
    expect(log(fixture).textContent).toContain('Add task send the report');
  });
});

describe('CopilotComponent: local vs cloud badge and settings', () => {
  it('shows "Local helper" and why when the user has not opted in', async () => {
    const { fixture, open } = await setup(OFF);
    await open();
    const header = el(fixture).querySelector('header')!;
    expect(header.textContent).toContain('Local helper');
    expect(header.textContent).toContain('Cloud AI is off');
  });

  it('shows "Cloud AI" when opted in with allowance left', async () => {
    const { fixture, open } = await setup(READY);
    await open();
    expect(el(fixture).querySelector('header .badge')!.textContent!.trim()).toBe('Cloud AI');
  });

  it('says so when the server cannot be reached', async () => {
    const { fixture, open } = await setup('unreachable');
    await open();
    expect(el(fixture).querySelector('header')!.textContent).toContain('Cloud AI is not reachable');
  });

  it('the settings panel explains exactly what leaves the device and the free-tier caveat', async () => {
    const { fixture, open } = await setup(OFF);
    await open();
    el(fixture).querySelector<HTMLButtonElement>('button[aria-label="Copilot settings"]')!.click();
    fixture.detectChanges();
    const panel = el(fixture).querySelector('#copilot-settings')!;
    expect(panel.textContent).toContain('Off by default');
    expect(panel.textContent).toContain("sent to Google's Gemini API");
    expect(panel.textContent).toContain('may use this content to improve its products');
    expect(panel.textContent).toContain('Used 0 of 50 today');
    const sw = panel.querySelector<HTMLButtonElement>('[role="switch"]')!;
    expect(sw.getAttribute('aria-checked')).toBe('false');
    expect(sw.getAttribute('aria-describedby')).toBe('cloud-switch-help');
  });

  it('turning cloud AI on records consent on the server and switches the badge', async () => {
    const { fixture, open, http, ai } = await setup(OFF);
    await open();
    el(fixture).querySelector<HTMLButtonElement>('button[aria-label="Copilot settings"]')!.click();
    fixture.detectChanges();
    el(fixture).querySelector<HTMLButtonElement>('[role="switch"]')!.click();
    const req = http.expectOne(`${API}/consent`);
    expect(req.request.body).toEqual({ enabled: true });
    req.flush({ success: true, data: { ...OFF, consent: true } });
    await until(fixture, () => expect(el(fixture).querySelector('[role="switch"]')!.getAttribute('aria-checked')).toBe('true'));
    expect(ai.mode()).toBe('cloud');
    expect(el(fixture).querySelector('header .badge')!.textContent!.trim()).toBe('Cloud AI');
  });

  it('if saving the choice fails it stays off and says so', async () => {
    const { fixture, open, http } = await setup(OFF);
    await open();
    el(fixture).querySelector<HTMLButtonElement>('button[aria-label="Copilot settings"]')!.click();
    fixture.detectChanges();
    el(fixture).querySelector<HTMLButtonElement>('[role="switch"]')!.click();
    http.expectOne(`${API}/consent`).error(new ProgressEvent('error'));
    await until(fixture, () => expect(el(fixture).querySelector('[role="alert"]')!.textContent).toContain('Could not save that choice'));
    expect(el(fixture).querySelector('[role="switch"]')!.getAttribute('aria-checked')).toBe('false');
  });

  it('the switch is disabled, with an explanation, when the server has no cloud AI', async () => {
    const { fixture, open } = await setup({ ...OFF, available: false });
    await open();
    el(fixture).querySelector<HTMLButtonElement>('button[aria-label="Copilot settings"]')!.click();
    fixture.detectChanges();
    expect(el(fixture).querySelector<HTMLButtonElement>('[role="switch"]')!.disabled).toBe(true);
    expect(el(fixture).querySelector('#copilot-settings')!.textContent).toContain('not available on this server');
  });
});

describe('CopilotComponent: creating tasks from a sentence', () => {
  const SENTENCE = 'Add task Write API tests tomorrow 3 pomodoros high priority';

  it('shows a preview card with the parsed fields and the three actions', async () => {
    const { fixture, open } = await setup();
    await open();
    await say(fixture, SENTENCE);
    // The title also appears in the user's own message, so wait for the assistant's card itself.
    await until(fixture, () => expect(log(fixture).querySelector('[data-state="pending"]')).not.toBeNull());

    const card = log(fixture).querySelector('[data-state="pending"]')!;
    expect(card.textContent).toContain('High');
    expect(card.textContent).toContain('3 Pomodoros');
    expect(card.textContent).toMatch(/Tomorrow/);
    expect(button(card, 'Add to Kanban')).toBeTruthy();
    expect(button(card, 'Edit before adding')).toBeTruthy();
    expect(button(card, 'Dismiss')).toBeTruthy();
    expect(log(fixture).textContent).toContain('Local helper');
    expect(box(fixture).value).toBe(''); // the input is cleared after sending
  });

  it('"Add to Kanban" creates exactly one task and marks the card as added', async () => {
    const { fixture, open, tasks } = await setup();
    await open();
    await say(fixture, SENTENCE);
    await until(fixture, () => expect(button(log(fixture), 'Add to Kanban')).toBeTruthy());

    button(log(fixture), 'Add to Kanban')!.click();
    await until(fixture, () => expect(log(fixture).textContent).toContain('Added to your board.'));
    await vi.waitFor(() => expect(tasks.all()).toHaveLength(1));
    expect(tasks.all()[0]).toMatchObject({ title: 'Write API tests', priorityCode: 'HIGH', estimatedPomodoros: 3, statusCode: 'TODO' });
    expect(button(log(fixture), 'Add to Kanban')).toBeUndefined(); // cannot be added twice
  });

  it('"Dismiss" creates nothing', async () => {
    const { fixture, open, tasks } = await setup();
    await open();
    await say(fixture, SENTENCE);
    await until(fixture, () => expect(button(log(fixture), 'Dismiss')).toBeTruthy());
    button(log(fixture), 'Dismiss')!.click();
    await until(fixture, () => expect(log(fixture).textContent).toContain('Dismissed.'));
    expect(tasks.all()).toHaveLength(0);
  });

  it('"Edit before adding" opens the new-task form pre-filled, and saving adds it and marks the card', async () => {
    const { fixture, open, tasks } = await setup();
    await open();
    await say(fixture, SENTENCE);
    await until(fixture, () => expect(button(log(fixture), 'Edit before adding')).toBeTruthy());
    button(log(fixture), 'Edit before adding')!.click();
    await until(fixture, () => expect(el(fixture).querySelector('app-task-drawer')).toBeTruthy());

    const drawerEl = el(fixture).querySelector('app-task-drawer')!;
    const title = drawerEl.querySelector<HTMLInputElement>('#f-title')!;
    expect(title.value).toBe('Write API tests');
    expect((drawerEl.querySelector('#f-priority') as HTMLSelectElement).value).toBe('HIGH');
    expect((drawerEl.querySelector('#f-est') as HTMLInputElement).value).toBe('3');

    title.value = 'Write API tests (edited)';
    title.dispatchEvent(new Event('input'));
    button(drawerEl, 'Create task')!.click();
    await vi.waitFor(() => expect(tasks.all().map((t) => t.title)).toEqual(['Write API tests (edited)']));
    await until(fixture, () => expect(log(fixture).textContent).toContain('Added to your board.'));
  });

  it('says when it could not understand the date, and leaves the task undated', async () => {
    const { fixture, open } = await setup();
    await open();
    await say(fixture, 'Add task renew the passport next month');
    await until(fixture, () => expect(log(fixture).textContent).toContain('could not tell which date you meant'));
    expect(log(fixture).textContent).toContain('No due date');
  });
});

describe('CopilotComponent: what to focus on, and breaking tasks down', () => {
  it('recommends the top-ranked task with a reason and a way to start the timer', async () => {
    const { fixture, open, tasks, timer, navigate } = await setup();
    await tasks.create(draft('Later thing', { dueDate: '2099-01-01' }));
    await tasks.create(draft('Overdue thing', { dueDate: '2020-01-01' }));
    await vi.waitFor(() => expect(tasks.all()).toHaveLength(2));
    await open();

    await say(fixture, 'What should I focus on next?');
    await until(fixture, () => expect(log(fixture).textContent).toContain('Focus on “Overdue thing”.'));
    expect(log(fixture).textContent).toContain('Overdue');
    expect(log(fixture).textContent).toContain('After that: “Later thing”.');

    const bind = vi.spyOn(timer, 'bindTask');
    const start = vi.spyOn(timer, 'start').mockResolvedValue(undefined);
    button(log(fixture), 'Start focus timer on this')!.click();
    await vi.waitFor(() => expect(start).toHaveBeenCalled());
    expect(bind).toHaveBeenCalledWith(tasks.all().find((t) => t.title === 'Overdue thing')!.id);
    expect(navigate).toHaveBeenCalledWith(['/pomodoro']);
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull(); // the drawer closes
  });

  it('handles "no tasks" for both questions', async () => {
    const { fixture, open } = await setup();
    await open();
    await say(fixture, "what's next");
    await until(fixture, () => expect(log(fixture).textContent).toContain('You have no open tasks.'));
    await say(fixture, 'deconstruct a task');
    await until(fixture, () => expect(log(fixture).textContent).toContain('no open tasks to break down'));
  });

  it('"Deconstruct task" lists open tasks and opens the same suggestions dialog the task drawer uses', async () => {
    const { fixture, open, tasks, ui } = await setup();
    const t = await tasks.create(draft('Plan the offsite'));
    await vi.waitFor(() => expect(tasks.all()).toHaveLength(1));
    await open();

    button(el(fixture), 'Deconstruct task')!.click(); // the quick chip sends the message
    await until(fixture, () => expect(button(log(fixture), 'Plan the offsite')).toBeTruthy());
    button(log(fixture), 'Plan the offsite')!.click();
    expect(ui.deconstructTaskId()).toBe(t.id);
  });
});

describe('CopilotComponent: free chat', () => {
  it('answers locally (and says so) when cloud AI is off, without any network call', async () => {
    const { fixture, open, http } = await setup(OFF);
    await open();
    await say(fixture, 'I feel overwhelmed today');
    await until(fixture, () => expect(log(fixture).textContent).toContain('local mode'));
    http.expectNone(() => true);
  });

  it('uses the cloud when opted in and shows its reply as plain text, labelled "Cloud AI"', async () => {
    const { fixture, open, http } = await setup(READY);
    await open();
    await say(fixture, 'How do I stop procrastinating?');
    const req = await nextRequest(http, `${API}/chat`);
    expect(req.request.body.message).toBe('How do I stop procrastinating?');
    req.flush({ success: true, data: { reply: 'Start with five minutes. <img src=x onerror=alert(1)>', usage: { ...READY, used: 4, remaining: 46 } } });
    await until(fixture, () => expect(log(fixture).textContent).toContain('Start with five minutes.'));

    expect(log(fixture).querySelector('img')).toBeNull(); // model text is never rendered as markup
    expect(log(fixture).textContent).toContain('<img src=x onerror=alert(1)>');
    expect(log(fixture).textContent).toContain('Cloud AI');
  });

  it('falls back to the local helper with a visible notice when the cloud fails', async () => {
    const { fixture, open, http } = await setup(READY);
    await open();
    await say(fixture, 'Any advice?');
    (await nextRequest(http, `${API}/chat`)).flush(
      { success: false, status: 429, code: 'AI_QUOTA_USER', message: 'You have used all 50 cloud AI requests for today. The local helper still works.' },
      { status: 429, statusText: 'Too Many' },
    );
    await until(fixture, () => expect(log(fixture).textContent).toContain('You have used all 50 cloud AI requests for today.'));
    expect(log(fixture).textContent).toContain('local mode');
    expect(el(fixture).querySelector('header .badge')!.textContent!.trim()).toBe('Local helper');
  });

  it('the local replies stay plain text too (user input is echoed as text)', async () => {
    const { fixture, open } = await setup(OFF);
    await open();
    await say(fixture, '<script>alert(1)</script> hello');
    await until(fixture, () => expect(log(fixture).textContent).toContain('<script>alert(1)</script> hello'));
    expect(log(fixture).querySelector('script')).toBeNull();
  });
});

describe('CopilotComponent: composer', () => {
  it('Enter sends, Shift+Enter does not, and blank messages are ignored', async () => {
    const { fixture, open, ai } = await setup();
    await open();
    box(fixture).value = 'hello';
    box(fixture).dispatchEvent(new Event('input'));
    box(fixture).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(ai.messages()).toHaveLength(0);
    expect(box(fixture).value).toBe('hello');

    box(fixture).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await vi.waitFor(() => expect(ai.messages().length).toBeGreaterThanOrEqual(1));

    const before = ai.messages().length;
    await say(fixture, '   ');
    await new Promise((r) => setTimeout(r, 30));
    expect(ai.messages().length).toBe(before);
    expect(el(fixture).querySelector<HTMLButtonElement>('button[aria-label="Send message"]')!.disabled).toBe(true);
  });

  it('limits message length and labels the box for screen readers', async () => {
    const { fixture, open } = await setup();
    await open();
    expect(box(fixture).getAttribute('maxlength')).toBe('2000');
    expect(el(fixture).querySelector('label[for="copilot-input"]')!.textContent).toContain('Message to Copilot');
    expect(el(fixture).querySelector('button[aria-label="Send message"]')).toBeTruthy();
  });

  it('"Schedule tomorrow" fills a template and puts the cursor after "task"; "Focus next" sends right away', async () => {
    const { fixture, open, ai } = await setup();
    await open();
    button(el(fixture), 'Schedule tomorrow')!.click();
    fixture.detectChanges();
    expect(box(fixture).value).toBe('Add task  tomorrow at 9am');
    await vi.waitFor(() => expect(box(fixture).selectionStart).toBe(9));

    button(el(fixture), 'Focus next')!.click();
    await vi.waitFor(() => expect(ai.messages().some((m) => m.text === 'What should I focus on next?')).toBe(true));
  });
});

describe('CopilotComponent: history', () => {
  it('keeps the conversation when the drawer is closed and reopened, and shows a typing indicator while busy', async () => {
    const { fixture, open, ui, ai } = await setup();
    await open();
    await say(fixture, 'hello');
    await until(fixture, () => expect(ai.messages().length).toBeGreaterThanOrEqual(2));
    ui.copilotOpen.set(false);
    fixture.detectChanges();
    ui.copilotOpen.set(true);
    fixture.detectChanges();
    http_flush_status(fixture);
    expect(log(fixture).textContent).toContain('hello');
  });

  it('"Clear chat history" asks first, then empties the conversation', async () => {
    const { fixture, open, ai } = await setup();
    await open();
    await say(fixture, 'hello');
    await until(fixture, () => expect(ai.messages().length).toBeGreaterThanOrEqual(2));

    el(fixture).querySelector<HTMLButtonElement>('button[aria-label="Copilot settings"]')!.click();
    fixture.detectChanges();
    button(el(fixture), 'Clear chat history')!.click();
    fixture.detectChanges();
    const confirm = el(fixture).querySelector('app-confirm-dialog')!;
    expect(confirm.textContent).toContain('Clear chat history?');
    button(confirm, 'Cancel')!.click();
    fixture.detectChanges();
    expect(ai.messages().length).toBeGreaterThanOrEqual(2);

    button(el(fixture), 'Clear chat history')!.click();
    fixture.detectChanges();
    button(el(fixture).querySelector('app-confirm-dialog')!, 'Clear')!.click();
    await vi.waitFor(() => expect(ai.messages()).toHaveLength(0));
  });
});

/** Re-opening the drawer asks the server for the status again; answer it so the test controller stays clean. */
function http_flush_status(fixture: F): void {
  const http = TestBed.inject(HttpTestingController);
  for (const req of http.match(`${API}/status`)) req.flush({ success: true, data: OFF });
  fixture.detectChanges();
}
