import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** A circular progress ring with projected content in the middle. `progress` runs 0 to 1. */
@Component({
  selector: 'app-dial',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative inline-flex items-center justify-center', '[style.width.px]': 'size()', '[style.height.px]': 'size()' },
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" [attr.viewBox]="'0 0 ' + size() + ' ' + size()" aria-hidden="true">
      <circle
        [attr.cx]="size() / 2"
        [attr.cy]="size() / 2"
        [attr.r]="radius()"
        fill="none"
        [attr.stroke-width]="stroke()"
        stroke="var(--dial-track)"
      />
      <circle
        [attr.cx]="size() / 2"
        [attr.cy]="size() / 2"
        [attr.r]="radius()"
        fill="none"
        [attr.stroke-width]="stroke()"
        stroke="var(--dial-progress)"
        stroke-linecap="round"
        [attr.stroke-dasharray]="circumference()"
        [attr.stroke-dashoffset]="circumference() * (1 - clamped())"
        [attr.transform]="'rotate(-90 ' + size() / 2 + ' ' + size() / 2 + ')'"
        style="transition: stroke-dashoffset 400ms cubic-bezier(0.25, 0.8, 0.25, 1)"
      />
    </svg>
    <div class="absolute inset-0 flex flex-col items-center justify-center text-center">
      <ng-content />
    </div>
  `,
})
export class DialComponent {
  readonly progress = input(0);
  readonly size = input(240);
  readonly stroke = input(14);

  protected readonly clamped = computed(() => Math.min(1, Math.max(0, this.progress())));
  protected readonly radius = computed(() => (this.size() - this.stroke()) / 2);
  protected readonly circumference = computed(() => 2 * Math.PI * this.radius());
}
