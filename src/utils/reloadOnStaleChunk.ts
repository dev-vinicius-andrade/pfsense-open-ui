const LAST_RELOAD_KEY = 'pfsense-ui-stale-reload';
const MIN_GAP_MS = 60_000;

/**
 * An upgrade removes the previous build's files, so a tab opened before it fails on the next page it loads lazily.
 * Reload such a tab to pick up the new build. Not more than once a minute, so a file that is really missing ends on the
 * error page instead of reloading forever, and only while the server answers, so a lost connection keeps the app open.
 */
export async function reloadForNewBuild(reload: () => void = () => window.location.reload()): Promise<void> {
  try {
    if (Date.now() - Number(sessionStorage.getItem(LAST_RELOAD_KEY) ?? 0) < MIN_GAP_MS) return;
    const response = await fetch(import.meta.env.BASE_URL, { method: 'HEAD', cache: 'no-store' });
    if (!response.ok) return;
    sessionStorage.setItem(LAST_RELOAD_KEY, String(Date.now()));
    reload();
  } catch {
    // No server, or no storage to remember the reload in: leave the error page up.
  }
}

/** Vite fires this when a lazily loaded file cannot be fetched. */
export function reloadOnStaleChunk(): void {
  window.addEventListener('vite:preloadError', () => void reloadForNewBuild());
}
