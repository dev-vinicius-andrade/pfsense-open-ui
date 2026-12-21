import { describe, it, expect, vi } from 'vitest';

// Force demo mode so api/client routes through mockFetch (same path as the demo site).
vi.stubEnv('VITE_DEMO_MODE', 'true');

describe('NAT API module vs demo mock shape', () => {
  it('returns arrays (pfSense REST API v2 puts a bare array in `data` for list endpoints)', async () => {
    const nat = await import('@/api/modules/nat');

    const portForwards = await nat.fetchPortForwards();
    expect(Array.isArray(portForwards)).toBe(true);
    expect(portForwards.length).toBeGreaterThan(0);

    expect(await nat.fetchOutboundNatMappings()).toEqual([]);
    expect(await nat.fetchOneToOneNatMappings()).toEqual([]);

    const vips = await nat.fetchVirtualIps();
    expect(Array.isArray(vips)).toBe(true);
    expect(vips.length).toBeGreaterThan(0);
  });
});
