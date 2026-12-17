import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { DialogDirective } from '../components/dialog.directive';
import { IconComponent } from '../components/icon.component';
import { SHORTCUTS } from '../services/shortcuts.service';

@Component({
  selector: 'app-shortcuts-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DialogDirective, IconComponent],
  template: `
    <div class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-midnight-nebula/50 backdrop-blur-sm" (click)="close.emit()"></div>
      <div
        appDialog
        (dialogClose)="close.emit()"
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-title"
        class="relative w-full max-w-md rounded-3xl border border-card bg-surface p-6 shadow-soft-lg"
      >
        <div class="mb-4 flex items-start justify-between gap-4">
          <h2 id="shortcuts-title" class="font-display text-xl font-bold tracking-tight">Keyboard shortcuts</h2>
          <button type="button" class="icon-btn -mr-2 -mt-2" aria-label="Close" data-autofocus (click)="close.emit()">
            <app-icon name="close" />
          </button>
        </div>
        <dl class="flex flex-col gap-3">
          @for (s of shortcuts; track s.description) {
            <div class="flex items-center justify-between gap-4">
              <dt class="text-sm">{{ s.description }}</dt>
              <dd class="flex shrink-0 gap-1">
                @for (key of s.keys; track key) {
                  <kbd class="rounded-md border border-card bg-surface-inset px-2 py-0.5 font-mono text-xs font-semibold">{{ key }}</kbd>
                }
              </dd>
            </div>
          }
        </dl>
      </div>
    </div>
  `,
})
export class ShortcutsDialogComponent {
  protected readonly shortcuts = SHORTCUTS;
  readonly close = output();
}
