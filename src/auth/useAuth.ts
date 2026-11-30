import { useCallback } from 'react';
import { useAuthStore } from './authStore';
import { login as apiLogin, logout as apiLogout } from '@/api/auth';
import { setAuthToken } from './authTokenRef';
import type { UserInfo } from '@/api/types';

export function useAuth() {
  const { token, user, isAuthenticated, setToken, logout: clearAuth } = useAuthStore();

  const login = useCallback(
    async (username: string, password: string) => {
      const response = await apiLogin(username, password);
      // The mock API returns { status, data: { token, expires_in } } wrapped in
      // ApiResponse, and post() unwraps Axios response.data leaving the API wrapper.
      // Handle both shapes: direct AuthTokenResponse and wrapped ApiResponse.
      const token =
        (response as any).data?.token ??
        (response as any).token ??
        null;
      const userInfo: UserInfo = { username, privileges: [] };

      // Write token to window global SYNCHRONOUSLY before anything else.
      setAuthToken(token);

      // Also update the Zustand store (for UI reactivity and persist).
      setToken(token, userInfo);
    },
    [setToken],
  );

  const logout = useCallback(async () => {
    setAuthToken(null);
    await apiLogout();
    clearAuth();
  }, [clearAuth]);

  return { token, user, isAuthenticated, login, logout };
}