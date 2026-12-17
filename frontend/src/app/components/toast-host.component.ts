import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '../services/toast.service';

@Component({
  selector: 'app-toast-host',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4' },
  template: `
    <div role="status" aria-live="polite" class="flex w-full flex-col items-center gap-2">
      @for (toast of toasts.toasts(); track toast.id) {
        <div
          class="pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl border border-card bg-surface px-4 py-3 text-sm font-medium shadow-soft-lg"
        >
          <span>{{ toast.message }}</span>
          @if (toast.actionLabel) {
            <button
              type="button"
              class="rounded-lg px-2 py-1 font-semibold text-link underline underline-offset-2 hover:bg-surface-inset"
              (click)="run(toast.id)"
            >
              {{ toast.actionLabel }}
            </button>
          }
        </div>
      }
    </div>
  `,
})
export class ToastHostComponent {
  protected readonly toasts = inject(ToastService);

  protected run(id: number): void {
    const toast = this.toasts.toasts().find((t) => t.id === id);
    this.toasts.dismiss(id);
    toast?.action?.();
  }
}
