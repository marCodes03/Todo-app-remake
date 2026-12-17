import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { SearchService } from '../../services/search.service';
import { TaskService } from '../../services/task.service';
import { ToastService } from '../../services/toast.service';
import { KanbanComponent } from './kanban.component';

async function setup() {
  localStorage.clear();
  localStorage.setItem(
    'aether-user',
    JSON.stringify({ id: crypto.randomUUID(), email: 'a@b.co', name: 'Ada', role: 'user' }),
  );
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
  });
  const fixture = TestBed.createComponent(KanbanComponent);
  fixture.detectChanges();
  await fixture.whenStable();
  return { fixture, tasks: TestBed.inject(TaskService), search: TestBed.inject(SearchService), toast: TestBed.inject(ToastService) };
}

const el = (f: ComponentFixture<KanbanComponent>) => f.nativeElement as HTMLElement;
const column = (f: ComponentFixture<KanbanComponent>, code: string) =>
  el(f).querySelector<HTMLElement>(`section[aria-labelledby="col-${code}"]`)!;
const cardTitles = (f: ComponentFixture<KanbanComponent>, code: string) =>
  Array.from(column(f, code).querySelectorAll('app-task-card article button[aria-label^="Open task:"] span')).map((b) => b.textContent!.trim());
const button = (root: ParentNode, text: string) =>
  Array.from(root.querySelectorAll('button')).find((b) => b.textContent!.trim().includes(text)) as HTMLButtonElement | undefined;

async function until(f: ComponentFixture<KanbanComponent>, check: () => void) {
  await vi.waitFor(
    () => {
      f.detectChanges();
      check();
    },
    { timeout: 5000 },
  );
}

describe('KanbanComponent', () => {
  it('starts with an onboarding card for a brand-new account (no fake tasks)', async () => {
    const { fixture, tasks } = await setup();
    expect(el(fixture).textContent).toContain('Your board is empty');
    expect(tasks.all()).toHaveLength(0);
    expect(button(el(fixture), 'Create your first task')).toBeTruthy();
  });

  it('"Load sample data" fills the three columns', async () => {
    const { fixture } = await setup();
    button(el(fixture), 'Load sample data')!.click();
    // The loader adds cards one by one (archived sample last), so wait for the final state.
    await until(fixture, () => {
      expect(cardTitles(fixture, 'TODO')).toContain('Plan the week');
      expect(cardTitles(fixture, 'IN_PROGRESS')).toContain('Design review');
      expect(cardTitles(fixture, 'DONE')).toContain('Update documentation');
      expect(el(fixture).textContent).toContain('Archived (1)');
    });
  });

  it('shows live counts in the column headers', async () => {
    const { fixture } = await setup();
    button(el(fixture), 'Load sample data')!.click();
    await until(fixture, () => expect(cardTitles(fixture, 'TODO')).toHaveLength(3));
    const count = column(fixture, 'TODO').querySelector('header span')!.textContent!.trim();
    expect(count).toBe('3');
  });

  it('search and the priority filter narrow the board, with a clear-filters link', async () => {
    const { fixture, search } = await setup();
    button(el(fixture), 'Load sample data')!.click();
    await until(fixture, () => expect(cardTitles(fixture, 'TODO')).toHaveLength(3));

    search.query.set('proposal');
    await until(fixture, () => expect(cardTitles(fixture, 'TODO')).toEqual(['Draft project proposal']));
    expect(column(fixture, 'IN_PROGRESS').textContent).toContain('No matching tasks');
    expect(el(fixture).textContent).toContain('Showing 1 of');

    button(el(fixture), 'Clear filters')!.click();
    await until(fixture, () => expect(cardTitles(fixture, 'TODO')).toHaveLength(3));

    button(el(fixture), 'High')!.click();
    await until(fixture, () => expect(cardTitles(fixture, 'TODO')).toEqual(['Draft project proposal']));
    expect(button(el(fixture), 'High')!.getAttribute('aria-pressed')).toBe('true');
  });

  it('the card menu moves a task to another column without dragging (keyboard/touch alternative)', async () => {
    const { fixture } = await setup();
    button(el(fixture), 'Load sample data')!.click();
    await until(fixture, () => expect(cardTitles(fixture, 'IN_PROGRESS')).toContain('Design review'));

    el(fixture).querySelector<HTMLButtonElement>('button[aria-label="Actions for Design review"]')!.click();
    fixture.detectChanges();
    const menu = el(fixture).querySelector('[role="menu"]')!;
    expect(Array.from(menu.querySelectorAll('[role="menuitem"]')).map((i) => i.textContent!.trim())).toEqual(
      expect.arrayContaining(['Move to To Do', 'Move to Done', 'Move up', 'Move down', 'Delete']),
    );
    (button(menu, 'Move to Done'))!.click();

    await until(fixture, () => expect(cardTitles(fixture, 'DONE')).toContain('Design review'));
    expect(cardTitles(fixture, 'IN_PROGRESS')).not.toContain('Design review');
    expect(el(fixture).querySelector('[aria-live="polite"]')!.textContent).toContain('Moved Design review to Done');
  });

  it('"Move up/down" reorders within a column and is disabled at the edges', async () => {
    const { fixture } = await setup();
    button(el(fixture), 'Load sample data')!.click();
    await until(fixture, () => expect(cardTitles(fixture, 'TODO')).toHaveLength(3));
    const before = cardTitles(fixture, 'TODO');

    el(fixture).querySelector<HTMLButtonElement>(`button[aria-label="Actions for ${before[0]}"]`)!.click();
    fixture.detectChanges();
    expect(button(el(fixture).querySelector('[role="menu"]')!, 'Move up')!.disabled).toBe(true);
    button(el(fixture).querySelector('[role="menu"]')!, 'Move down')!.click();

    await until(fixture, () => expect(cardTitles(fixture, 'TODO')).toEqual([before[1], before[0], before[2]]));
  });

  it('delete asks for confirmation, then offers Undo', async () => {
    const { fixture, tasks, toast } = await setup();
    button(el(fixture), 'Load sample data')!.click();
    await until(fixture, () => expect(cardTitles(fixture, 'TODO')).toContain('Reply to pending emails'));

    el(fixture).querySelector<HTMLButtonElement>('button[aria-label="Actions for Reply to pending emails"]')!.click();
    fixture.detectChanges();
    button(el(fixture).querySelector('[role="menu"]')!, 'Delete')!.click();
    fixture.detectChanges();

    const dialog = el(fixture).querySelector('app-confirm-dialog')!;
    expect(dialog.textContent).toContain('Delete this task?');
    // Cancelling leaves the task alone.
    button(dialog, 'Cancel')!.click();
    fixture.detectChanges();
    expect(el(fixture).querySelector('app-confirm-dialog')).toBeNull();
    expect(tasks.all().some((t) => t.title === 'Reply to pending emails')).toBe(true);

    el(fixture).querySelector<HTMLButtonElement>('button[aria-label="Actions for Reply to pending emails"]')!.click();
    fixture.detectChanges();
    button(el(fixture).querySelector('[role="menu"]')!, 'Delete')!.click();
    fixture.detectChanges();
    button(el(fixture).querySelector('app-confirm-dialog')!, 'Delete')!.click();

    await until(fixture, () => expect(cardTitles(fixture, 'TODO')).not.toContain('Reply to pending emails'));
    const undo = toast.toasts().find((t) => t.actionLabel === 'Undo');
    expect(undo).toBeTruthy();
    undo!.action!();
    await until(fixture, () => expect(cardTitles(fixture, 'TODO')).toContain('Reply to pending emails'));
  });

  it('opens the create drawer from "New task" and validates the title', async () => {
    const { fixture } = await setup();
    button(el(fixture), 'Create your first task')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const drawer = el(fixture).querySelector('app-task-drawer')!;
    expect(drawer.querySelector('[role="dialog"]')!.getAttribute('aria-modal')).toBe('true');
    expect(drawer.textContent).toContain('New task');

    button(drawer, 'Create task')!.click();
    fixture.detectChanges();
    expect(drawer.querySelector('#f-title')!.getAttribute('aria-invalid')).toBe('true');
    expect(drawer.textContent).toContain('A title is required.');

    const title = drawer.querySelector<HTMLInputElement>('#f-title')!;
    title.value = 'Write tests';
    title.dispatchEvent(new Event('input'));
    button(drawer, 'Create task')!.click();

    await until(fixture, () => expect(cardTitles(fixture, 'TODO')).toEqual(['Write tests']));
    expect(el(fixture).querySelector('app-task-drawer')).toBeNull();
  });
});
