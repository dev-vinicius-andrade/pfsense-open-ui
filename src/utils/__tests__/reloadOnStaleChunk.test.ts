import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reloadForNewBuild } from '../reloadOnStaleChunk';

describe('reloadForNewBuild', () => {
  const reload = vi.fn();

  beforeEach(() => {
    sessionStorage.clear();
    reload.mockClear();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reloads once, then leaves the error page up', async () => {
    await reloadForNewBuild(reload);
    await reloadForNewBuild(reload);

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('does not reload while the server is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await reloadForNewBuild(reload);

    expect(reload).not.toHaveBeenCalled();
  });
});
