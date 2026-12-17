import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { API_BASE_URL } from '../config';
import { AuthService } from '../services/auth.service';

/** Endpoints that must never carry a bearer token or trigger a refresh-and-retry. */
const PUBLIC_PATHS = ['/auth/login', '/auth/signup', '/auth/refresh', '/auth/logout'];

const isPublic = (url: string) => PUBLIC_PATHS.some((p) => url.startsWith(`${API_BASE_URL}${p}`));

const withToken = (req: HttpRequest<unknown>, token: string | null) =>
  token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API_BASE_URL) || isPublic(req.url)) return next(req);

  const auth = inject(AuthService);
  const router = inject(Router);

  return next(withToken(req, auth.accessToken)).pipe(
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse) || err.status !== 401) return throwError(() => err);

      // Access token expired: refresh once and retry; otherwise the session is over.
      return from(auth.refresh()).pipe(
        switchMap((ok) => {
          if (ok) return next(withToken(req, auth.accessToken));
          auth.clear();
          void router.navigate(['/login']);
          return throwError(() => err);
        }),
      );
    }),
  );
};
