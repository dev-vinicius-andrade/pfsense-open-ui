import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { useAuthStore } from './authStore';

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const token = useAuthStore((state) => state.token);
  const [hydrated, setHydrated] = useState(false);

  // Wait for Zustand persist middleware to hydrate from sessionStorage
  // before rendering children. Without this, dashboard queries fire
  // before the token is loaded, causing 401 errors on every request.
  // On fresh login (no prior session), hydration completes immediately
  // with null token, so we also check if sessionStorage actually has data.
  useEffect(() => {
    const hasStoredSession = sessionStorage.getItem('pfsense-auth') !== null;
    if (!hasStoredSession || useAuthStore.persist.hasHydrated()) {
      setHydrated(true);
      return;
    }
    const unsub = useAuthStore.persist.onFinishHydration(() => {
      setHydrated(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (token) {
      document.documentElement.setAttribute('data-authenticated', 'true');
    } else {
      document.documentElement.removeAttribute('data-authenticated');
    }
  }, [token]);

  if (!hydrated) {
    return null;
  }

  return <>{children}</>;
}