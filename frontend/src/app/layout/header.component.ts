import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { IconComponent } from '../components/icon.component';
import { ThemeService } from '../services/theme.service';
import { GlobalSearchComponent } from './global-search.component';
import { MiniTimerComponent } from './mini-timer.component';
import { ProfilePopoverComponent } from './profile-popover.component';

@Component({
  selector: 'app-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, ProfilePopoverComponent, GlobalSearchComponent, MiniTimerComponent],
  host: {
    class:
      'sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-card bg-canvas/80 px-4 py-3 backdrop-blur-md md:px-8 md:py-4',
  },
  template: `
    <div class="flex min-w-0 items-center gap-3">
      <button
        type="button"
        class="icon-btn -ml-2 border border-card bg-surface shadow-soft-sm md:hidden"
        data-nav-toggle
        aria-label="Open navigation"
        aria-controls="app-sidebar"
        [attr.aria-expanded]="navOpen()"
        (click)="menu.emit()"
      >
        <app-icon name="menu" />
      </button>
      <div class="min-w-0">
        <!-- Fixed app branding; each page renders its own <h1> in the content area. -->
        <p class="truncate font-display text-xl font-bold tracking-tight md:text-2xl">Aether Todo App</p>
        <p class="hidden truncate text-sm text-muted sm:block">Plan your tasks, focus, and get things done.</p>
      </div>
    </div>

    <app-global-search />

    <div class="flex items-center gap-2 md:gap-3">
      <app-mini-timer />

      <button
        type="button"
        class="icon-btn border border-card bg-surface shadow-soft-sm"
        [attr.aria-label]="theme.theme() === 'light' ? 'Switch to dark theme' : 'Switch to light theme'"
        (click)="theme.toggle()"
      >
        <app-icon [name]="theme.theme() === 'light' ? 'moon' : 'sun'" />
      </button>

      <app-profile-popover (changePassword)="changePassword.emit()" />
    </div>
  `,
})
export class HeaderComponent {
  protected readonly theme = inject(ThemeService);

  readonly navOpen = input(false);
  readonly menu = output();
  readonly changePassword = output();
}
