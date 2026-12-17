import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { IconComponent } from '../components/icon.component';
import { AuthService } from '../services/auth.service';
import { UiService } from '../services/ui.service';

@Component({
  selector: 'app-profile-popover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  host: {
    class: 'relative',
    '(document:click)': 'onDocumentClick($event)',
    '(keydown.escape)': 'close(true)',
  },
  template: `
    <button
      #trigger
      type="button"
      class="flex items-center gap-2.5 rounded-xl border border-card bg-surface py-1.5 pl-1.5 pr-3 shadow-soft-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-soft-md active:scale-[0.98]"
      aria-haspopup="menu"
      [attr.aria-expanded]="open()"
      aria-controls="profile-menu"
      (click)="toggle()"
    >
      <span
        class="flex h-8 w-8 items-center justify-center rounded-lg bg-celeste font-display text-sm font-bold text-ancient-forest"
        aria-hidden="true"
      >
        {{ initial() }}
      </span>
      <span class="hidden max-w-32 truncate text-sm font-semibold sm:block">{{ user()?.name }}</span>
      <app-icon name="chevronDown" [size]="14" />
    </button>

    @if (open()) {
      <div
        id="profile-menu"
        role="menu"
        aria-label="Account menu"
        class="absolute right-0 top-full z-40 mt-2 w-64 rounded-2xl border border-card bg-surface/95 p-1.5 shadow-soft-lg backdrop-blur-xl"
        (keydown)="onMenuKeydown($event)"
        (focusout)="onFocusOut($event)"
      >
        <div class="px-3 py-2.5">
          <p class="truncate text-sm font-semibold">{{ user()?.name }}</p>
          <p class="truncate text-xs text-muted">{{ user()?.email }}</p>
        </div>
        <div class="my-1 border-t border-card"></div>

        <button
          type="button"
          role="menuitem"
          class="menu-item"
          disabled
          aria-disabled="true"
          title="Account settings arrive in a later phase"
        >
          <app-icon name="sliders" [size]="16" /> Account Settings
          <span class="menu-soon">Soon</span>
        </button>
        <button type="button" role="menuitem" class="menu-item" (click)="openChangePassword()">
          <app-icon name="lock" [size]="16" /> Change Password
        </button>
        <button type="button" role="menuitem" class="menu-item" (click)="openArchived()">
          <app-icon name="archive" [size]="16" /> Archived Tasks
        </button>
        <button type="button" role="menuitem" class="menu-item" (click)="openShortcuts()">
          <app-icon name="keyboard" [size]="16" /> Keyboard Shortcuts
        </button>

        <div class="my-1 border-t border-card"></div>
        <button type="button" role="menuitem" class="menu-item menu-danger" (click)="logout()">
          <app-icon name="logout" [size]="16" /> Log out
        </button>
      </div>
    }
  `,
  styles: `
    .menu-item {
      display: flex;
      width: 100%;
      align-items: center;
      gap: 0.75rem;
      border-radius: 0.75rem;
      min-height: 2.75rem;
      padding: 0.6rem 0.75rem;
      text-align: left;
      font-size: 0.875rem;
      font-weight: 500;
      color: var(--primary);
      transition: background-color 150ms ease;
    }
    .menu-item:hover:not(:disabled) {
      background-color: var(--surface-inset);
    }
    .menu-item:disabled {
      cursor: not-allowed;
      color: var(--text-muted);
    }
    .menu-soon {
      margin-left: auto;
      border-radius: 9999px;
      border: 1px solid var(--border-card);
      padding: 0 0.4rem;
      font-size: 0.75rem;
      font-weight: 600;
    }
    .menu-danger {
      color: #C62828;
    }
    :host-context([data-theme='dark']) .menu-danger {
      color: #FF8A80;
    }
  `,
})
export class ProfilePopoverComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly ui = inject(UiService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');

  readonly changePassword = output();

  protected readonly open = signal(false);
  protected readonly user = this.auth.currentUser;
  protected readonly initial = computed(() => (this.user()?.name.trim()[0] ?? '?').toUpperCase());

  protected toggle(): void {
    this.open.update((v) => !v);
    if (this.open()) {
      // Move focus into the menu so keyboard users land on its first actionable item.
      queueMicrotask(() => {
        this.host.nativeElement.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus();
      });
    }
  }

  protected close(restoreFocus = false): void {
    if (!this.open()) return;
    this.open.set(false);
    if (restoreFocus) this.trigger().nativeElement.focus();
  }

  protected onMenuKeydown(event: KeyboardEvent): void {
    const items = Array.from(
      this.host.nativeElement.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)'),
    );
    if (!items.length) return;
    const index = items.indexOf(this.host.nativeElement.ownerDocument.activeElement as HTMLElement);
    let next: number;
    switch (event.key) {
      case 'ArrowDown':
        next = (index + 1) % items.length;
        break;
      case 'ArrowUp':
        next = (index - 1 + items.length) % items.length;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = items.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    items[next].focus();
  }

  protected onFocusOut(event: FocusEvent): void {
    // Tabbing out of the menu dismisses it; focus is already moving on, so don't pull it back.
    const to = event.relatedTarget as Node | null;
    if (to && !this.host.nativeElement.contains(to)) this.close();
  }

  protected onDocumentClick(event: Event): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.close();
  }

  protected openArchived(): void {
    this.close();
    this.ui.archivedOpen.set(true);
  }

  protected openShortcuts(): void {
    this.close();
    this.ui.shortcutsOpen.set(true);
  }

  protected openChangePassword(): void {
    this.close();
    this.changePassword.emit();
  }

  protected async logout(): Promise<void> {
    this.close();
    await this.auth.logout();
    await this.router.navigate(['/login']);
  }
}
