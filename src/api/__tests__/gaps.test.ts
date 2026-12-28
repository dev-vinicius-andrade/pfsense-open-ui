import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRestStore } from '@/mocks/restStore';
import { REST_SEED } from '@/mocks/restSeed';

type Body = Record<string, unknown>;
const http = vi.hoisted(() => ({
  writes: [] as { method: string; path: string; body?: unknown }[],
  call: (_method: string, _path: string, _body?: unknown): unknown => null,
}));
vi.mock('@/api/client', () => {
  const send = (method: string) => async (path: string, arg?: { params?: unknown; data?: unknown }) => {
    const body = arg?.data ?? arg?.params ?? arg;
    if (method !== 'GET') http.writes.push({ method, path, body });
    return http.call(method, path, body);
  };
  return { get: send('GET'), post: send('POST'), patch: send('PATCH'), del: send('DELETE'), put: send('PUT') };
});

import * as gaps from '@/api/modules/gaps';

let rest: ReturnType<typeof createRestStore>;
const missing = new Set<string>();
const rows = (path: string) => rest.handle('GET', path)!.body.data as Body[];
const refused = (status: number, message = 'refused') =>
  Object.assign(new Error('Request failed'), { response: { status, data: { message } } });

beforeEach(() => {
  rest = createRestStore();
  for (const [path, seed] of Object.entries(REST_SEED)) rest.seed(path, seed);
  missing.clear();
  http.writes = [];
  http.call = (method, path, body) => {
    if (missing.has(path)) throw refused(404);
    const result = rest.handle(method, path, body);
    if (!result) return { data: [] };
    if (result.status >= 400) throw refused(result.status, result.body.message);
    return result.body;
  };
});

describe('default gateway', () => {
  it('sends only what changed to the REST API, and a dynamic gateway to our endpoint', async () => {
    const before = await gaps.fetchDefaultGateways();
    await gaps.saveDefaultGateways(before, { defaultgw4: 'WAN_GW', defaultgw6: '' });
    expect(http.writes[0]).toEqual({ method: 'PATCH', path: '/routing/gateway/default', body: { defaultgw4: 'WAN_GW' } });

    const after = await gaps.fetchDefaultGateways();
    await gaps.saveDefaultGateways(after, { defaultgw4: 'WAN_GW', defaultgw6: 'WAN_GWv6' });
    expect(http.writes[1].path).toBe('/openui/routing/default_gateway');
    expect((await gaps.fetchDefaultGateways()).defaultgw6).toBe('WAN_GWv6');
  });

  it('works without our endpoint', async () => {
    missing.add('/openui/routing/default_gateway');
    expect((await gaps.fetchDefaultGateways()).dynamic).toBeNull();
  });
});

describe('ARP and pf tables', () => {
  it('deletes the entry that has that address now', async () => {
    const [, second] = rows('/diagnostics/arp_table');
    await gaps.deleteArpEntry(second as { ip_address: string; mac_address: string });
    expect(rows('/diagnostics/arp_table').map((r) => r.ip_address)).not.toContain(second.ip_address);
    http.writes = [];
    await gaps.deleteArpEntry(second as { ip_address: string; mac_address: string });
    expect(http.writes).toEqual([]);
  });

  it('removes one entry, or empties a table', async () => {
    await gaps.deletePfTableEntry('bogons', '127.0.0.0/8');
    expect((await gaps.fetchPfTables())[0].entries).toEqual(['0.0.0.0/8', '192.0.2.0/24']);
    await gaps.flushPfTable('bogons');
    expect((await gaps.fetchPfTables())[0].entries).toEqual([]);
  });

  it('reads the entries the API joins with spaces or lines', async () => {
    http.call = () => ({ data: [{ name: 't', entries: '  10.0.0.1\n   10.0.0.2 ' }] });
    expect(await gaps.fetchPfTables()).toEqual([{ name: 't', entries: ['10.0.0.1', '10.0.0.2'] }]);
  });
});

describe('DNS', () => {
  it('writes access lists', async () => {
    await gaps.saveAccessList({ name: 'LAN', action: 'deny', description: '', networks: [{ network: '10.0.0.0', mask: 8, description: '' }] });
    const added = (await gaps.fetchAccessLists()).data.find((a) => a.name === 'LAN')!;
    await gaps.saveAccessList({ ...added, action: 'refuse' }, added);
    expect(http.writes[1].body).toEqual({ id: added.id, action: 'refuse' });
    await gaps.deleteAccessList(added);
    expect((await gaps.fetchAccessLists()).data.map((a) => a.name)).toEqual(['Guests']);
  });

  it.each(['dns_resolver', 'dns_forwarder'] as const)('adds, changes and removes an alias of a %s override', async (owner) => {
    rest.handle('POST', `/services/${owner}/host_override`, {
      host: 'nas', domain: 'lan', ip: owner === 'dns_resolver' ? ['10.0.0.2'] : '10.0.0.2',
    });
    const override = rows(`/services/${owner}/host_overrides`).at(-1)!.id as number;
    await gaps.saveHostAlias(owner, override, { host: 'files', domain: 'lan', description: 'share' });
    const [alias] = (await gaps.fetchHostAliases(owner, override)).data;
    expect(alias).toMatchObject({ host: 'files', domain: 'lan', description: 'share' });
    await gaps.saveHostAlias(owner, override, { ...alias, host: 'media' }, alias);
    expect((await gaps.fetchHostAliases(owner, override)).data[0].host).toBe('media');
    await gaps.deleteHostAlias(owner, override, alias);
    expect((await gaps.fetchHostAliases(owner, override)).data).toEqual([]);
  });
});

describe('services', () => {
  it('reads and changes the DHCP backend, and says when it cannot read it', async () => {
    expect(await gaps.fetchDhcpBackend()).toBe('isc');
    await gaps.saveDhcpBackend('kea');
    expect(await gaps.fetchDhcpBackend()).toBe('kea');
    missing.add('/openui/dhcp/backend');
    expect(await gaps.fetchDhcpBackend()).toBeNull();
  });

  it('writes the service watchdog list', async () => {
    await gaps.saveWatchdog({ name: 'sshd', notify: false });
    const added = (await gaps.fetchWatchdogs()).data[1];
    await gaps.saveWatchdog({ name: 'sshd', notify: true }, added);
    expect(http.writes[1].body).toEqual({ id: 1, notify: true });
    await gaps.deleteWatchdog(added);
    expect((await gaps.fetchWatchdogs()).data.map((w) => w.name)).toEqual(['unbound']);
  });
});

describe('gateway groups with a virtual IP', () => {
  it('are saved through our endpoint', async () => {
    await gaps.saveGatewayGroupWithVips({ name: 'G', trigger: 'down', descr: '', priorities: [{ gateway: 'WAN_GW', tier: 1, virtual_ip: 'abc' }] });
    expect(http.writes[0].body).toMatchObject({ members: ['WAN_GW|1|abc'] });
    expect(rows('/routing/gateway/groups').find((g) => g.name === 'G')?.priorities).toEqual([{ gateway: 'WAN_GW', tier: 1, virtual_ip: 'abc' }]);
  });
});
