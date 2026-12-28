import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Runs the API modules against the demo store, which validates like the real REST API (see `src/mocks/restStore.ts`). */
async function load() {
  vi.stubEnv('VITE_DEMO_MODE', 'true');
  vi.resetModules();
  const services = await import('../modules/services');
  const system = await import('../modules/system');
  const monitoring = await import('../modules/monitoring');
  const { demoStore } = await import('@/mocks/mockClient');
  const read = (path: string) => demoStore.handle('GET', path)!.body.data;
  const rows = (path: string) => read(path) as Record<string, unknown>[];
  const send = (method: string, path: string, params: unknown) => demoStore.handle(method, path, params as Record<string, unknown>)!;
  return { services, system, monitoring, read, rows, send };
}

beforeEach(() => vi.unstubAllEnvs());

describe('DHCP', () => {
  const MAPPINGS = '/services/dhcp_server/static_mappings';

  it('reads leases, with nulls and unknown states, without losing a field', async () => {
    const { services } = await load();
    const leases = (await services.fetchDhcpLeases()).data;
    expect(leases.find((l) => l.status === 'static')).toMatchObject({ ip_address: '192.168.1.150', interface: 'lan', starts: '', ends: '' });
    expect(leases.some((l) => l.status === 'active' && l.interface === 'lan')).toBe(true);
    expect(services.normalizeDhcpLease({ ip: null, mac: null, if: null, active_status: null })).toMatchObject({
      ip_address: '', mac_address: '', interface: '', status: 'unknown',
    });
  });

  it('edits and deletes the mapping of the right interface when both have the same id', async () => {
    const { services, rows } = await load();
    const before = rows(MAPPINGS);
    const mappings = (await services.fetchDhcpStaticMappings()).data;
    const lan = mappings.find((m) => m.interface === 'lan' && m.id === 0)!;
    const opt = mappings.find((m) => m.interface === 'opt1' && m.id === 0)!;
    expect(lan).toBeDefined();
    expect(opt).toBeDefined();

    await services.updateDhcpStaticMapping(opt, { ...opt, hostname: '', description: 'edited' });
    expect(rows(MAPPINGS)).toEqual(
      before.map((r) => (r.parent_id === 'opt1' && r.id === 0 ? { ...r, hostname: null, descr: 'edited' } : r)),
    );
    await services.deleteDhcpStaticMapping(opt);
    const left = rows(MAPPINGS);
    expect(left).toHaveLength(before.length - 1);
    expect(left.some((r) => r.mac === opt.mac_address)).toBe(false);
    expect(left.some((r) => r.mac === lan.mac_address)).toBe(true);
  });

  it('creates a mapping under its DHCP server', async () => {
    const { services, rows } = await load();
    await services.createDhcpStaticMapping({ interface: 'opt1', mac_address: 'aa:bb:cc:00:00:01', ip_address: '10.10.10.20' });
    expect(rows(MAPPINGS).find((r) => r.mac === 'aa:bb:cc:00:00:01')).toMatchObject({ parent_id: 'opt1', ipaddr: '10.10.10.20' });
  });

  it('gives a new pool or mapping with blank lease times the server\'s times', async () => {
    const { services, rows } = await load();
    await services.updateDhcpServer('lan', { default_lease_time: 600, max_lease_time: 1200 });

    await services.createDhcpStaticMapping({ interface: 'lan', mac_address: 'aa:bb:cc:00:00:02', ip_address: '192.168.1.20' });
    await services.saveDhcpAddressPool('lan', { range_from: '192.168.1.210', range_to: '192.168.1.220', max_lease_time: 900 });

    expect(rows(MAPPINGS).find((r) => r.mac === 'aa:bb:cc:00:00:02')).toMatchObject({ defaultleasetime: 600, maxleasetime: 1200 });
    const pools = () => rows('/services/dhcp_server/address_pools');
    expect(pools()[0]).toMatchObject({ defaultleasetime: 600, maxleasetime: 900 });

    const pool = (await services.fetchDhcpAddressPools()).data[0];
    await services.saveDhcpAddressPool('lan', { ...pool, max_lease_time: 0 }, pool);
    expect(pools()[0]).toMatchObject({ defaultleasetime: 600, maxleasetime: 1200 });
  });

  it('saves lease times', async () => {
    const { services, rows } = await load();
    await services.updateDhcpServer('lan', { default_lease_time: 600, max_lease_time: 1200 });
    expect(rows('/services/dhcp_servers')[0]).toMatchObject({ id: 'lan', defaultleasetime: 600, maxleasetime: 1200 });
    expect((await services.fetchDhcpServers()).data[0]).toMatchObject({ default_lease_time: 600, max_lease_time: 1200 });
  });
});

describe('DNS host overrides', () => {
  it('keeps the other addresses and the aliases of a resolver override', async () => {
    const { services, rows, send } = await load();
    const path = '/services/dns_resolver/host_override';
    send('POST', path, { host: 'multi', domain: 'lan', ip: ['10.0.0.1', '10.0.0.2'], descr: 'old', aliases: [{ host: 'a', domain: 'lan', descr: '' }] });
    const find = () => rows(`${path}s`).find((r) => r.host === 'multi')!;
    const override = (await services.fetchDnsHostOverrides()).data.find((o) => o.host === 'multi')!;
    expect(override.ip_addresses).toEqual(['10.0.0.1', '10.0.0.2']);
    const before = find();
    await services.updateDnsHostOverride(override, { host: 'multi', domain: 'lan', ip_address: '10.0.0.9' });
    expect(find()).toEqual({ ...before, ip: ['10.0.0.9', '10.0.0.2'], descr: '' });
  });

  it('writes one address to the forwarder and a list to the resolver', async () => {
    const { services, rows } = await load();
    const input = { host: 'new', domain: 'lan', ip_address: '10.0.0.5' };
    await services.createDnsHostOverride(input);
    await services.createDnsForwarderHostOverride(input);
    expect(rows('/services/dns_resolver/host_overrides').find((r) => r.host === 'new')).toMatchObject({ ip: ['10.0.0.5'] });
    expect(rows('/services/dns_forwarder/host_overrides').find((r) => r.host === 'new')).toMatchObject({ ip: '10.0.0.5' });
    const created = (await services.fetchDnsForwarderHostOverrides()).data.find((o) => o.host === 'new')!;
    await services.updateDnsForwarderHostOverride(created, { ...input, ip_address: '10.0.0.6' });
    expect(rows('/services/dns_forwarder/host_overrides').find((r) => r.host === 'new')).toMatchObject({ ip: '10.0.0.6' });
  });
});

describe('settings', () => {
  it('SSH that needs key and password is shown as such and survives other edits', async () => {
    const { services, read, send } = await load();
    send('PATCH', '/services/ssh', { sshdkeyonly: 'both' });
    expect((await services.fetchSshSettings()).data.auth_method).toBe('both');
    await services.updateSshSettings({ port: 2222 });
    expect(read('/services/ssh')).toMatchObject({ port: '2222', sshdkeyonly: 'both' });
    for (const [method, wire] of [['key', 'enabled'], ['both', 'both'], ['password_or_key', null]] as const) {
      await services.updateSshSettings({ auth_method: method });
      expect(read('/services/ssh')).toMatchObject({ sshdkeyonly: wire });
      expect((await services.fetchSshSettings()).data.auth_method).toBe(method);
    }
  });

  it('saves the resolver port', async () => {
    const { services, read } = await load();
    await services.updateDnsResolverSettings({ port: 5353 });
    expect(read('/services/dns_resolver/settings')).toMatchObject({ port: '5353' });
  });

  it('switching the DNS override on and off returns to the default', async () => {
    const { system, read } = await load();
    await system.updateDns({ dns_gateway_override: true });
    expect(read('/system/dns')).toMatchObject({ dnslocalhost: 'remote' });
    await system.updateDns({ dns_gateway_override: false });
    expect(read('/system/dns')).toMatchObject({ dnslocalhost: null });
  });

  it('deletes the certificate that was chosen', async () => {
    const { system, rows } = await load();
    const [first, ...rest] = rows('/system/certificates');
    const certificate = (await system.fetchCertificates()).data[0];
    await system.deleteCertificate(certificate.id);
    expect(rows('/system/certificates').map((c) => c.refid)).toEqual(rest.map((c) => c.refid));
    expect(first.refid).toBe(certificate.refid);
  });
});

describe('kill state', () => {
  it('kills by the addresses of the row and leaves other hosts alone', async () => {
    const { monitoring, rows } = await load();
    const target = (await monitoring.fetchFirewallStates()).data.find(monitoring.canKillFirewallState)!;
    const before = rows('/firewall/states');
    await monitoring.killFirewallState(target);
    const host = (v: unknown) => String(v).split(':')[0];
    const pair = (r: Record<string, unknown>) => host(r.source) === target.source && host(r.destination) === target.destination;
    expect(rows('/firewall/states').map((r) => r.source)).toEqual(before.filter((r) => !pair(r)).map((r) => r.source));
    expect(rows('/firewall/states').length).toBeGreaterThan(0);
  });

  it('refuses IPv6, where the API would act on a cut-off address', async () => {
    const { monitoring } = await load();
    const state = monitoring.normalizeFirewallState({ id: 0, source: '2001:db8::1[443]', destination: '2001:db8::2[555]' });
    expect(state).toMatchObject({ source: '2001:db8::1', 'source-port': '443' });
    expect(monitoring.canKillFirewallState(state)).toBe(false);
    await expect(monitoring.killFirewallState(state)).rejects.toThrow(/IPv6/);
  });
});

describe('DNS domain overrides', () => {
  const rows_ = '/services/dns_resolver/domain_overrides';

  it('creates, edits and deletes an override', async () => {
    const { services, rows } = await load();
    const input = { domain: 'corp.test', ip_address: '10.0.0.53', description: '', forward_tls_upstream: false, tls_hostname: '' };
    await services.saveDnsDomainOverride(input);
    expect(rows(rows_)).toMatchObject([{ domain: 'corp.test', ip: '10.0.0.53' }]);

    const [created] = (await services.fetchDnsDomainOverrides()).data;
    await services.saveDnsDomainOverride({ ...created, forward_tls_upstream: true, tls_hostname: 'dns.corp.test' }, created);
    expect(rows(rows_)).toMatchObject([{ ip: '10.0.0.53', forward_tls_upstream: true, tls_hostname: 'dns.corp.test' }]);

    await services.deleteDnsDomainOverride((await services.fetchDnsDomainOverrides()).data[0]);
    expect(rows(rows_)).toEqual([]);
  });
});
