/**
 * Global token reference stored on window to survive Vite's ESM module
 * boundary issues. In dev mode, Vite can create separate module instances
 * for the same import path, causing object references and let bindings
 * to diverge between useAuth.ts (writer) and client.ts (reader).
 *
 * window is the only truly shared mutable container in a browser context
 * that is unaffected by ESM transform, HMR, or module caching.
 */

declare global {
  interface Window {
    __pfsenseAuthToken: string | null;
  }
}

export function setAuthToken(token: string | null): void {
  window.__pfsenseAuthToken = token;
}

export function getAuthToken(): string | null {
  return window.__pfsenseAuthToken ?? null;
}