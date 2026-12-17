import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { PriorityCode, StatusCode, TaskDraft } from '../../models/task.models';
import { NoteService } from '../../services/note.service';
import { PomodoroLogService } from '../../services/pomodoro-log.service';
import { TaskService } from '../../services/task.service';
import { shortWeekday } from '../../utils/calendar-dates';
import { todayString } from '../../utils/dates';
import { DashboardComponent } from './dashboard.component';

const draft = (title: string, statusCode: StatusCode = 'TODO', priorityCode: PriorityCode = 'MEDIUM'): TaskDraft => ({
  title,
  description: '',
  statusCode,
  priorityCode,
  estimatedPomodoros: 2,
  dueDate: null,
  dueTime: null,
  subtasks: [],
});

async function setup() {
  localStorage.clear();
  localStorage.setItem('aether-user', JSON.stringify({ id: crypto.randomUUID(), email: 'a@b.co', name: 'Ada', role: 'user' }));
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  const fixture = TestBed.createComponent(DashboardComponent);
  fixture.detectChanges();
  await fixture.whenStable();
  return {
    fixture,
    tasks: TestBed.inject(TaskService),
    logs: TestBed.inject(PomodoroLogService),
    notes: TestBed.inject(NoteService),
    http: TestBed.inject(HttpTestingController),
  };
}

type F = ComponentFixture<DashboardComponent>;
const el = (f: F) => f.nativeElement as HTMLElement;
const card = (f: F, label: string) =>
  Array.from(el(f).querySelectorAll<HTMLElement>('app-kpi-card')).find((c) => c.querySelector('h3')!.textContent!.trim() === label)!;
const value = (f: F, label: string) => card(f, label).querySelector('p.font-mono')!.textContent!.trim();
const caption = (f: F, label: string) => card(f, label).textContent!;
const bars = (f: F) => Array.from(el(f).querySelectorAll<HTMLElement>('[role="img"][aria-label]'));
const button = (root: ParentNode, text: string) =>
  Array.from(root.querySelectorAll('button')).find((b) => b.textContent!.trim() === text) as HTMLButtonElement | undefined;

async function until(f: F, check: () => void) {
  await vi.waitFor(() => {
    f.detectChanges();
    check();
  });
}

describe('DashboardComponent', () => {
  it('has a single page heading and the four KPI cards', async () => {
    const { fixture } = await setup();
    expect(el(fixture).querySelectorAll('h1')).toHaveLength(1);
    expect(el(fixture).querySelector('h1')!.textContent).toBe('Dashboard');
    expect(Array.from(el(fixture).querySelectorAll('app-kpi-card h3')).map((h) => h.textContent!.trim())).toEqual([
      'Completed Pomodoros',
      'Total focus time',
      'Completion rate',
      'Notes',
    ]);
  });

  it('shows friendly empty states instead of zeros that look broken', async () => {
    const { fixture } = await setup();
    expect(value(fixture, 'Completed Pomodoros')).toBe('0');
    expect(value(fixture, 'Total focus time')).toBe('0 h');
    expect(value(fixture, 'Completion rate')).toBe('—');
    expect(caption(fixture, 'Completion rate')).toContain('Add tasks to see your progress');
    expect(value(fixture, 'Notes')).toBe('0');
    expect(el(fixture).textContent).toContain('No focus sessions this week yet.');
    expect(el(fixture).textContent).toContain('No tasks yet.');
    expect(el(fixture).textContent).toContain('Complete a focus session to start a streak.');
    expect(el(fixture).textContent).not.toContain('NaN');
    expect(card(fixture, 'Completed Pomodoros').textContent).not.toContain('vs previous'); // no trend without data
  });

  it('KPI cards follow new sessions, tasks and notes immediately', async () => {
    const { fixture, tasks, logs, notes } = await setup();
    await logs.add({ taskId: null, durationMinutes: 25, mode: 'Focus' });
    await logs.add({ taskId: null, durationMinutes: 50, mode: 'Focus' });
    await logs.add({ taskId: null, durationMinutes: 5, mode: 'ShortBreak' }); // breaks never count
    await tasks.create(draft('done one', 'DONE'));
    await tasks.create(draft('open one'));
    await notes.create('a note');

    await until(fixture, () => {
      expect(value(fixture, 'Completed Pomodoros')).toBe('2');
      expect(value(fixture, 'Total focus time')).toBe('1.3 h'); // 75 minutes, not 2 x 25
      expect(value(fixture, 'Completion rate')).toBe('50%');
      expect(value(fixture, 'Notes')).toBe('1');
    });
    expect(caption(fixture, 'Total focus time')).toContain('75 minutes logged');
    expect(caption(fixture, 'Completion rate')).toContain('1 of 2 tasks done');
    expect(caption(fixture, 'Completed Pomodoros')).toContain('+2 vs previous 7 days');
  });

  it('archived tasks drop out of the completion rate', async () => {
    const { fixture, tasks } = await setup();
    await tasks.create(draft('finished', 'DONE'));
    await until(fixture, () => expect(value(fixture, 'Completion rate')).toBe('100%'));
    await tasks.archiveCompleted();
    await until(fixture, () => expect(value(fixture, 'Completion rate')).toBe('—'));
  });

  it('weekly chart: Monday to Sunday, labelled bars, today marked, busiest day announced', async () => {
    const { fixture, logs } = await setup();
    await logs.add({ taskId: null, durationMinutes: 25, mode: 'Focus' });
    await logs.add({ taskId: null, durationMinutes: 25, mode: 'Focus' });

    await until(fixture, () => expect(bars(fixture)).toHaveLength(7));
    await until(fixture, () => expect(bars(fixture).some((b) => b.getAttribute('aria-label')!.includes('2 Pomodoros'))).toBe(true));
    const todayBar = bars(fixture).find((b) => b.getAttribute('aria-label')!.includes('(today)'))!;
    expect(todayBar.getAttribute('aria-label')).toContain('2 Pomodoros, 0.8 h of focus, the busiest day');
    expect(todayBar.getAttribute('tabindex')).toBe('0'); // reachable by keyboard
    expect(el(fixture).textContent).toContain('2 Pomodoros · 0.8 h focus');
    expect(el(fixture).textContent).not.toContain('No focus sessions this week yet.');

    const dayLabels = Array.from(el(fixture).querySelectorAll('app-weekly-activity-chart [aria-hidden="true"].grid span:first-child')).map((s) => s.textContent!.trim());
    expect(dayLabels[0]).toBe(shortWeekday('2026-10-19')); // Monday first
    expect(dayLabels[6]).toBe(shortWeekday('2026-10-25')); // Sunday last
    expect(todayString()).toMatch(/^\d{4}-\d\d-\d\d$/);
  });

  it('shows a tooltip on keyboard focus and hover, and Escape dismisses it', async () => {
    const { fixture, logs } = await setup();
    await logs.add({ taskId: null, durationMinutes: 25, mode: 'Focus' });
    await until(fixture, () => expect(bars(fixture).some((b) => b.getAttribute('aria-label')!.includes('1 Pomodoro,'))).toBe(true));
    const bar = bars(fixture).find((b) => b.getAttribute('aria-label')!.includes('(today)'))!;

    expect(el(fixture).querySelector('.tip')).toBeNull();
    bar.dispatchEvent(new Event('focus'));
    fixture.detectChanges();
    expect(el(fixture).querySelector('.tip')!.textContent).toContain('1 Pomodoro');
    expect(el(fixture).querySelector('.tip')!.textContent).toContain('0.4 h focus');

    bar.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(el(fixture).querySelector('.tip')).toBeNull();

    bar.dispatchEvent(new Event('pointerenter'));
    fixture.detectChanges();
    expect(el(fixture).querySelector('.tip')).not.toBeNull();
    bar.dispatchEvent(new Event('pointerleave'));
    fixture.detectChanges();
    expect(el(fixture).querySelector('.tip')).toBeNull();
  });

  it('offers the same data as a table', async () => {
    const { fixture, logs } = await setup();
    await logs.add({ taskId: null, durationMinutes: 25, mode: 'Focus' });
    await until(fixture, () => expect(bars(fixture).some((b) => b.getAttribute('aria-label')!.includes('1 Pomodoro,'))).toBe(true));

    button(el(fixture), 'View as table')!.click();
    fixture.detectChanges();
    const table = el(fixture).querySelector('table')!;
    expect(table.querySelector('caption')!.textContent).toContain('Focus sessions per day this week');
    expect(table.querySelectorAll('tbody tr')).toHaveLength(7);
    expect(Array.from(table.querySelectorAll('thead th')).map((h) => h.getAttribute('scope'))).toEqual(['col', 'col', 'col']);
    expect(table.textContent).toContain('(today)');
    expect(button(el(fixture), 'View as chart')!.getAttribute('aria-pressed')).toBe('true');
    expect(bars(fixture)).toHaveLength(0);

    button(el(fixture), 'View as chart')!.click();
    fixture.detectChanges();
    expect(el(fixture).querySelector('table')).toBeNull();
    expect(bars(fixture)).toHaveLength(7);
  });

  it('priority bars match the real split, add up to 100%, and are exposed as progress bars', async () => {
    const { fixture, tasks } = await setup();
    await tasks.create(draft('h', 'TODO', 'HIGH'));
    await tasks.create(draft('m', 'TODO', 'MEDIUM'));
    await tasks.create(draft('l', 'DONE', 'LOW'));

    const percentsNow = () => Array.from(el(fixture).querySelectorAll('[role="progressbar"]')).map((b) => Number(b.getAttribute('aria-valuenow')));
    // The three tasks arrive one by one, so wait for the final split.
    await until(fixture, () => expect(percentsNow()).toEqual([34, 33, 33]));
    const bars3 = Array.from(el(fixture).querySelectorAll('[role="progressbar"]'));
    const percents = percentsNow();
    expect(percents.reduce((a, b) => a + b, 0)).toBe(100);
    expect(bars3[0]!.getAttribute('aria-label')).toBe('High priority: 1 task, 34 percent');
    expect(el(fixture).textContent).toContain('1 task · 34%');
    expect((bars3[0]!.firstElementChild as HTMLElement).style.width).toBe('34%');
  });

  it('streak card reflects today\'s activity', async () => {
    const { fixture, logs } = await setup();
    expect(el(fixture).querySelector('app-streak-card a')!.textContent).toContain('Start a focus session');

    await logs.add({ taskId: null, durationMinutes: 25, mode: 'Focus' });
    await until(fixture, () => expect(el(fixture).querySelector('app-streak-card')!.textContent).toContain("Today's session is done"));
    expect(el(fixture).querySelector('app-streak-card p.font-mono')!.textContent).toContain('1');
    expect(el(fixture).querySelector('app-streak-card a')).toBeNull();
  });

  it('never touches the network, however the data changes', async () => {
    const { fixture, tasks, logs, notes, http } = await setup();
    await logs.add({ taskId: null, durationMinutes: 25, mode: 'Focus' });
    await tasks.create(draft('a task'));
    await notes.create('a note');
    await until(fixture, () => expect(value(fixture, 'Completed Pomodoros')).toBe('1'));
    button(el(fixture), 'View as table')!.click();
    fixture.detectChanges();

    expect(http.match(() => true)).toHaveLength(0);
    http.verify();
  });
});
