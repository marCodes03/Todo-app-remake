import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { API_BASE_URL } from '../config';
import { authGuard, guestGuard } from '../guards/auth.guard';
import { AuthService } from './auth.service';

const user = { id: 'u1', email: 'a@b.co', name: 'Ada', role: 'user' };
const session = (accessToken: string) => ({ success: true, data: { user, accessToken } });

function setup() {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
  });
  return { http: TestBed.inject(HttpTestingController), auth: TestBed.inject(AuthService) };
}

describe('AuthService', () => {
  beforeEach(() => localStorage.clear());

  it('starts signed out', () => {
    const { auth } = setup();
    expect(auth.isAuthenticated()).toBe(false);
    expect(auth.currentUser()).toBeNull();
  });

  it('login keeps the access token in memory and persists only the profile, never a token', async () => {
    const { auth, http } = setup();
    const pending = auth.login('a@b.co', 'password123');
    const req = http.expectOne(`${API_BASE_URL}/auth/login`);
    expect(req.request.withCredentials).toBe(true);
    expect(req.request.body).toEqual({ email: 'a@b.co', password: 'password123' });
    req.flush(session('access-1'));
    await pending;

    expect(auth.isAuthenticated()).toBe(true);
    expect(auth.currentUser()?.name).toBe('Ada');
    expect(auth.accessToken).toBe('access-1');

    const stored = Object.values(localStorage).join(' ');
    expect(stored).toContain('a@b.co');
    expect(stored).not.toContain('access-1');
    http.verify();
  });

  it('deletes a legacy token-bearing session entry on startup', () => {
    localStorage.setItem('aether-auth', JSON.stringify({ user, accessToken: 'x', refreshToken: 'y' }));
    const { auth, http } = setup();
    expect(localStorage.getItem('aether-auth')).toBeNull();
    expect(auth.isAuthenticated()).toBe(false);
    http.verify();
  });

  it('restores the cached profile offline, then fetches an access token via the refresh cookie', async () => {
    localStorage.setItem('aether-user', JSON.stringify(user));
    const { auth, http } = setup();
    expect(auth.currentUser()?.email).toBe('a@b.co');
    expect(auth.accessToken).toBeNull();

    const pending = auth.verifySession();
    const req = http.expectOne(`${API_BASE_URL}/auth/refresh`);
    expect(req.request.withCredentials).toBe(true);
    req.flush(session('access-2'));
    await pending;
    expect(auth.accessToken).toBe('access-2');
    http.verify();
  });

  it('shares one refresh request between concurrent callers', async () => {
    localStorage.setItem('aether-user', JSON.stringify(user));
    const { auth, http } = setup();
    const a = auth.refresh();
    const b = auth.refresh();
    http.expectOne(`${API_BASE_URL}/auth/refresh`).flush(session('access-3'));
    expect(await Promise.all([a, b])).toEqual([true, true]);
    expect(auth.accessToken).toBe('access-3');
    http.verify();
  });

  it('a rejected refresh signs the user out, but being offline or a server error does not', async () => {
    localStorage.setItem('aether-user', JSON.stringify(user));
    const { auth, http } = setup();

    const offline = auth.refresh();
    http.expectOne(`${API_BASE_URL}/auth/refresh`).error(new ProgressEvent('error'), { status: 0 });
    expect(await offline).toBe(false);
    expect(auth.isAuthenticated()).toBe(true);

    const broken = auth.refresh();
    http
      .expectOne(`${API_BASE_URL}/auth/refresh`)
      .flush({ success: false, message: 'boom', status: 500 }, { status: 500, statusText: 'Server Error' });
    expect(await broken).toBe(false);
    expect(auth.isAuthenticated()).toBe(true);

    const rejected = auth.refresh();
    http
      .expectOne(`${API_BASE_URL}/auth/refresh`)
      .flush({ success: false, message: 'nope', status: 401 }, { status: 401, statusText: 'Unauthorized' });
    expect(await rejected).toBe(false);
    expect(auth.isAuthenticated()).toBe(false);
    expect(localStorage.getItem('aether-user')).toBeNull();
    http.verify();
  });

  it('logout clears the session immediately and asks the server to revoke the cookie', async () => {
    localStorage.setItem('aether-user', JSON.stringify(user));
    const { auth, http } = setup();
    const pending = auth.logout();
    expect(auth.isAuthenticated()).toBe(false);
    expect(localStorage.getItem('aether-user')).toBeNull();
    const req = http.expectOne(`${API_BASE_URL}/auth/logout`);
    expect(req.request.withCredentials).toBe(true);
    req.flush({ success: true, data: null });
    await pending;
    http.verify();
  });
});

describe('route guards', () => {
  beforeEach(() => localStorage.clear());

  it('redirects signed-out users to /login', () => {
    setup();
    const router = TestBed.inject(Router);
    const result = TestBed.runInInjectionContext(() => authGuard({} as never, {} as never));
    expect(router.serializeUrl(result as never)).toBe('/login');
    expect(TestBed.runInInjectionContext(() => guestGuard({} as never, {} as never))).toBe(true);
  });

  it('lets signed-in users in and sends them away from /login', () => {
    localStorage.setItem('aether-user', JSON.stringify(user));
    setup();
    const router = TestBed.inject(Router);
    expect(TestBed.runInInjectionContext(() => authGuard({} as never, {} as never))).toBe(true);
    const away = TestBed.runInInjectionContext(() => guestGuard({} as never, {} as never));
    expect(router.serializeUrl(away as never)).toBe('/dashboard');
  });
});
