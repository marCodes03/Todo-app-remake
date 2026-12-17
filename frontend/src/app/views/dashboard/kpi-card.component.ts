import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { IconComponent, IconName } from '../../components/icon.component';

export type KpiAccent = 'celeste' | 'gold' | 'green' | 'neutral';

@Component({
  selector: 'app-kpi-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  host: { class: 'bento-card flex flex-col gap-3 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-soft-md' },
  template: `
    <div class="flex items-start justify-between gap-3">
      <h3 class="text-xs font-semibold uppercase tracking-wider text-muted">{{ label() }}</h3>
      <span class="tile" [attr.data-accent]="accent()" aria-hidden="true"><app-icon [name]="icon()" [size]="18" /></span>
    </div>
    <p class="font-mono text-4xl font-bold tracking-tight">{{ value() }}</p>
    @if (caption()) {
      <p class="text-xs text-muted">{{ caption() }}</p>
    }
    @if (trend() !== null) {
      <p class="flex items-center gap-1 text-xs font-medium text-muted">
        @if (trend()! > 0) {
          <app-icon name="arrowUp" [size]="14" />
        } @else if (trend()! < 0) {
          <app-icon name="arrowDown" [size]="14" />
        }
        <span>{{ trendText() }}</span>
      </p>
    }
  `,
  styles: `
    .tile {
      display: inline-flex;
      height: 2.25rem;
      width: 2.25rem;
      align-items: center;
      justify-content: center;
      border-radius: 0.8rem;
      color: var(--color-ancient-forest);
      background: var(--surface-inset);
      box-shadow: var(--shadow-sm);
    }
    .tile[data-accent='celeste'] { background: var(--color-celeste); }
    .tile[data-accent='gold'] { background: var(--color-gold); }
    .tile[data-accent='green'] { background: var(--color-aether-green); }
  `,
})
export class KpiCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly icon = input.required<IconName>();
  readonly accent = input<KpiAccent>('neutral');
  readonly caption = input('');
  /** Change versus the previous period; null hides the indicator. */
  readonly trend = input<number | null>(null);
  readonly trendUnit = input('');

  protected readonly trendText = computed(() => {
    const t = this.trend();
    if (t === null) return '';
    const unit = this.trendUnit();
    if (t === 0) return 'No change vs previous 7 days';
    return `${t > 0 ? '+' : '−'}${Math.abs(t)}${unit ? ' ' + unit : ''} vs previous 7 days`;
  });
}
