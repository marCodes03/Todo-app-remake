export interface User {
  id: string;
  email: string;
  name: string;
  role: string;
}

/** Backend envelope data for endpoints that start a session. The refresh token is an httpOnly cookie, never in the body. */
export interface AuthResponse {
  user: User;
  accessToken: string;
}

export interface ApiEnvelope<T> {
  success: true;
  data: T;
}
