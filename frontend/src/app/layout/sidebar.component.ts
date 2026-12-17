import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { IconComponent, IconName } from '../components/icon.component';

interface NavItem {
  path: string;
  label: string;
  icon: IconName;
}

@Component({
  selector: 'app-sidebar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, IconComponent],
  // Below md the sidebar is an off-canvas drawer; from md up it is an in-flow column that can collapse to icons.
  host: {
    class:
      'fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 -translate-x-full flex-col border-r border-card bg-sidebar p-3 transition-transform duration-300 ease-out data-[open=true]:translate-x-0 md:static md:z-auto md:translate-x-0 md:transition-[width] md:data-[collapsed=true]:w-20',
    '[attr.data-collapsed]': 'collapsed()',
    '[attr.data-open]': 'open()',
    '[attr.inert]': 'offscreen() ? "" : null',
  },
  template: `
    <div class="flex items-center gap-3 px-1.5 py-1" [class.justify-center]="collapsed()">
      <img src="logo.png" alt="" width="40" height="40" class="h-10 w-10 shrink-0 object-contain" />
      @if (!collapsed()) {
        <span class="font-display text-xl font-bold tracking-tight">Aether</span>
      }
    </div>

    <nav class="mt-6 flex flex-1 flex-col gap-1.5" aria-label="Main navigation">
      @for (item of items; track item.path) {
        <a
          [routerLink]="item.path"
          routerLinkActive="nav-active"
          ariaCurrentWhenActive="page"
          class="nav-link group relative flex min-h-11 items-center gap-3 rounded-2xl border border-transparent px-3.5 py-3 text-sm font-medium text-muted transition-colors duration-200 hover:border-card hover:bg-surface-inset hover:text-primary"
          [class.justify-center]="collapsed()"
          [attr.aria-label]="collapsed() ? item.label : null"
          (click)="navigate.emit()"
        >
          <app-icon [name]="item.icon" />
          @if (!collapsed()) {
            <span>{{ item.label }}</span>
          }
          @if (collapsed()) {
            <!-- Visual-only: the link's aria-label already carries the name. -->
            <span
              aria-hidden="true"
              class="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg border border-card bg-surface px-2.5 py-1.5 text-xs font-semibold text-primary opacity-0 shadow-soft-md transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
            >
              {{ item.label }}
            </span>
          }
        </a>
      }
    </nav>

    <button
      type="button"
      class="icon-btn mt-3 self-end max-md:hidden"
      [class.self-center]="collapsed()"
      [attr.aria-label]="collapsed() ? 'Expand sidebar' : 'Collapse sidebar'"
      [attr.aria-expanded]="!collapsed()"
      (click)="toggle.emit()"
    >
      <app-icon name="panel" />
    </button>
  `,
  styles: `
    .nav-link.nav-active {
      background-color: var(--nav-active-bg);
      color: var(--nav-active-fg);
      font-weight: 600;
      box-shadow: var(--shadow-sm);
    }
  `,
})
export class SidebarComponent {
  /** Icon-only mode (md and up). */
  readonly collapsed = input(false);
  /** Whether the mobile drawer is showing. */
  readonly open = input(false);
  /** True while the drawer is hidden, so its links leave the tab order. */
  readonly offscreen = input(false);
  readonly toggle = output();
  readonly navigate = output();

  protected readonly items: NavItem[] = [
    { path: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
    { path: '/kanban', label: 'Kanban Tasks', icon: 'kanban' },
    { path: '/calendar', label: 'Schedule', icon: 'calendar' },
    { path: '/notepad', label: 'Notepad', icon: 'notepad' },
    { path: '/pomodoro', label: 'Focus Timer', icon: 'timer' },
  ];
}
