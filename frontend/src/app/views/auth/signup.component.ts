import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IconComponent } from '../../components/icon.component';
import { AuthService, apiErrorMessage } from '../../services/auth.service';
import { ThemeService } from '../../services/theme.service';

// The server hashes with bcrypt, which only reads the first 72 bytes.
const maxBytes = (control: AbstractControl): ValidationErrors | null =>
  new TextEncoder().encode(control.value ?? '').length > 72 ? { maxBytes: true } : null;

@Component({
  selector: 'app-signup',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, IconComponent],
  host: { class: 'flex min-h-screen items-center justify-center bg-canvas p-4' },
  template: `
    <main class="bento-card w-full max-w-md p-8">
      <div class="mb-6 flex items-center justify-between">
        <div class="flex items-center gap-3">
          <img src="logo.png" alt="" width="44" height="44" class="h-11 w-11 object-contain" />
          <span class="font-display text-2xl font-bold tracking-tight">Aether</span>
        </div>
        <button
          type="button"
          class="icon-btn"
          [attr.aria-label]="theme.theme() === 'light' ? 'Switch to dark theme' : 'Switch to light theme'"
          (click)="theme.toggle()"
        >
          <app-icon [name]="theme.theme() === 'light' ? 'moon' : 'sun'" />
        </button>
      </div>

      <h1 class="font-display text-2xl font-bold tracking-tight">Create your account</h1>
      <p class="mb-6 mt-1 text-sm text-muted">A calm workspace for tasks, focus, notes and plans.</p>

      <form [formGroup]="form" (ngSubmit)="submit()" class="flex flex-col gap-4" novalidate>
        @if (error()) {
          <p class="form-alert" role="alert">{{ error() }}</p>
        }

        <div>
          <label class="field-label" for="signup-name">Name</label>
          <input
            id="signup-name"
            type="text"
            class="field-input"
            formControlName="name"
            autocomplete="name"
            [attr.aria-invalid]="invalid('name')"
            [attr.aria-describedby]="invalid('name') ? 'signup-name-error' : null"
          />
          @if (invalid('name')) {
            <p id="signup-name-error" class="field-error">Enter your name (up to 100 characters).</p>
          }
        </div>

        <div>
          <label class="field-label" for="signup-email">Email</label>
          <input
            id="signup-email"
            type="email"
            class="field-input"
            formControlName="email"
            autocomplete="email"
            [attr.aria-invalid]="invalid('email')"
            [attr.aria-describedby]="invalid('email') ? 'signup-email-error' : null"
          />
          @if (invalid('email')) {
            <p id="signup-email-error" class="field-error">Enter a valid email address.</p>
          }
        </div>

        <div>
          <label class="field-label" for="signup-password">Password</label>
          <div class="relative">
            <input
              id="signup-password"
              [type]="showPassword() ? 'text' : 'password'"
              class="field-input pr-12"
              formControlName="password"
              autocomplete="new-password"
              [attr.aria-describedby]="invalid('password') ? 'signup-password-hint signup-password-error' : 'signup-password-hint'"
              [attr.aria-invalid]="invalid('password')"
            />
            <button
              type="button"
              class="icon-btn absolute right-0.5 top-1/2 -translate-y-1/2"
              [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'"
              [attr.aria-pressed]="showPassword()"
              (click)="showPassword.set(!showPassword())"
            >
              <app-icon [name]="showPassword() ? 'eyeOff' : 'eye'" />
            </button>
          </div>
          <p id="signup-password-hint" class="mt-1.5 text-sm text-muted">At least 8 characters.</p>
          @if (invalid('password')) {
            <p id="signup-password-error" class="field-error">
              {{ form.controls.password.hasError('maxBytes') ? 'That password is too long.' : 'Use at least 8 characters.' }}
            </p>
          }
        </div>

        <button type="submit" class="btn-primary mt-2 w-full" [disabled]="submitting()">
          {{ submitting() ? 'Creating account…' : 'Create account' }}
        </button>
      </form>

      <p class="mt-6 text-center text-sm text-muted">
        Already have an account?
        <a routerLink="/login" class="font-semibold text-link underline underline-offset-2">Sign in</a>
      </p>
    </main>
  `,
})
export class SignupComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly theme = inject(ThemeService);

  protected readonly submitting = signal(false);
  protected readonly error = signal('');
  protected readonly showPassword = signal(false);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8), maxBytes]],
  });

  protected invalid(name: 'name' | 'email' | 'password'): boolean {
    const c = this.form.controls[name];
    return c.invalid && c.touched;
  }

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.submitting()) return;

    this.submitting.set(true);
    this.error.set('');
    const { name, email, password } = this.form.getRawValue();
    try {
      await this.auth.signup(name.trim(), email.trim(), password);
      await this.router.navigate(['/dashboard']);
    } catch (err) {
      this.error.set(apiErrorMessage(err));
    } finally {
      this.submitting.set(false);
    }
  }
}
