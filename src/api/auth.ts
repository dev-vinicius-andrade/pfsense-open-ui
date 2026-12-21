import { post } from './client';
import type { AuthTokenResponse } from './types';

export async function login(username: string, password: string): Promise<AuthTokenResponse> {
  // pfSense REST API v2 reads the credentials from an HTTP Basic header on
  // POST /auth/jwt; a JSON body is rejected with 401 on a real appliance.
  return post<AuthTokenResponse>('/auth/jwt', undefined, { auth: { username, password } });
}

export async function logout(): Promise<void> {
  try {
    await post('/auth/logout');
  } catch {
    // Logout endpoint may not exist or may fail silently; client-side cleanup is authoritative.
  }
}