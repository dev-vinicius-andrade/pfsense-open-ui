import { beforeEach, describe, expect, it, vi } from 'vitest';

const http = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('../client', () => ({ get: http.get }));

import { waitUntilApplied } from '../applyStatus';

const answer = (applied: boolean) => ({ data: { applied } });

describe('waitUntilApplied', () => {
  beforeEach(() => http.get.mockReset());

  it('reads until the firewall says the changes are active, through a dropped connection', async () => {
    http.get
      .mockResolvedValueOnce(answer(false))
      .mockRejectedValueOnce(new Error('Network Error'))
      .mockResolvedValue(answer(true));
    await waitUntilApplied('/interface/apply', { intervalMs: 0 });
    expect(http.get).toHaveBeenCalledTimes(3);
    expect(http.get).toHaveBeenLastCalledWith('/interface/apply');
  });

  it('gives up without an error when the changes stay pending', async () => {
    http.get.mockResolvedValue(answer(false));
    await expect(waitUntilApplied('/interface/apply', { attempts: 3, intervalMs: 0 })).resolves.toBeUndefined();
    expect(http.get).toHaveBeenCalledTimes(3);
  });
});
