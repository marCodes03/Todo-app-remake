import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { API_BASE_URL } from '../config';
import { AuthService } from '../services/auth.service';
import { authInterceptor } from './auth.interceptor';

const user = { id: 'u1', email: 'a@b.co', name: 'Ada', role: 'user' };
const unauthorized = { status: 401, statusText: 'Unauthorized' };

async function setup() {
  localStorage.clear();
  localStorage.setItem('aether-user', JSON.stringify(user));
  TestBed.configureTestingModule({
    providers: [provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting(), provideRouter([])],
  });
  const auth = TestBed.inject(AuthService);
  const http = TestBed.inject(HttpTestingController);
  const client = TestBed.inject(HttpClient);
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

  // Sign in so an access token exists in memory.
  const login = auth.login('a@b.co', 'password123');
  http.expectOne(`${API_BASE_URL}/auth/login`).flush({ success: true, data: { user, accessToken: 'old-token' } });
  await login;
  return { auth, http, client, navigate };
}

/** Lets the interceptor's promise-based refresh start before the test inspects pending requests. */
const tick = () => new Promise((resolve) => setTimeout(resolve));

describe('authInterceptor', () => {
  it('attaches the bearer token to API calls only', async () => {
    const { client, http } = await setup();

    client.get(`${API_BASE_URL}/tasks`).subscribe();
    expect(http.expectOne(`${API_BASE_URL}/tasks`).request.headers.get('Authorization')).toBe('Bearer old-token');

    client.get('https://example.com/other').subscribe();
    expect(http.expectOne('https://example.com/other').request.headers.has('Authorization')).toBe(false);

    client.post(`${API_BASE_URL}/auth/login`, {}).subscribe();
    expect(http.expectOne(`${API_BASE_URL}/auth/login`).request.headers.has('Authorization')).toBe(false);
    http.verify();
  });

  it('on a 401 refreshes once and retries the request with the new token', async () => {
    const { client, http } = await setup();
    const result = vi.fn();
    client.get(`${API_BASE_URL}/tasks`).subscribe(result);

    http.expectOne(`${API_BASE_URL}/tasks`).flush({ message: 'expired' }, unauthorized);
    await tick();
    http.expectOne(`${API_BASE_URL}/auth/refresh`).flush({ success: true, data: { user, accessToken: 'new-token' } });
    await tick();

    const retry = http.expectOne(`${API_BASE_URL}/tasks`);
    expect(retry.request.headers.get('Authorization')).toBe('Bearer new-token');
    retry.flush({ ok: true });
    expect(result).toHaveBeenCalledWith({ ok: true });
    http.verify();
  });

  it('shares one refresh between simultaneous 401s', async () => {
    const { client, http } = await setup();
    client.get(`${API_BASE_URL}/a`).subscribe();
    client.get(`${API_BASE_URL}/b`).subscribe();

    http.expectOne(`${API_BASE_URL}/a`).flush({}, unauthorized);
    http.expectOne(`${API_BASE_URL}/b`).flush({}, unauthorized);
    await tick();

    http.expectOne(`${API_BASE_URL}/auth/refresh`).flush({ success: true, data: { user, accessToken: 'new-token' } });
    await tick();
    http.expectOne(`${API_BASE_URL}/a`).flush({});
    http.expectOne(`${API_BASE_URL}/b`).flush({});
    http.verify();
  });

  it('if the refresh is rejected, signs out, goes to /login and surfaces the original error', async () => {
    const { client, http, auth, navigate } = await setup();
    const onError = vi.fn();
    client.get(`${API_BASE_URL}/tasks`).subscribe({ error: onError });

    http.expectOne(`${API_BASE_URL}/tasks`).flush({ message: 'expired' }, unauthorized);
    await tick();
    http.expectOne(`${API_BASE_URL}/auth/refresh`).flush({ message: 'revoked' }, unauthorized);
    await tick();

    expect(auth.isAuthenticated()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/login']);
    expect(onError).toHaveBeenCalled();
    http.verify();
  });

  it('does not retry non-401 errors', async () => {
    const { client, http } = await setup();
    const onError = vi.fn();
    client.get(`${API_BASE_URL}/tasks`).subscribe({ error: onError });
    http.expectOne(`${API_BASE_URL}/tasks`).flush({}, { status: 500, statusText: 'Server Error' });
    await tick();
    http.expectNone(`${API_BASE_URL}/auth/refresh`);
    expect(onError).toHaveBeenCalled();
    http.verify();
  });
});
