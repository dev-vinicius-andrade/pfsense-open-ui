import { CanceledError } from 'axios';
import type { AxiosAdapter } from 'axios';

/** pfSense counts every refused request as an attack and blocks the address after about three of them. */
const TRUST_MS = 30_000;

interface Session {
  currentToken: () => string | null;
  /** Must drop the token at once, so that the requests being held see it is gone. */
  onRefused: () => void;
}

/**
 * Wraps the adapter so that a session the appliance has not just accepted is tried with a single request, the others
 * waiting for its answer. A dead session then costs one refused request instead of one per panel, and nothing is sent
 * once signed out. Expiry is not read from the token: the browser's clock may not agree with the appliance's.
 */
export function gateAdapter(send: AxiosAdapter, { currentToken, onRefused }: Session): AxiosAdapter {
  let accepted = { token: '', at: 0 };
  let probe: Promise<void> | null = null;

  return async (config) => {
    // Signing in carries the password, not the session.
    if (config.url === '/auth/jwt') return send(config);

    const token = String(config.headers.Authorization ?? '').replace(/^Bearer /, '');
    const waited = probe;
    if (waited) await waited;
    if (!token || token !== currentToken()) throw new CanceledError('Signed out', undefined, config);

    let release: (() => void) | undefined;
    const trusted = accepted.token === token && Date.now() - accepted.at < TRUST_MS;
    // A request that already waited goes out: had the session been refused, the token would be gone.
    if (!waited && !probe && !trusted) probe = new Promise((resolve) => (release = resolve));

    try {
      const response = await send(config);
      accepted = { token, at: Date.now() };
      return response;
    } catch (error) {
      const status = (error as { response?: { status?: number } }).response?.status;
      if (status === 401) onRefused();
      else if (status) accepted = { token, at: Date.now() };
      throw error;
    } finally {
      if (release) {
        probe = null;
        release();
      }
    }
  };
}
