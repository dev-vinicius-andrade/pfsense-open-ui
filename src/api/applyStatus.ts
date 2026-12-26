import { get } from './client';
import type { ApiResponse } from './types';

/**
 * pfSense applies some changes in the background: the POST answers before the work is done, and the GET of the same
 * endpoint says `applied: false` until then. Waits for it, and gives up quietly after `attempts`, so the pending
 * banner keeps telling the truth. A failed read is retried, because applying can drop the connection for a moment.
 */
export async function waitUntilApplied(endpoint: string, { attempts = 60, intervalMs = 1000 } = {}): Promise<void> {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await get<ApiResponse<{ applied?: boolean }> | undefined>(endpoint);
      if (response?.data?.applied !== false) return;
    } catch {
      // Read again below.
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}
