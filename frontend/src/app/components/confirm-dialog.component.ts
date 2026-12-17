import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { DialogDirective } from './dialog.directive';

@Component({
  selector: 'app-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DialogDirective],
  template: `
    <div class="fixed inset-0 z-[55] flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-midnight-nebula/50 backdrop-blur-sm" (click)="cancel.emit()"></div>
      <div
        appDialog
        (dialogClose)="cancel.emit()"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        class="relative w-full max-w-sm rounded-3xl border border-card bg-surface p-6 shadow-soft-lg"
      >
        <h2 id="confirm-title" class="font-display text-lg font-bold tracking-tight">{{ title() }}</h2>
        <p id="confirm-message" class="mt-2 text-sm text-muted">{{ message() }}</p>
        <div class="mt-6 flex justify-end gap-3">
          <button type="button" class="btn-ghost" data-autofocus (click)="cancel.emit()">Cancel</button>
          <button type="button" class="btn-primary" [class.btn-danger]="danger()" (click)="confirm.emit()">
            {{ confirmLabel() }}
          </button>
        </div>
      </div>
    </div>
  `,
})
export class ConfirmDialogComponent {
  readonly title = input.required<string>();
  readonly message = input.required<string>();
  readonly confirmLabel = input('Confirm');
  readonly danger = input(false);
  readonly confirm = output();
  readonly cancel = output();
}
