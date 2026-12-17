import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { DialogDirective } from './dialog.directive';

@Component({
  imports: [DialogDirective],
  template: `
    <button id="opener" type="button" (click)="open.set(true)">Open</button>
    @if (open()) {
      <div appDialog (dialogClose)="closed()" role="dialog" aria-modal="true">
        <button id="first" type="button">First</button>
        <input id="auto" data-autofocus />
        <button id="last" type="button">Last</button>
      </div>
    }
  `,
})
class HostComponent {
  readonly open = signal(false);
  readonly closed = vi.fn(() => this.open.set(false));
}

describe('DialogDirective', () => {
  async function openDialog() {
    const fixture = TestBed.createComponent(HostComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const opener = fixture.nativeElement.querySelector('#opener') as HTMLButtonElement;
    opener.focus();
    opener.click();
    fixture.detectChanges();
    await fixture.whenStable();
    return { fixture, opener, root: fixture.nativeElement as HTMLElement };
  }

  it('moves focus to [data-autofocus] when it opens', async () => {
    const { root } = await openDialog();
    expect(document.activeElement).toBe(root.querySelector('#auto'));
  });

  it('wraps Tab and Shift+Tab inside the dialog', async () => {
    const { root } = await openDialog();
    const dialog = root.querySelector('[role="dialog"]')!;
    const first = root.querySelector<HTMLElement>('#first')!;
    const last = root.querySelector<HTMLElement>('#last')!;

    last.focus();
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    dialog.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(first);

    const back = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true });
    dialog.dispatchEvent(back);
    expect(document.activeElement).toBe(last);
  });

  it('closes on Escape and returns focus to the element that opened it', async () => {
    const { fixture, root, opener } = await openDialog();
    root.querySelector('[role="dialog"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.closed).toHaveBeenCalled();
    expect(root.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });
});
