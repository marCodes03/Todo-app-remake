import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  afterNextRender,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { IconComponent } from '../components/icon.component';
import { AuthService, apiErrorMessage } from '../services/auth.service';

const maxBytes = (control: AbstractControl): ValidationErrors | null =>
  new TextEncoder().encode(control.value ?? '').length > 72 ? { maxBytes: true } : null;

const passwordsDiffer = (group: AbstractControl): ValidationErrors | null => {
  const { currentPassword, newPassword, confirmPassword } = group.value;
  const errors: ValidationErrors = {};
  if (newPassword && confirmPassword && newPassword !== confirmPassword) errors['mismatch'] = true;
  if (newPassword && currentPassword && newPassword === currentPassword) errors['unchanged'] = true;
  return Object.keys(errors).length ? errors : null;
};

@Component({
  selector: 'app-change-password-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, IconComponent],
  host: { '(keydown)': 'onKeydown($event)' },
  template: `
    <div class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-midnight-nebula/50 backdrop-blur-sm" (click)="close.emit()"></div>

      <div
        #dialog
        role="dialog"
        aria-modal="true"
        aria-labelledby="cp-title"
        class="relative w-full max-w-md rounded-3xl border border-card bg-surface p-6 shadow-soft-lg"
      >
        <div class="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id="cp-title" class="font-display text-xl font-bold tracking-tight">Change password</h2>
            <p class="mt-1 text-sm text-muted">You'll stay signed in here; other sessions are signed out.</p>
          </div>
          <button type="button" class="icon-btn -mr-2 -mt-2" aria-label="Close" (click)="close.emit()">
            <app-icon name="close" />
          </button>
        </div>

        @if (done()) {
          <div class="flex flex-col items-center gap-4 py-4 text-center" role="status">
            <span class="flex h-12 w-12 items-center justify-center rounded-full bg-aether-green text-ancient-forest">
              <app-icon name="check" [size]="24" />
            </span>
            <p class="font-semibold">Password updated</p>
            <button #doneBtn type="button" class="btn-primary" (click)="close.emit()">Done</button>
          </div>
        } @else {
          <form [formGroup]="form" (ngSubmit)="submit()" class="flex flex-col gap-4" novalidate>
            @if (serverError()) {
              <p class="form-alert" role="alert">{{ serverError() }}</p>
            }

            <div>
              <label class="field-label" for="cp-current">Current password</label>
              <input
                #firstField
                id="cp-current"
                type="password"
                class="field-input"
                formControlName="currentPassword"
                autocomplete="current-password"
                [attr.aria-invalid]="showError('currentPassword')"
                [attr.aria-describedby]="showError('currentPassword') ? 'cp-current-error' : null"
              />
              @if (showError('currentPassword')) {
                <p id="cp-current-error" class="field-error">Enter your current password.</p>
              }
            </div>

            <div>
              <label class="field-label" for="cp-new">New password</label>
              <input
                id="cp-new"
                type="password"
                class="field-input"
                formControlName="newPassword"
                autocomplete="new-password"
                [attr.aria-describedby]="newPasswordDescribedBy()"
                [attr.aria-invalid]="showError('newPassword') || (form.touched && form.hasError('unchanged'))"
              />
              <p id="cp-new-hint" class="mt-1.5 text-sm text-muted">At least 8 characters.</p>
              @if (showError('newPassword')) {
                <p id="cp-new-error" class="field-error">
                  {{ form.controls.newPassword.hasError('maxBytes') ? 'That password is too long.' : 'Use at least 8 characters.' }}
                </p>
              }
              @if (form.touched && form.hasError('unchanged')) {
                <p id="cp-unchanged-error" class="field-error">The new password must differ from the current one.</p>
              }
            </div>

            <div>
              <label class="field-label" for="cp-confirm">Confirm new password</label>
              <input
                id="cp-confirm"
                type="password"
                class="field-input"
                formControlName="confirmPassword"
                autocomplete="new-password"
                [attr.aria-invalid]="showError('confirmPassword') || (form.controls.confirmPassword.touched && form.hasError('mismatch'))"
                [attr.aria-describedby]="form.controls.confirmPassword.touched && form.hasError('mismatch') ? 'cp-confirm-error' : null"
              />
              @if (form.controls.confirmPassword.touched && form.hasError('mismatch')) {
                <p id="cp-confirm-error" class="field-error">Passwords don't match.</p>
              }
            </div>

            <div class="mt-1 flex justify-end gap-3">
              <button type="button" class="btn-ghost" (click)="close.emit()">Cancel</button>
              <button type="submit" class="btn-primary" [disabled]="submitting()">
                {{ submitting() ? 'Updating…' : 'Update password' }}
              </button>
            </div>
          </form>
        }
      </div>
    </div>
  `,
})
export class ChangePasswordModalComponent implements OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly document = inject(DOCUMENT);
  private readonly fb = inject(FormBuilder).nonNullable;

  private readonly dialog = viewChild.required<ElementRef<HTMLElement>>('dialog');
  private readonly previouslyFocused = this.document.activeElement as HTMLElement | null;

  readonly close = output();

  protected readonly submitting = signal(false);
  protected readonly serverError = signal('');
  protected readonly done = signal(false);

  protected readonly form = this.fb.group(
    {
      currentPassword: ['', Validators.required],
      newPassword: ['', [Validators.required, Validators.minLength(8), maxBytes]],
      confirmPassword: ['', Validators.required],
    },
    { validators: passwordsDiffer },
  );

  constructor() {
    afterNextRender(() => {
      this.dialog().nativeElement.querySelector<HTMLElement>('input')?.focus();
    });
  }

  ngOnDestroy(): void {
    this.previouslyFocused?.focus?.();
  }

  protected newPasswordDescribedBy(): string {
    const ids = ['cp-new-hint'];
    if (this.showError('newPassword')) ids.push('cp-new-error');
    if (this.form.touched && this.form.hasError('unchanged')) ids.push('cp-unchanged-error');
    return ids.join(' ');
  }

  protected showError(name: 'currentPassword' | 'newPassword' | 'confirmPassword'): boolean {
    const control = this.form.controls[name];
    return control.invalid && control.touched;
  }

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.submitting()) return;

    this.submitting.set(true);
    this.serverError.set('');
    const { currentPassword, newPassword } = this.form.getRawValue();
    try {
      await this.auth.changePassword(currentPassword, newPassword);
      this.done.set(true);
      queueMicrotask(() => this.dialog().nativeElement.querySelector<HTMLElement>('button.btn-primary')?.focus());
    } catch (err) {
      this.serverError.set(apiErrorMessage(err));
    } finally {
      this.submitting.set(false);
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.stopPropagation();
      this.close.emit();
      return;
    }
    if (event.key !== 'Tab') return;

    // Keep Tab/Shift+Tab inside the dialog.
    const focusable = Array.from(
      this.dialog().nativeElement.querySelectorAll<HTMLElement>('button, input, [href], [tabindex]:not([tabindex="-1"])'),
    ).filter((el) => !el.hasAttribute('disabled'));
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!first || !last) return;
    const active = this.document.activeElement;
    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }
}
