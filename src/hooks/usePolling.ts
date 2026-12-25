import { useEffect, useRef } from 'react';

interface UsePollingOptions {
  callback: () => void | Promise<void>;
  intervalMs: number;
  enabled?: boolean;
}

/**
 * Calls `callback` at once, then again `intervalMs` after each call has finished.
 *
 * A fixed `setInterval` kept firing while the firewall was slow to answer, so the calls piled up
 * (several log and counter requests in flight per panel) and delayed every other request on the
 * box. Waiting for the previous call keeps at most one in flight per poller. The first call runs
 * on mount, not one interval later, so the panel does not say "Loading..." for that long.
 * Polling pauses while the tab is hidden and resumes when it is shown again.
 */
export function usePolling({
  callback,
  intervalMs,
  enabled = true,
}: UsePollingOptions) {
  const savedCallback = useRef(callback);

  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!enabled) return;

    let disposed = false;
    let hidden = false;
    let inFlight = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const cancelTimer = () => {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
    };

    const schedule = () => {
      cancelTimer();
      timer = setTimeout(() => void tick(), intervalMs);
    };

    const tick = async () => {
      timer = undefined;
      inFlight = true;
      try {
        await savedCallback.current();
      } catch {
        // The callback reports its own errors; a failed call must not stop the polling.
      } finally {
        inFlight = false;
      }
      if (!disposed && !hidden) schedule();
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        hidden = true;
        cancelTimer();
      } else {
        hidden = false;
        // A call still in flight schedules the next one when it finishes.
        if (!inFlight) schedule();
      }
    };

    void tick();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      disposed = true;
      cancelTimer();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [enabled, intervalMs]);
}
