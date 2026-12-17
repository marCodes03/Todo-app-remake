import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastHostComponent } from '../components/toast-host.component';
import { ShortcutsService } from '../services/shortcuts.service';
import { UiService } from '../services/ui.service';
import { ArchivedTasksModalComponent } from '../views/kanban/archived-tasks-modal.component';
import { SubtaskSuggestionsDialogComponent } from '../views/kanban/subtask-suggestions-dialog.component';
import { CopilotComponent } from './copilot.component';
import { ChangePasswordModalComponent } from './change-password-modal.component';
import { ShortcutsDialogComponent } from './shortcuts-dialog.component';
import { HeaderComponent } from './header.component';
import { SidebarComponent } from './sidebar.component';

const SIDEBAR_KEY = 'aether-sidebar-collapsed';

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_KEY) === 'true';
  } catch {
    return false;
  }
}

@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterOutlet,
    SidebarComponent,
    HeaderComponent,
    ChangePasswordModalComponent,
    ToastHostComponent,
    ShortcutsDialogComponent,
    ArchivedTasksModalComponent,
    CopilotComponent,
    SubtaskSuggestionsDialogComponent,
  ],
  host: {
    class: 'flex h-screen overflow-hidden bg-canvas text-primary',
    '(keydown.escape)': 'closeNav(true)',
  },
  template: `
    <a href="#main" class="skip-link" (click)="skipToContent($event)">Skip to content</a>

    @if (mobile() && navOpen()) {
      <div class="fixed inset-0 z-30 bg-midnight-nebula/50 backdrop-blur-sm" aria-hidden="true" (click)="closeNav(true)"></div>
    }

    <app-sidebar
      id="app-sidebar"
      [collapsed]="collapsed() && !mobile()"
      [open]="navOpen()"
      [offscreen]="mobile() && !navOpen()"
      (toggle)="toggleSidebar()"
      (navigate)="closeNav()"
    />

    <div class="flex min-w-0 flex-1 flex-col">
      <app-header
        [navOpen]="navOpen()"
        (menu)="openNav()"
        (changePassword)="showChangePassword.set(true)"
      />
      <main id="main" tabindex="-1" class="flex-1 overflow-y-auto p-4 outline-none md:p-8">
        <router-outlet />
      </main>
    </div>

    @if (showChangePassword()) {
      <app-change-password-modal (close)="showChangePassword.set(false)" />
    }
    @if (ui.shortcutsOpen()) {
      <app-shortcuts-dialog (close)="ui.shortcutsOpen.set(false)" />
    }
    @if (ui.archivedOpen()) {
      <app-archived-tasks-modal (close)="ui.archivedOpen.set(false)" />
    }
    <app-copilot />
    @if (ui.deconstructTaskId(); as taskId) {
      <app-subtask-suggestions-dialog [taskId]="taskId" (close)="ui.deconstructTaskId.set(null)" />
    }
    <app-toast-host />
  `,
})
export class ShellComponent {
  protected readonly ui = inject(UiService);
  // Instantiated here so global shortcuts only exist while signed in.
  private readonly shortcuts = inject(ShortcutsService);

  protected readonly collapsed = signal(readCollapsed());
  protected readonly showChangePassword = signal(false);
  protected readonly navOpen = signal(false);
  protected readonly mobile = signal(false);

  constructor() {
    if (typeof matchMedia !== 'function') return;
    const query = matchMedia('(max-width: 767px)');
    const sync = () => {
      this.mobile.set(query.matches);
      if (!query.matches) this.navOpen.set(false);
    };
    sync();
    query.addEventListener('change', sync);
    inject(DestroyRef).onDestroy(() => query.removeEventListener('change', sync));
  }

  protected openNav(): void {
    this.navOpen.set(true);
    // Wait a tick so the drawer is no longer inert, then move focus into it.
    setTimeout(() => document.querySelector<HTMLElement>('#app-sidebar nav a')?.focus());
  }

  protected closeNav(restoreFocus = false): void {
    if (!this.navOpen()) return;
    this.navOpen.set(false);
    if (restoreFocus) document.querySelector<HTMLElement>('[data-nav-toggle]')?.focus();
  }

  protected skipToContent(event: Event): void {
    // A plain "#main" href would be resolved against <base href="/"> and trigger a route change.
    event.preventDefault();
    document.getElementById('main')?.focus();
  }

  protected toggleSidebar(): void {
    this.collapsed.update((v) => !v);
    try {
      localStorage.setItem(SIDEBAR_KEY, String(this.collapsed()));
    } catch {
      // ignore
    }
  }
}
