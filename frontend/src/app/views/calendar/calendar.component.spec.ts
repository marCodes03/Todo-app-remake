import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { TaskDraft } from '../../models/task.models';
import { SearchService } from '../../services/search.service';
import { TaskService } from '../../services/task.service';
import { shortWeekday, startOfWeek } from '../../utils/calendar-dates';
import { addDays, todayString } from '../../utils/dates';
import { CalendarComponent } from './calendar.component';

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

async function setup() {
  localStorage.clear();
  localStorage.setItem('aether-user', JSON.stringify({ id: crypto.randomUUID(), email: 'a@b.co', name: 'Ada', role: 'user' }));
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  const tasks = TestBed.inject(TaskService);
  const fixture = TestBed.createComponent(CalendarComponent);
  fixture.detectChanges();
  await fixture.whenStable();
  return { fixture, tasks, search: TestBed.inject(SearchService) };
}

type F = ComponentFixture<CalendarComponent>;
const el = (f: F) => f.nativeElement as HTMLElement;
const button = (root: ParentNode, text: string) =>
  Array.from(root.querySelectorAll('button')).find((b) => b.textContent!.trim() === text) as HTMLButtonElement | undefined;
const cell = (f: F, d: string) => el(f).querySelector<HTMLElement>(`[role="gridcell"][data-date="${d}"]`)!;
const items = (root: ParentNode) => Array.from(root.querySelectorAll('app-calendar-item button')).map((b) => b.getAttribute('aria-label')!);
const title = (f: F) => el(f).querySelector('h2[aria-live]')!.textContent!.trim();

async function until(f: F, check: () => void) {
  await vi.waitFor(() => {
    f.detectChanges();
    check();
  });
}

describe('CalendarComponent', () => {
  const today = todayString();

  it('opens on the current month with today marked', async () => {
    const { fixture } = await setup();
    const grid = el(fixture).querySelector('[role="grid"]')!;
    expect(grid.getAttribute('aria-label')).toContain('calendar');
    expect(grid.querySelectorAll('[role="gridcell"]')).toHaveLength(42);
    expect(cell(fixture, today).getAttribute('aria-current')).toBe('date');
    expect(button(el(fixture), 'Month')!.getAttribute('aria-pressed')).toBe('true');
    expect(title(fixture)).toBe(new Date().toLocaleDateString(undefined, { month: 'long', year: 'numeric' }));
  });

  it('shows tasks on their due date with priority in the label, and a "+N more" overflow', async () => {
    const { fixture, tasks } = await setup();
    for (const n of ['one', 'two', 'three', 'four', 'five']) await tasks.create(draft(n, { dueDate: today }));
    await tasks.create(draft('urgent', { dueDate: addDays(today, 1), priorityCode: 'HIGH', dueTime: '09:30' }));
    await tasks.create(draft('no date'));

    await until(fixture, () => expect(items(cell(fixture, today))).toHaveLength(3));
    expect(cell(fixture, today).textContent).toContain('+2 more');
    expect(cell(fixture, today).getAttribute('aria-label')).toContain('5 tasks');

    await until(fixture, () => expect(items(cell(fixture, addDays(today, 1)))).toHaveLength(1));
    expect(items(cell(fixture, addDays(today, 1)))[0]).toBe('urgent, High priority, at 09:30');
    expect(el(fixture).textContent).not.toContain('no date');
  });

  it('marks done and overdue tasks in text, not only color', async () => {
    const { fixture, tasks } = await setup();
    await tasks.create(draft('late', { dueDate: addDays(today, -1) }));
    await tasks.create(draft('finished', { dueDate: addDays(today, -1), statusCode: 'DONE' }));
    await until(fixture, () => expect(items(el(fixture))).toHaveLength(2));
    const labels = items(el(fixture));
    expect(labels.find((l) => l.startsWith('late'))).toContain('overdue');
    expect(labels.find((l) => l.startsWith('finished'))).toContain('done');
    expect(labels.find((l) => l.startsWith('finished'))).not.toContain('overdue');
  });

  it('Next and Previous change the month; Today returns', async () => {
    const { fixture } = await setup();
    const start = title(fixture);
    el(fixture).querySelector<HTMLButtonElement>('button[aria-label="Next"]')!.click();
    fixture.detectChanges();
    expect(title(fixture)).not.toBe(start);
    el(fixture).querySelector<HTMLButtonElement>('button[aria-label="Previous"]')!.click();
    fixture.detectChanges();
    expect(title(fixture)).toBe(start);

    el(fixture).querySelector<HTMLButtonElement>('button[aria-label="Next"]')!.click();
    button(el(fixture), 'Today')!.click();
    fixture.detectChanges();
    expect(title(fixture)).toBe(start);
  });

  it('switching views keeps the selected date and remembers the choice', async () => {
    const { fixture, tasks } = await setup();
    const target = addDays(today, 3);
    await tasks.create(draft('on target', { dueDate: target }));
    await until(fixture, () => expect(items(cell(fixture, target))).toHaveLength(1));

    cell(fixture, target).click(); // opening a day goes to the day view
    fixture.detectChanges();
    expect(button(el(fixture), 'Day')!.getAttribute('aria-pressed')).toBe('true');
    expect(el(fixture).textContent).toContain('On target'.toLowerCase());
    expect(localStorage.getItem('aether-calendar-view')).toBe('day');

    button(el(fixture), 'Week')!.click();
    fixture.detectChanges();
    expect(items(el(fixture))).toContain('on target, Medium priority');
    expect(el(fixture).querySelectorAll('app-week-view section')).toHaveLength(7);

    button(el(fixture), 'Month')!.click();
    fixture.detectChanges();
    expect(cell(fixture, target).getAttribute('aria-selected')).toBe('true');
  });

  it('week view runs Monday to Sunday; day view separates all-day from timed items', async () => {
    const { fixture, tasks } = await setup();
    await tasks.create(draft('all day', { dueDate: today }));
    await tasks.create(draft('standup', { dueDate: today, dueTime: '09:00' }));
    await tasks.create(draft('review', { dueDate: today, dueTime: '15:30' }));
    await until(fixture, () => expect(items(cell(fixture, today))).toHaveLength(3));

    button(el(fixture), 'Week')!.click();
    fixture.detectChanges();
    const names = Array.from(el(fixture).querySelectorAll('app-week-view section > button span:first-child')).map((s) => s.textContent!.trim());
    expect(names).toHaveLength(7);
    // Weeks start on Monday and end on Sunday.
    expect(names[0]).toBe(shortWeekday(startOfWeek(today)));
    expect(names[0]).toBe(shortWeekday('2026-10-19')); // a known Monday
    expect(names[6]).toBe(shortWeekday('2026-10-25')); // the Sunday after it

    button(el(fixture), 'Day')!.click();
    fixture.detectChanges();
    const headings = Array.from(el(fixture).querySelectorAll('app-day-view h3')).map((h) => h.textContent!.trim());
    expect(headings).toEqual(['All day', 'Scheduled']);
    expect(items(el(fixture)).map((l) => l.split(',')[0])).toEqual(['all day', 'standup', 'review']);
  });

  it('an empty day offers a way to add a task for that date', async () => {
    const { fixture, tasks } = await setup();
    button(el(fixture), 'Day')!.click();
    fixture.detectChanges();
    expect(el(fixture).textContent).toContain('Nothing scheduled');

    button(el(fixture), 'Add task')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const drawer = el(fixture).querySelector('app-task-drawer')!;
    expect(drawer.textContent).toContain('New task');
    expect(drawer.querySelector('button#f-date')!.textContent).toContain(String(new Date().getFullYear()));

    const input = drawer.querySelector<HTMLInputElement>('#f-title')!;
    input.value = 'Planned from the calendar';
    input.dispatchEvent(new Event('input'));
    button(drawer, 'Create task')!.click();
    await vi.waitFor(() => expect(tasks.all().find((t) => t.title === 'Planned from the calendar')?.dueDate).toBe(today));
  });

  it('clicking a task opens its details in the drawer', async () => {
    const { fixture, tasks } = await setup();
    await tasks.create(draft('click me', { dueDate: today, description: 'details here' }));
    await until(fixture, () => expect(items(cell(fixture, today))).toHaveLength(1));

    el(fixture).querySelector<HTMLButtonElement>('app-calendar-item button')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const drawer = el(fixture).querySelector('app-task-drawer')!;
    expect(drawer.textContent).toContain('click me');
    expect(drawer.textContent).toContain('details here');
  });

  it('keyboard: arrow keys move the selected day and focus; Enter opens the day', async () => {
    const { fixture } = await setup();
    const start = cell(fixture, today);
    expect(start.getAttribute('tabindex')).toBe('0');
    start.focus();
    start.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));

    const tomorrow = addDays(today, 1);
    await until(fixture, () => expect(cell(fixture, tomorrow).getAttribute('aria-selected')).toBe('true'));
    await vi.waitFor(() => expect(document.activeElement).toBe(cell(fixture, tomorrow)));
    expect(cell(fixture, tomorrow).getAttribute('tabindex')).toBe('0');
    expect(cell(fixture, today).getAttribute('tabindex')).toBe('-1');

    cell(fixture, tomorrow).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(button(el(fixture), 'Day')!.getAttribute('aria-pressed')).toBe('true');
  });

  it('the global search filters what the calendar shows', async () => {
    const { fixture, tasks, search } = await setup();
    await tasks.create(draft('quarterly report', { dueDate: today }));
    await tasks.create(draft('gym', { dueDate: today }));
    await until(fixture, () => expect(items(cell(fixture, today))).toHaveLength(2));

    search.query.set('report');
    await until(fixture, () => expect(items(cell(fixture, today))).toHaveLength(1));
    expect(el(fixture).textContent).toContain('Filtering by');
    button(el(fixture), 'Clear')!.click();
    await until(fixture, () => expect(items(cell(fixture, today))).toHaveLength(2));
  });

  it('archived and deleted tasks never appear', async () => {
    const { fixture, tasks } = await setup();
    const done = await tasks.create(draft('archive me', { dueDate: today, statusCode: 'DONE' }));
    const gone = await tasks.create(draft('delete me', { dueDate: today }));
    await tasks.create(draft('stay', { dueDate: today }));
    await until(fixture, () => expect(items(cell(fixture, today))).toHaveLength(3));

    await tasks.archiveCompleted();
    await tasks.delete(gone.id);
    expect(done.id).toBeTruthy();
    await until(fixture, () => expect(items(cell(fixture, today)).map((l) => l.split(',')[0])).toEqual(['stay']));
  });
});
