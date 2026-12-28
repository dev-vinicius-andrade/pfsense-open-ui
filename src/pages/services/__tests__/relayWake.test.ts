import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isMacAddress } from '@/api/modules/relayWake';

/** The API modules against the demo store, which validates like the real REST API. */
async function load() {
  vi.stubEnv('VITE_DEMO_MODE', 'true');
  vi.resetModules();
  return { relay: await import('@/api/modules/relayWake'), mock: await import('@/mocks/mockClient') };
}

beforeEach(() => vi.unstubAllEnvs());

describe('DHCP relay', () => {
  it('saves its settings, and refuses to run beside a DHCP server', async () => {
    const { relay, mock } = await load();
    await relay.updateDhcpRelay({ server: ['10.0.0.5'], interface: ['lan'] });
    expect(await relay.fetchDhcpRelay()).toMatchObject({ enable: false, server: ['10.0.0.5'], interface: ['lan'], carpstatusvip: 'none' });
    await expect(relay.updateDhcpRelay({ enable: true })).rejects.toMatchObject({ response: { status: 409 } });

    for (const server of mock.demoStore.handle('GET', '/services/dhcp_servers')!.body.data as { id: string; enable: boolean }[]) {
      if (server.enable) mock.demoStore.handle('PATCH', '/services/dhcp_server', { id: server.id, enable: false });
    }
    await relay.updateDhcpRelay({ enable: true });
    expect((await relay.fetchDhcpRelay()).enable).toBe(true);
  });
});

describe('Wake-on-LAN', () => {
  it('takes a MAC address on an interface', async () => {
    expect(isMacAddress('aa:bb:cc:dd:ee:ff')).toBe(true);
    expect(isMacAddress('aa:bb:cc')).toBe(false);
    const { relay } = await load();
    await relay.sendWakeOnLan('lan', 'aa:bb:cc:dd:ee:ff');
    await expect(relay.sendWakeOnLan('lan', 'nonsense')).rejects.toMatchObject({ response: { status: 400 } });
  });
});
