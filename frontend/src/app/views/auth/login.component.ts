import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IconComponent } from '../../components/icon.component';
import { AuthService, apiErrorMessage } from '../../services/auth.service';
import { ThemeService } from '../../services/theme.service';

@Component({
  selector: 'app-login',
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

      <h1 class="font-display text-2xl font-bold tracking-tight">Welcome back</h1>
      <p class="mb-6 mt-1 text-sm text-muted">Sign in to pick up where you left off.</p>

      <form [formGroup]="form" (ngSubmit)="submit()" class="flex flex-col gap-4" novalidate>
        @if (error()) {
          <p class="form-alert" role="alert">{{ error() }}</p>
        }

        <div>
          <label class="field-label" for="login-email">Email</label>
          <input
            id="login-email"
            type="email"
            class="field-input"
            formControlName="email"
            autocomplete="email"
            [attr.aria-invalid]="invalid('email')"
            [attr.aria-describedby]="invalid('email') ? 'login-email-error' : null"
          />
          @if (invalid('email')) {
            <p id="login-email-error" class="field-error">Enter a valid email address.</p>
          }
        </div>

        <div>
          <label class="field-label" for="login-password">Password</label>
          <div class="relative">
            <input
              id="login-password"
              [type]="showPassword() ? 'text' : 'password'"
              class="field-input pr-12"
              formControlName="password"
              autocomplete="current-password"
              [attr.aria-invalid]="invalid('password')"
              [attr.aria-describedby]="invalid('password') ? 'login-password-error' : null"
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
          @if (invalid('password')) {
            <p id="login-password-error" class="field-error">Enter your password.</p>
          }
        </div>

        <button type="submit" class="btn-primary mt-2 w-full" [disabled]="submitting()">
          {{ submitting() ? 'Signing in…' : 'Sign in' }}
        </button>
      </form>

      <p class="mt-6 text-center text-sm text-muted">
        New to Aether?
        <a routerLink="/signup" class="font-semibold text-link underline underline-offset-2">Create an account</a>
      </p>
    </main>
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly theme = inject(ThemeService);

  protected readonly submitting = signal(false);
  protected readonly error = signal('');
  protected readonly showPassword = signal(false);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  protected invalid(name: 'email' | 'password'): boolean {
    const c = this.form.controls[name];
    return c.invalid && c.touched;
  }

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.submitting()) return;

    this.submitting.set(true);
    this.error.set('');
    const { email, password } = this.form.getRawValue();
    try {
      await this.auth.login(email.trim(), password);
      await this.router.navigate(['/dashboard']);
    } catch (err) {
      this.error.set(apiErrorMessage(err));
    } finally {
      this.submitting.set(false);
    }
  }
}
