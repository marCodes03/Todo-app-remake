import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** The page-level heading. Each route renders exactly one, so every page has an `<h1>`. */
@Component({
  selector: 'app-page-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'mb-5 block' },
  template: `
    <h1 class="font-display text-2xl font-bold tracking-tight md:text-3xl">{{ title() }}</h1>
    @if (subtitle()) {
      <p class="mt-1 text-sm text-muted">{{ subtitle() }}</p>
    }
  `,
})
export class PageHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input('');
}
