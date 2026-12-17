import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PriorityShare } from '../../utils/analytics-calc';

@Component({
  selector: 'app-priority-distribution',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  host: { class: 'bento-card block p-5 md:p-6' },
  template: `
    <h3 id="priority-title" class="font-display text-lg font-bold tracking-tight">Tasks by priority</h3>
    <p class="mb-4 text-sm text-muted">Share of your open and finished tasks (archived tasks are not counted).</p>

    @if (total() === 0) {
      <p class="rounded-2xl border border-dashed border-card px-4 py-8 text-center text-sm text-muted">
        No tasks yet. <a routerLink="/kanban" class="font-semibold text-link underline underline-offset-2">Add a task on the board</a> to see the split.
      </p>
    } @else {
      <ul class="flex flex-col gap-4" aria-labelledby="priority-title">
        @for (p of shares(); track p.code) {
          <li>
            <div class="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
              <span class="font-semibold">{{ p.label }}</span>
              <span class="font-mono text-muted">{{ p.count }} {{ p.count === 1 ? 'task' : 'tasks' }} · {{ p.percent }}%</span>
            </div>
            <div
              class="h-3 overflow-hidden rounded-full border border-card bg-surface-inset shadow-soft-inset"
              role="progressbar"
              aria-valuemin="0"
              aria-valuemax="100"
              [attr.aria-valuenow]="p.percent"
              [attr.aria-label]="p.label + ' priority: ' + p.count + (p.count === 1 ? ' task, ' : ' tasks, ') + p.percent + ' percent'"
            >
              <div class="fill h-full rounded-full transition-all duration-300" [attr.data-code]="p.code" [style.width.%]="p.percent"></div>
            </div>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    .fill[data-code='HIGH'] { background: var(--color-alert-red); }
    /* Light mode needs a deeper gold to keep 3:1 contrast against the pale track; the brand gold works on dark. */
    .fill[data-code='MEDIUM'] { background: #A67C00; }
    :host-context([data-theme='dark']) .fill[data-code='MEDIUM'] { background: var(--color-gold); }
    .fill[data-code='LOW'] { background: var(--color-abyssal); }
    :host-context([data-theme='dark']) .fill[data-code='LOW'] { background: var(--color-mint); }
  `,
})
export class PriorityDistributionComponent {
  readonly shares = input.required<PriorityShare[]>();
  readonly total = input.required<number>();
}
