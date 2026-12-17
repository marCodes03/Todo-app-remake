import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '../config';
import { ApiEnvelope, AuthResponse, User } from '../models/auth.models';

/** Only the profile is cached (so the app opens offline). No token is ever written to storage. */
const USER_KEY = 'aether-user';
/** Older builds stored both tokens here; it is deleted on startup so a stale refresh token never lingers. */
const LEGACY_SESSION_KEY = 'aether-auth';

/** Extracts the backend's `{ success: false, message }` text, with a friendly fallback for network failures. */
export function apiErrorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'Cannot reach the server. Check your connection and try again.';
    if (err.status === 429) return 'Too many attempts. Please wait a few minutes and try again.';
    const message = (err.error as { message?: string } | null)?.message;
    if (message) return message;
  }
  return 'Something went wrong. Please try again.';
}

// The refresh token lives in an httpOnly cookie that scripts cannot read; the browser only sends it when asked.
const withCookies = { withCredentials: true } as const;

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  private readonly user = signal<User | null>(this.loadUser());
  /** Short-lived access token, kept in memory only. Empty after a reload until `refresh()` runs. */
  private token: string | null = null;
  private refreshInFlight: Promise<boolean> | null = null;

  readonly currentUser = this.user.asReadonly();
  readonly isAuthenticated = computed(() => this.user() !== null);

  get accessToken(): string | null {
    return this.token;
  }

  async signup(name: string, email: string, password: string): Promise<void> {
    const res = await firstValueFrom(
      this.http.post<ApiEnvelope<AuthResponse>>(`${API_BASE_URL}/auth/signup`, { name, email, password }, withCookies),
    );
    this.setSession(res.data);
  }

  async login(email: string, password: string): Promise<void> {
    const res = await firstValueFrom(
      this.http.post<ApiEnvelope<AuthResponse>>(`${API_BASE_URL}/auth/login`, { email, password }, withCookies),
    );
    this.setSession(res.data);
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const res = await firstValueFrom(
      this.http.post<ApiEnvelope<AuthResponse>>(
        `${API_BASE_URL}/auth/change-password`,
        { currentPassword, newPassword },
        withCookies,
      ),
    );
    // The server revokes every old session on password change and sets a fresh cookie for this one.
    this.setSession(res.data);
  }

  /** Signs out locally right away, then makes a best-effort call to revoke the refresh token. */
  async logout(): Promise<void> {
    this.clear();
    try {
      await firstValueFrom(this.http.post(`${API_BASE_URL}/auth/logout`, {}, withCookies));
    } catch {
      // Offline or server down: the local session is already gone; the cookie expires on its own.
    }
  }

  /**
   * Exchanges the refresh cookie for a new access token. Concurrent callers share one request so a
   * burst of 401s doesn't rotate the cookie several times. Resolves false if the session is not valid.
   */
  refresh(): Promise<boolean> {
    this.refreshInFlight ??= this.doRefresh().finally(() => (this.refreshInFlight = null));
    return this.refreshInFlight;
  }

  /** Called at startup: gets an access token for a cached profile. Being offline keeps the user signed in. */
  async verifySession(): Promise<void> {
    if (this.user()) await this.refresh();
  }

  clear(): void {
    this.user.set(null);
    this.token = null;
    try {
      localStorage.removeItem(USER_KEY);
    } catch {
      // ignore
    }
  }

  private async doRefresh(): Promise<boolean> {
    try {
      const res = await firstValueFrom(
        this.http.post<ApiEnvelope<AuthResponse>>(`${API_BASE_URL}/auth/refresh`, {}, withCookies),
      );
      this.setSession(res.data);
      return true;
    } catch (err) {
      // Only an explicit rejection ends the session; being offline or a server error must not log the user out.
      if (err instanceof HttpErrorResponse && err.status === 401) this.clear();
      return false;
    }
  }

  private setSession(res: AuthResponse): void {
    this.token = res.accessToken;
    this.user.set(res.user);
    try {
      localStorage.setItem(USER_KEY, JSON.stringify(res.user));
    } catch {
      // Storage unavailable: the profile lives in memory for this tab only.
    }
  }

  private loadUser(): User | null {
    try {
      localStorage.removeItem(LEGACY_SESSION_KEY);
      const raw = localStorage.getItem(USER_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<User>;
      if (parsed.id && parsed.email && parsed.name) return parsed as User;
    } catch {
      // corrupt or unavailable storage: treat as signed out
    }
    return null;
  }
}
