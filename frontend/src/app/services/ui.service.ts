import { Injectable, signal } from '@angular/core';

/** Open/closed state for app-wide overlays that can be triggered from several places. */
@Injectable({ providedIn: 'root' })
export class UiService {
  readonly shortcutsOpen = signal(false);
  readonly archivedOpen = signal(false);
  /** The AI Copilot drawer. */
  readonly copilotOpen = signal(false);
  /** When set, the "suggested subtasks" dialog is shown for this task (from the task drawer or the Copilot). */
  readonly deconstructTaskId = signal<string | null>(null);
}
