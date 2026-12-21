import { describe, it, expect, vi } from 'vitest';

// Force demo mode so api/client routes through mockFetch (same path as the demo site).
vi.stubEnv('VITE_DEMO_MODE', 'true');

describe('NAT API module vs demo mock shape', () => {
  it('returns arrays (pfSense REST API v2 puts a bare array in `data` for list endpoints)', async () => {
    const nat = await import('@/api/modules/nat');

    const portForwards = await nat.fetchPortForwards();
    expect(Array.isArray(portForwards)).toBe(true);
    expect(portForwards.length).toBeGreaterThan(0);

    // Shape only: the demo mock ships sample rows so the NAT panels are not blank.
    expect(Array.isArray(await nat.fetchOutboundNatMappings())).toBe(true);
    expect(Array.isArray(await nat.fetchOneToOneNatMappings())).toBe(true);

    const vips = await nat.fetchVirtualIps();
    expect(Array.isArray(vips)).toBe(true);
    expect(vips.length).toBeGreaterThan(0);
  });
});

describe('status/interfaces API modules vs demo mock shape', () => {
  it('return arrays', async () => {
    const status = await import('@/api/modules/status');
    const ifaces = await import('@/api/modules/interfaces');
    for (const result of [
      await status.fetchGateways(),
      await status.fetchInterfaces(),
      await status.fetchServices(),
      await ifaces.fetchInterfaces(),
      await ifaces.fetchLaggs(),
      await ifaces.fetchGres(),
      await ifaces.fetchInterfaceGroups(),
      await ifaces.fetchVlans(),
      await ifaces.fetchBridges(),
    ]) {
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBeGreaterThan(0);
    }
  });
});
