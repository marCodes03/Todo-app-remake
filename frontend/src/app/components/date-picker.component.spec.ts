import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { calendarBounds, monthTitle, nextMonday } from '../utils/calendar-dates';
import { addDays, todayString } from '../utils/dates';
import { DatePickerComponent } from './date-picker.component';

@Component({
  imports: [DatePickerComponent],
  template: `
    <div (keydown.escape)="outerEscape()">
      <app-date-picker inputId="due" ariaLabel="Due date" [date]="value()" (dateChange)="value.set($event)" />
    </div>
    <button id="after" type="button">after</button>
  `,
})
class HostComponent {
  readonly value = signal('');
  readonly outerEscape = vi.fn();
}

const today = () => todayString();

async function setup(initial = '') {
  TestBed.resetTestingModule();
  const fixture = TestBed.createComponent(HostComponent);
  fixture.componentInstance.value.set(initial);
  document.body.appendChild(fixture.nativeElement);
  fixture.detectChanges();
  await fixture.whenStable();
  return fixture;
}

const root = (f: ComponentFixture<HostComponent>) => f.nativeElement as HTMLElement;
const trigger = (f: ComponentFixture<HostComponent>) => root(f).querySelector<HTMLButtonElement>('button#due')!;
const panel = (f: ComponentFixture<HostComponent>) => root(f).querySelector('[role="dialog"]');
const day = (f: ComponentFixture<HostComponent>, d: string) => root(f).querySelector<HTMLButtonElement>(`[data-date="${d}"]`)!;
const text = (f: ComponentFixture<HostComponent>, label: string) =>
  Array.from(root(f).querySelectorAll('button')).find((b) => b.textContent!.trim() === label) as HTMLButtonElement;

async function open(f: ComponentFixture<HostComponent>) {
  trigger(f).click();
  f.detectChanges();
  await f.whenStable();
  f.detectChanges();
}

describe('DatePickerComponent', () => {
  it('shows "No date" until a date is chosen', async () => {
    const f = await setup();
    expect(trigger(f).textContent).toContain('No date');
    expect(trigger(f).getAttribute('aria-haspopup')).toBe('dialog');
    expect(trigger(f).getAttribute('aria-expanded')).toBe('false');
    expect(panel(f)).toBeNull();
  });

  it('opens a month grid, focusing the selected day (or today), and picks a day by click', async () => {
    const f = await setup();
    await open(f);
    expect(panel(f)).toBeTruthy();
    expect(trigger(f).getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(day(f, today())); // today is focused when nothing is selected
    expect(day(f, today()).getAttribute('aria-current')).toBe('date');

    const target = addDays(today(), 2);
    day(f, target).click();
    f.detectChanges();
    expect(f.componentInstance.value()).toBe(target);
    expect(panel(f)).toBeNull();
    expect(trigger(f).textContent).not.toContain('No date');
    expect(document.activeElement).toBe(trigger(f)); // focus returns to the button
  });

  it('opens on the selected date', async () => {
    const f = await setup('2026-12-25');
    await open(f);
    expect(root(f).textContent).toContain('December 2026');
    expect(day(f, '2026-12-25').getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(day(f, '2026-12-25'));
  });

  it('has Today, Tomorrow and Next Monday shortcuts, and Clear only when a date is set', async () => {
    const f = await setup();
    await open(f);
    expect(text(f, 'Clear')).toBeUndefined();

    text(f, 'Tomorrow').click();
    f.detectChanges();
    expect(f.componentInstance.value()).toBe(addDays(today(), 1));

    await open(f);
    text(f, 'Next Monday').click();
    f.detectChanges();
    expect(f.componentInstance.value()).toBe(nextMonday(today()));

    await open(f);
    text(f, 'Today').click();
    f.detectChanges();
    expect(f.componentInstance.value()).toBe(today());

    await open(f);
    text(f, 'Clear').click();
    f.detectChanges();
    expect(f.componentInstance.value()).toBe('');
    expect(trigger(f).textContent).toContain('No date');
  });

  it('arrow keys move focus across days and weeks, and cross into the next month', async () => {
    const f = await setup('2026-10-30');
    await open(f);
    const press = (key: string) => {
      (document.activeElement as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      f.detectChanges();
    };

    press('ArrowRight');
    await vi.waitFor(() => expect(document.activeElement).toBe(day(f, '2026-10-31')));
    press('ArrowRight'); // into November
    await vi.waitFor(() => expect(document.activeElement).toBe(day(f, '2026-11-01')));
    expect(root(f).textContent).toContain('November 2026');
    press('ArrowDown');
    await vi.waitFor(() => expect(document.activeElement).toBe(day(f, '2026-11-08')));
    press('Home');
    await vi.waitFor(() => expect(document.activeElement).toBe(day(f, '2026-11-02')));
    press('PageUp');
    await vi.waitFor(() => expect(root(f).textContent).toContain('October 2026'));

    // Enter/Space activate the focused button natively; confirm the click path selects.
    (document.activeElement as HTMLButtonElement).click();
    f.detectChanges();
    expect(f.componentInstance.value()).toMatch(/^2026-10-\d\d$/);
  });

  it('month buttons page through months', async () => {
    const f = await setup('2026-10-15');
    await open(f);
    root(f).querySelector<HTMLButtonElement>('button[aria-label="Next month"]')!.click();
    f.detectChanges();
    expect(root(f).textContent).toContain('November 2026');
    root(f).querySelector<HTMLButtonElement>('button[aria-label="Previous month"]')!.click();
    root(f).querySelector<HTMLButtonElement>('button[aria-label="Previous month"]')!.click();
    f.detectChanges();
    expect(root(f).textContent).toContain('September 2026');
  });

  it('Escape closes only the picker (not the dialog around it) and returns focus', async () => {
    const f = await setup();
    await open(f);
    (document.activeElement as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    f.detectChanges();
    expect(panel(f)).toBeNull();
    expect(f.componentInstance.outerEscape).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(document.activeElement).toBe(trigger(f)));
  });

  it('closes on an outside click without changing the value', async () => {
    const f = await setup('2026-10-15');
    await open(f);
    document.body.click();
    f.detectChanges();
    expect(panel(f)).toBeNull();
    expect(f.componentInstance.value()).toBe('2026-10-15');
  });

  it('refuses dates beyond ten years from today', async () => {
    const f = await setup();
    await open(f);
    const { max } = calendarBounds(today());
    const next = () => root(f).querySelector<HTMLButtonElement>('button[aria-label="Next month"]')!;
    // Page forward until the button disables itself; it must stop at the last allowed month.
    for (let i = 0; i < 200 && !next().disabled; i++) {
      next().click();
      f.detectChanges();
    }
    expect(next().disabled).toBe(true);
    expect(root(f).textContent).toContain(monthTitle(max));

    const days = Array.from(root(f).querySelectorAll<HTMLButtonElement>('button[data-date]'));
    const beyond = days.filter((b) => b.dataset['date']! > max);
    expect(beyond.length).toBeGreaterThan(0);
    expect(beyond.every((b) => b.disabled)).toBe(true);
    expect(days.find((b) => b.dataset['date'] === max)!.disabled).toBe(false);
    // ~120 month changes, each re-rendering the grid: slow on a busy machine, so allow generous time.
  }, 30_000);

  it('uses the browser date input on touch devices', async () => {
    const original = globalThis.matchMedia;
    globalThis.matchMedia = ((q: string) => ({ matches: q.includes('coarse'), media: q })) as unknown as typeof matchMedia;
    try {
      const f = await setup('2026-10-15');
      const native = root(f).querySelector<HTMLInputElement>('input[type="date"]')!;
      expect(native).toBeTruthy();
      expect(native.value).toBe('2026-10-15');
      expect(root(f).querySelector('button#due')).toBeNull();
      native.value = '2026-11-02';
      native.dispatchEvent(new Event('change'));
      expect(f.componentInstance.value()).toBe('2026-11-02');
    } finally {
      globalThis.matchMedia = original;
    }
  });
});
