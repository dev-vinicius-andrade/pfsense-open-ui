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
      // apiLogin returns ApiResponse<AuthTokenResponse>, so the actual token
      // is at response.data.token, not response.token directly.
      const token = response.data?.token ?? (response as any).token;
      const userInfo: UserInfo = { username, privileges: [] };

      // Write token to window global SYNCHRONOUSLY before anything else.
      // This is what the Axios interceptor reads via getAuthToken(), guaranteeing
      // the token is available for all subsequent requests in the same microtask.
      // window is immune to Vite ESM module boundary issues.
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