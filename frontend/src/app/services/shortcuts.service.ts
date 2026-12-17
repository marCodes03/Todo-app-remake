import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, inject } from '@angular/core';
import { AuthService } from './auth.service';
import { SearchService } from './search.service';
import { TimerService } from './timer.service';
import { UiService } from './ui.service';

export interface ShortcutInfo {
  keys: string[];
  description: string;
}

export const SHORTCUTS: ShortcutInfo[] = [
  { keys: ['Ctrl/Cmd', 'K'], description: 'Focus the search box' },
  { keys: ['Ctrl/Cmd', 'J'], description: 'Open or close the Copilot' },
  { keys: ['Space'], description: 'Start or pause the focus timer (when not typing)' },
  { keys: ['?'], description: 'Show this list of shortcuts' },
  { keys: ['Esc'], description: 'Close the open dialog, drawer or menu, or clear the search' },
];

/** Elements where a bare key press has its own meaning (typing, activating a control). */
const INTERACTIVE =
  'input, textarea, select, button, a[href], summary, [contenteditable=""], [contenteditable="true"], [role="button"], [role="menuitem"], [role="checkbox"], [role="switch"], [role="tab"]';

@Injectable({ providedIn: 'root' })
export class ShortcutsService {
  private readonly document = inject(DOCUMENT);
  private readonly auth = inject(AuthService);
  private readonly search = inject(SearchService);
  private readonly timer = inject(TimerService);
  private readonly ui = inject(UiService);

  constructor() {
    const listener = (e: KeyboardEvent) => this.onKeydown(e);
    this.document.addEventListener('keydown', listener);
    inject(DestroyRef).onDestroy(() => this.document.removeEventListener('keydown', listener));
  }

  private onKeydown(event: KeyboardEvent): void {
    if (!this.auth.isAuthenticated() || event.defaultPrevented) return;

    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.search.focus();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'j') {
      event.preventDefault(); // the browser's own Ctrl+J opens its downloads list
      this.ui.copilotOpen.update((open) => !open);
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const target = event.target as HTMLElement | null;
    if (target?.closest(INTERACTIVE)) return;

    if (event.key === ' ' || event.code === 'Space') {
      event.preventDefault();
      void this.timer.toggle();
    } else if (event.key === '?') {
      event.preventDefault();
      this.ui.shortcutsOpen.set(true);
    }
  }
}
