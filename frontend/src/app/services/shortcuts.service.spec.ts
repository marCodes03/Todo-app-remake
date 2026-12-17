import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { SearchService } from './search.service';
import { ShortcutsService } from './shortcuts.service';
import { TimerService } from './timer.service';
import { UiService } from './ui.service';

function setup(signedIn = true) {
  localStorage.clear();
  if (signedIn) {
    localStorage.setItem('aether-user', JSON.stringify({ id: 'u1', email: 'a@b.co', name: 'Ada', role: 'user' }));
  }
  const timer = { toggle: vi.fn() };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), { provide: TimerService, useValue: timer }],
  });
  TestBed.inject(ShortcutsService);
  return { timer, search: TestBed.inject(SearchService), ui: TestBed.inject(UiService) };
}

function press(init: KeyboardEventInit, target: EventTarget = document.body): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
}

describe('ShortcutsService', () => {
  it('Space toggles the timer when focus is not on a control', () => {
    const { timer } = setup();
    const event = press({ key: ' ', code: 'Space' });
    expect(timer.toggle).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true); // stops the page from scrolling
  });

  it('ignores Space and "?" while typing or on a button, link or checkbox', () => {
    const { timer, ui } = setup();
    for (const tag of ['input', 'textarea', 'select', 'button']) {
      const el = document.createElement(tag);
      document.body.appendChild(el);
      press({ key: ' ', code: 'Space' }, el);
      press({ key: '?' }, el);
      el.remove();
    }
    const checkbox = document.createElement('div');
    checkbox.setAttribute('role', 'checkbox');
    document.body.appendChild(checkbox);
    press({ key: ' ', code: 'Space' }, checkbox);
    checkbox.remove();

    expect(timer.toggle).not.toHaveBeenCalled();
    expect(ui.shortcutsOpen()).toBe(false);
  });

  it('Ctrl/Cmd+K focuses the search box, even while typing', () => {
    const { search } = setup();
    const focus = vi.spyOn(search, 'focus');
    const input = document.createElement('input');
    document.body.appendChild(input);
    const event = press({ key: 'k', ctrlKey: true }, input);
    press({ key: 'K', metaKey: true }, input);
    input.remove();
    expect(focus).toHaveBeenCalledTimes(2);
    expect(event.defaultPrevented).toBe(true);
  });

  it('Ctrl/Cmd+J opens and closes the Copilot, even while typing', () => {
    const { ui } = setup();
    const input = document.createElement('input');
    document.body.appendChild(input);
    const open = press({ key: 'j', ctrlKey: true }, input);
    expect(ui.copilotOpen()).toBe(true);
    expect(open.defaultPrevented).toBe(true); // keeps the browser from opening its downloads list
    press({ key: 'J', metaKey: true }, input);
    expect(ui.copilotOpen()).toBe(false);
    input.remove();
  });

  it('lists the Copilot shortcut in the help dialog data', async () => {
    const { SHORTCUTS } = await import('./shortcuts.service');
    expect(SHORTCUTS.some((s: { keys: string[] }) => s.keys.join('+') === 'Ctrl/Cmd+J')).toBe(true);
  });

  it('"?" opens the shortcut list', () => {
    const { ui } = setup();
    press({ key: '?' });
    expect(ui.shortcutsOpen()).toBe(true);
  });

  it('does nothing for modified keys or when signed out', () => {
    const { timer } = setup();
    press({ key: ' ', code: 'Space', ctrlKey: true });
    press({ key: ' ', code: 'Space', altKey: true });
    expect(timer.toggle).not.toHaveBeenCalled();

    const out = setup(false);
    press({ key: ' ', code: 'Space' });
    press({ key: 'k', ctrlKey: true });
    expect(out.timer.toggle).not.toHaveBeenCalled();
  });
});
