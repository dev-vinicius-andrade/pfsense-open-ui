import axios from 'axios';
import type { AxiosInstance, AxiosRequestConfig, InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '@/auth/authStore';
import { getAuthToken, setAuthToken } from '@/auth/authTokenRef';
import { gateAdapter } from './sessionGate';
import type { ApiError } from './types';
import { IS_DEMO, mockFetch } from '@/mocks/mockClient';

const apiClient: AxiosInstance = axios.create({
  baseURL: import.meta.env.VITE_PFSENSE_API_URL || '/api/v2',
  headers: {
    'Content-Type': 'application/json',
    // pfSense REST API v2 answers 406 to axios's default
    // "application/json, text/plain, */*"; it only accepts a plain JSON media type.
    Accept: 'application/json',
  },
});

function currentToken(): string | null {
  // Read token from module-level variable first (set synchronously on login),
  // then fall back to Zustand store and sessionStorage for page-reload hydration.
  // This eliminates the race condition where dashboard queries fire before
  // Zustand's persist middleware has flushed the token after setToken().
  const token = getAuthToken() || useAuthStore.getState().token;
  if (token) return token;
  try {
    const stored = sessionStorage.getItem('pfsense-auth');
    return stored ? (JSON.parse(stored)?.state?.token ?? null) : null;
  } catch {
    return null; // sessionStorage unavailable or corrupt
  }
}

/** Drops the token everywhere, the copy on `window` too, which would otherwise keep being sent. */
function dropSession(): void {
  setAuthToken(null);
  useAuthStore.getState().logout();
}

apiClient.defaults.adapter = gateAdapter(axios.getAdapter(apiClient.defaults.adapter), {
  currentToken,
  onRefused: dropSession,
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = currentToken();
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const data = error.response?.data as ApiError | undefined;

    if (status === 401) {
      dropSession();
      // Use React Router navigation instead of full page reload to preserve
      // in-memory state during redirect. window.location.href wipes sessionStorage
      // hydration and causes dashboard queries to re-fire with null token.
      // We import dynamically to avoid circular dependency with router.
      import('@/router/router').then(({ router }) => {
        router.navigate('/login', { replace: true });
      }).catch(() => {
        // Fallback if dynamic import fails
        window.location.href =
          import.meta.env.VITE_ROUTER === 'hash' ? '#/login' : `${import.meta.env.BASE_URL}login`;
      });
    } else if (status === 403) {
      console.error('Permission denied:', data?.message);
    } else if (!error.response && !axios.isCancel(error)) {
      console.error('Network error: unable to reach pfSense appliance');
    }

    return Promise.reject(error);
  },
);

/**
 * In demo mode, all API helpers bypass Axios entirely and return mock data.
 * mockClient returns ApiResponse<T> shape ({ status, data }) matching what
 * Axios's response.data returns, so API modules can unwrap .data identically
 * in both demo and live modes.
 */

export async function get<T>(url: string, _config?: AxiosRequestConfig): Promise<T> {
  if (IS_DEMO) return mockFetch('GET', url, _config?.params) as T;
  const response = await apiClient.get<T>(url, _config);
  return response.data;
}

export async function post<T>(url: string, data?: unknown, _config?: AxiosRequestConfig): Promise<T> {
  if (IS_DEMO) return mockFetch('POST', url, data) as T;
  const response = await apiClient.post<T>(url, data, _config);
  return response.data;
}

export async function put<T>(url: string, data?: unknown, _config?: AxiosRequestConfig): Promise<T> {
  if (IS_DEMO) return mockFetch('PUT', url, data) as T;
  const response = await apiClient.put<T>(url, data, _config);
  return response.data;
}

export async function patch<T>(url: string, data?: unknown, _config?: AxiosRequestConfig): Promise<T> {
  if (IS_DEMO) return mockFetch('PATCH', url, data) as T;
  const response = await apiClient.patch<T>(url, data, _config);
  return response.data;
}

export async function del<T>(url: string, _config?: AxiosRequestConfig): Promise<T> {
  if (IS_DEMO) return mockFetch('DELETE', url, _config?.data ?? _config?.params) as T;
  const response = await apiClient.delete<T>(url, _config);
  return response.data;
}

export default apiClient;