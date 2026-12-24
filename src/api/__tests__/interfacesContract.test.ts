import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InterfaceConfig, UpdateInterfacePayload } from '../modules/interfaces';

/** Runs the API module against the demo store, which validates like the real REST API (see `src/mocks/restStore.ts`). */
async function load() {
  vi.stubEnv('VITE_DEMO_MODE', 'true');
  vi.resetModules();
  const interfaces = await import('../modules/interfaces');
  const nat = await import('../modules/nat');
  const { post } = await import('../client');
  const { demoStore } = await import('@/mocks/mockClient');
  const rows = () => demoStore.handle('GET', '/interfaces')!.body.data as Record<string, unknown>[];
  const row = (id: string) => rows().find((r) => r.id === id)!;
  const find = async (id: string) => (await interfaces.fetchInterfaces()).find((i) => i.id === id)!;
  const edit = async (id: string, change: Partial<UpdateInterfacePayload>) => {
    const iface: InterfaceConfig = await find(id);
    await interfaces.updateInterface(iface, { ...iface, ...change });
  };
  return { interfaces, nat, post, rows, row, find, edit };
}

beforeEach(() => vi.unstubAllEnvs());

describe('interface edits', () => {
  it('changing the description changes nothing else, and static IPv6 stays', async () => {
    const { row, find, edit } = await load();
    expect(await find('lan')).toMatchObject({ ipv6_type: 'static', ipv6_address: 'fd00:1::1', ipv6_subnet: 64 });
    for (const id of ['lan', 'wan', 'opt1']) {
      const before = row(id);
      await edit(id, { descr: `${id} renamed` });
      expect(row(id)).toEqual({ ...before, descr: `${id} renamed` });
    }
  });

  it('never writes the hardware MAC as a spoofed one', async () => {
    const { row, find, edit } = await load();
    expect((await find('wan')).macaddr).toBeTruthy();
    expect((await find('wan')).spoofmac).toBeUndefined();
    await edit('wan', { spoofmac: '02:00:00:00:00:01' });
    expect(row('wan').spoofmac).toBe('02:00:00:00:00:01');
    await edit('wan', { spoofmac: '' });
    expect(row('wan').spoofmac).toBe('');
  });

  it('switches between every address type the form offers', async () => {
    const { row, edit } = await load();
    await edit('opt1', { ipv4_type: 'none' });
    expect(row('opt1').typev4).toBe('none');
    await edit('opt1', { ipv4_type: 'dhcp' });
    expect(row('opt1')).toMatchObject({ typev4: 'dhcp', ipaddr: 'dhcp' });
    await edit('opt1', { ipv4_type: 'static', ipv4_address: '10.20.0.1', ipv4_subnet: 24 });
    expect(row('opt1')).toMatchObject({ typev4: 'static', ipaddr: '10.20.0.1', subnet: 24 });
    for (const type of ['slaac', 'dhcp6', '6to4'] as const) {
      await edit('opt1', { ipv6_type: type });
      expect(row('opt1')).toMatchObject({ typev6: type, ipaddrv6: type });
    }
    await edit('opt1', { ipv6_type: 'track6', track6_interface: 'wan', track6_prefix_id_hex: 'a' });
    expect(row('opt1')).toMatchObject({ typev6: 'track6', track6_interface: 'wan', track6_prefix_id_hex: 'a' });
    await edit('opt1', { ipv6_type: 'static', ipv6_address: 'fd00:9::1', ipv6_subnet: 64 });
    expect(row('opt1')).toMatchObject({ typev6: 'staticv6', ipaddrv6: 'fd00:9::1', subnetv6: 64 });
  });

  it('clears MTU, MSS and the media type', async () => {
    const { row, edit } = await load();
    await edit('lan', { mtu: 1400, mss: 1360, speed_duplex: '1000baseT' });
    expect(row('lan')).toMatchObject({ mtu: 1400, mss: 1360, media: '1000baseT' });
    await edit('lan', { mtu: undefined, mss: undefined, speed_duplex: '' });
    expect(row('lan')).toMatchObject({ mtu: null, mss: null, media: '' });
  });

  it('keeps 6rd and refuses to touch PPP links', async () => {
    const { interfaces } = await load();
    const sixrd = interfaces.normalizeInterfaceConfig({
      id: 'wan', if: 'em0', descr: 'WAN', typev4: 'dhcp', ipaddr: 'dhcp', typev6: '6rd', ipaddrv6: '6rd', prefix_6rd: '2001:db8::/32',
    });
    expect(sixrd.ipv6_type).toBe('6rd');
    for (const raw of [{ if: 'pppoe0', ipaddr: 'pppoe' }, { if: 'pppoe0', ipaddr: null }, { if: 'em0', ipaddr: 'pppoe' }]) {
      const wan = interfaces.normalizeInterfaceConfig({ id: 'wan', descr: 'WAN', typev4: 'none', typev6: 'none', ...raw });
      expect(wan.ipv4_type).toBe('pppoe');
      await expect(interfaces.updateInterface(wan, { ...wan, descr: 'x' })).rejects.toThrow(/PPP/);
    }
  });

  it('knows when changes wait to be applied', async () => {
    const { interfaces, post } = await load();
    expect(await interfaces.fetchInterfacesPending()).toBe(false);
    await interfaces.deleteInterface('opt2');
    expect(await interfaces.fetchInterfacesPending()).toBe(true);
    await post('/interface/apply');
    expect(await interfaces.fetchInterfacesPending()).toBe(false);
  });
});

describe('virtual IPs', () => {
  it('are pending after every change until they are applied', async () => {
    const { nat, post } = await load();
    const expectPendingThenApply = async () => {
      expect(await nat.fetchVirtualIpsPending()).toBe(true);
      await post('/firewall/virtual_ip/apply');
      expect(await nat.fetchVirtualIpsPending()).toBe(false);
    };
    const vip = { mode: 'ipalias' as const, interface: 'lan', subnet: '192.168.1.60', subnet_bits: 32, descr: 'new' };
    await nat.createVirtualIp(vip);
    await expectPendingThenApply();
    const id = (await nat.fetchVirtualIps()).find((v) => v.descr === 'new')!.id;
    await nat.updateVirtualIp(id, { ...vip, descr: 'edited' });
    await expectPendingThenApply();
    await nat.deleteVirtualIp(id);
    await expectPendingThenApply();
  });
});
