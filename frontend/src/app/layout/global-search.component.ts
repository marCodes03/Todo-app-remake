import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, inject, viewChild, afterNextRender } from '@angular/core';
import { IconComponent } from '../components/icon.component';
import { SearchService } from '../services/search.service';

@Component({
  selector: 'app-global-search',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  host: { class: 'hidden min-w-0 flex-1 justify-center md:flex' },
  template: `
    <div
      class="flex w-full max-w-md items-center gap-2 rounded-xl border border-card bg-surface-inset px-3 py-2 shadow-soft-inset focus-within:border-[var(--focus-ring)]"
    >
      <app-icon name="search" [size]="16" />
      <input
        #box
        type="search"
        class="min-w-0 flex-1 bg-transparent text-sm text-primary outline-none placeholder:text-muted"
        placeholder="Search tasks and notes..."
        aria-label="Search tasks and notes"
        autocomplete="off"
        [value]="search.query()"
        (input)="search.query.set(box.value)"
        (keydown.escape)="onEscape($event, box)"
      />
      <kbd class="hidden rounded border border-card bg-surface px-1.5 py-0.5 font-mono text-xs text-muted lg:block">Ctrl K</kbd>
    </div>
  `,
})
export class GlobalSearchComponent implements OnDestroy {
  protected readonly search = inject(SearchService);
  private readonly box = viewChild.required<ElementRef<HTMLInputElement>>('box');

  constructor() {
    afterNextRender(() => this.search.register(this.box().nativeElement));
  }

  ngOnDestroy(): void {
    this.search.register(null);
  }

  protected onEscape(event: Event, input: HTMLInputElement): void {
    // First Escape clears the text; with nothing to clear, it leaves the box.
    if (this.search.query()) {
      this.search.clear();
      event.stopPropagation();
    } else {
      input.blur();
    }
  }
}
