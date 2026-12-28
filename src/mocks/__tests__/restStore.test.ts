import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createRestStore } from '../restStore';
import { REST_SEED, SEED_ALIASES } from '../restSeed';

const store = () => {
  const s = createRestStore({ aliasNames: () => SEED_ALIASES.map((a) => String(a.name)) });
  for (const [path, rows] of Object.entries(REST_SEED)) s.seed(path, rows);
  return s;
};
const rule = { type: 'pass', interface: ['lan'], ipprotocol: 'inet', source: 'any', destination: 'any' };

describe('rest store', () => {
  it.each(['restStore.ts', 'restSeed.ts', 'restRecovery.ts', 'dynamicDnsStore.ts', 'restBindRadius.ts', 'acmeHaproxyStore.ts'])('%s is the same file in docker/mock-api', (name) => {
    const read = (path: string) => readFileSync(resolve(path), 'utf8').replace(/\r\n/g, '\n');
    expect(read(`docker/mock-api/src/${name}`)).toBe(read(`src/mocks/${name}`));
  });

  it('rejects the UI field names and numbers in port fields', () => {
    const s = store();
    expect(s.handle('POST', '/firewall/rule', { action: 'pass', interface: 'lan' })).toMatchObject({ status: 400 });
    expect(s.handle('POST', '/firewall/rule', { ...rule, protocol: 'tcp', destination_port: 80 })).toMatchObject({ status: 400 });
    expect(s.handle('POST', '/firewall/rule', { ...rule, protocol: 'tcp', destination_port: '80-443' })).toMatchObject({ status: 400 });
    expect(s.handle('POST', '/firewall/rule', { ...rule, protocol: 'tcp', destination_port: '80:443' })).toMatchObject({ status: 200 });
  });

  it('ignores unknown fields and never returns secrets', () => {
    const s = store();
    const created = s.handle('POST', '/firewall/rule', { ...rule, bogus: 1 })!.body.data as Record<string, unknown>;
    expect(created).not.toHaveProperty('bogus');
    const vips = s.handle('GET', '/firewall/virtual_ips')!.body.data as Record<string, unknown>[];
    expect(vips[0].mode).toBe('carp');
    expect(vips[0]).not.toHaveProperty('password');
  });

  it('a list DELETE with only unknown filters deletes everything, like the appliance', () => {
    const s = store();
    s.handle('DELETE', '/firewall/rules', { ids: [1] });
    expect(s.handle('GET', '/firewall/rules')!.body.data).toEqual([]);
  });

  it('a list PUT replaces the list, and leaves it alone when an entry is invalid', () => {
    const s = store();
    expect(s.handle('PUT', '/firewall/nat/port_forwards', [1, 0])).toMatchObject({ status: 400 });
    expect(s.handle('GET', '/firewall/nat/port_forwards')!.body.data).toHaveLength(2);
  });

  it('makes DHCP settings for an interface once, under its name', () => {
    const s = store();
    expect(s.handle('POST', '/services/dhcp_server', { interface: 'opt9' })!.body.data).toMatchObject({ id: 'opt9' });
    expect(s.handle('POST', '/services/dhcp_server', { interface: 'opt9' })).toMatchObject({ status: 400 });
  });

  it('reports pending changes until they are applied', () => {
    const s = store();
    s.handle('DELETE', '/firewall/virtual_ip', { id: 1 });
    expect(s.handle('GET', '/firewall/virtual_ip/apply')!.body.data).toEqual({ applied: false });
    s.handle('POST', '/firewall/virtual_ip/apply');
    expect(s.handle('GET', '/firewall/virtual_ip/apply')!.body.data).toEqual({ applied: true });
  });
});

describe('rest store: a PATCH writes the whole interface again', () => {
  const advanced = {
    adv_dhcp_config_advanced: true, adv_dhcp_pt_values: 'SavedCfg', adv_dhcp_pt_timeout: 60, adv_dhcp_pt_select_timeout: 0,
    adv_dhcp_send_options: 'dhcp-class-identifier "isp"', dhcphostname: 'fw',
  };
  const setup = (over: Record<string, unknown>) => {
    const s = store();
    s.seed('/interfaces', [{ ...REST_SEED['/interfaces'][0], ...over }]);
    const read = () => (s.handle('GET', '/interfaces')!.body.data as Record<string, unknown>[])[0];
    return { s, read, stored: () => s.stored('/interfaces')[0] };
  };

  it('drops the advanced DHCP options, whose switch reads as null, on an unrelated change', () => {
    const { s, read, stored } = setup(advanced);
    expect(read()).toMatchObject({ ...advanced, adv_dhcp_config_advanced: null });
    expect(s.handle('PATCH', '/interface', { id: 'wan', descr: 'UPLINK' })).toMatchObject({ status: 200 });
    expect(stored()).toMatchObject({
      descr: 'UPLINK', dhcphostname: 'fw', adv_dhcp_config_advanced: false, adv_dhcp_pt_values: null, adv_dhcp_pt_timeout: null,
      adv_dhcp_pt_select_timeout: null, adv_dhcp_send_options: null,
    });
  });

  it('keeps them only when the switch is sent, which fails on the blanks the stock GUI stores', () => {
    const kept = setup(advanced);
    kept.s.handle('PATCH', '/interface', { id: 'wan', descr: 'UPLINK', adv_dhcp_config_advanced: true });
    expect(kept.stored()).toMatchObject(advanced);
    const blanks = setup({ ...advanced, adv_dhcp_request_options: '' });
    expect(blanks.s.handle('PATCH', '/interface', { id: 'wan', adv_dhcp_config_advanced: true })).toMatchObject({ status: 400 });
  });

  it('drops the DHCPv6 switches and everything the model does not know', () => {
    const { s, read, stored } = setup({
      typev6: 'dhcp6', ipaddrv6: 'dhcp6', dhcp6_ia_pd_len: '8', dhcp6prefixonly: true, 'dhcp6-ia-pd-send-hint': '', adv_dhcp6_config_advanced: 'yes',
    });
    expect(read()).toMatchObject({ dhcp6prefixonly: null, dhcp6_ia_pd_len: '8' });
    expect(read()).not.toHaveProperty('dhcp6-ia-pd-send-hint');
    expect(stored()).toHaveProperty('dhcp6-ia-pd-send-hint');
    s.handle('PATCH', '/interface', { id: 'wan', descr: 'UPLINK' });
    expect(stored()).toMatchObject({ dhcp6prefixonly: false, dhcp6_ia_pd_len: '8' });
    expect(stored()).not.toHaveProperty('dhcp6-ia-pd-send-hint');
    expect(stored()).not.toHaveProperty('adv_dhcp6_config_advanced');
  });

  it('keeps MAC, MTU, MSS and media', () => {
    const link = { spoofmac: '02:00:00:00:00:01', mtu: 1400, mss: 1360, media: '1000baseT', mediaopt: 'full-duplex' };
    const { s, stored } = setup(link);
    s.handle('PATCH', '/interface', { id: 'wan', descr: 'UPLINK' });
    expect(stored()).toMatchObject(link);
  });
});

describe('rest store: signing requests', () => {
  const path = '/system/certificate/signing_request';
  const request = { descr: 'web', keytype: 'RSA', keylen: 2048, digest_alg: 'sha256', dn_commonname: 'fw.example.com' };

  it('makes a certificate entry with a request, and never returns the key', () => {
    const s = store();
    const answer = s.handle('POST', path, { ...request, dn_dns_sans: ['fw.example.com'], dn_ip_sans: ['192.0.2.1', '2001:db8::1'] })!;
    expect(answer.body.data).toMatchObject({ id: 2, type: 'user', lifetime: 3650, ecname: null });
    const rows = s.handle('GET', '/system/certificates')!.body.data as Record<string, unknown>[];
    expect(rows[2]).toMatchObject({ descr: 'web', crt: '', csr: expect.stringContaining('BEGIN CERTIFICATE REQUEST') });
    expect(JSON.stringify([answer, rows])).not.toMatch(/"prv"/);
    expect(s.handle('DELETE', '/system/certificate', { id: 2 })).toMatchObject({ status: 200 });
    expect(s.handle('GET', '/system/certificates')!.body.data).toHaveLength(2);
  });

  it.each([
    [{ descr: undefined }, /`descr` is required/],
    [{ descr: 'a/b' }, /`descr` failed regex validation/],
    [{ keytype: 'DSA' }, /`keytype` must be one of/],
    [{ keylen: undefined }, /`keylen` is required/],
    [{ keylen: '2048' }, /`keylen` must be of type/],
    [{ keylen: 2047 }, /`keylen` must be one of/],
    [{ keytype: 'ECDSA' }, /`ecname` is required/],
    [{ digest_alg: undefined }, /`digest_alg` is required/],
    [{ dn_commonname: '' }, /`dn_commonname` cannot be empty/],
    [{ dn_country: 'XX' }, /`dn_country` must be one of/],
    [{ dn_city: '' }, /`dn_city` cannot be empty/],
    [{ dn_dns_sans: ['ok.example.com', '*.example.com'] }, /`dn_dns_sans` must be a valid hostname, received `\*/],
    [{ dn_ip_sans: ['300.1.1.1'] }, /`dn_ip_sans` must be a valid/],
    [{ dn_ip_sans: '192.0.2.1' }, /`dn_ip_sans` must be of type/],
  ])('refuses %j', (change, reason) => {
    const answer = store().handle('POST', path, { ...request, ...change })!;
    expect(answer.status).toBe(400);
    expect(answer.body.message).toMatch(reason);
  });

  it('takes POST only', () => {
    expect(store().handle('GET', path)).toMatchObject({ status: 405 });
    expect(store().handle('DELETE', path, { id: 0 })).toMatchObject({ status: 405 });
  });
});

describe('rest store: packages', () => {
  type Pkg = Record<string, unknown>;
  const names = (s: ReturnType<typeof store>) => (s.handle('GET', '/system/packages')!.body.data as Pkg[]).map((p) => p.shortname);
  const isInstalled = (s: ReturnType<typeof store>, shortname: string) =>
    (s.handle('GET', '/system/package/available')!.body.data as Pkg[]).find((p) => p.shortname === shortname)!.installed;

  it('installs what is available, once, and removes it by name', () => {
    const s = store();
    expect(isInstalled(s, 'sudo')).toBe(false);
    for (let i = 0; i < 2; i += 1) expect(s.handle('POST', '/system/package', { name: 'pfSense-pkg-sudo' })).toMatchObject({ status: 200 });
    expect(names(s)).toEqual(['acme', 'Cron', 'haproxy', 'RESTAPI', 'sudo']);
    expect(isInstalled(s, 'sudo')).toBe(true);
    s.handle('DELETE', '/system/packages', { name: 'pfSense-pkg-Cron' });
    expect(names(s)).toEqual(['acme', 'haproxy', 'RESTAPI', 'sudo']);
  });

  it('refuses unknown packages and other methods', () => {
    const s = store();
    expect(s.handle('POST', '/system/package', { name: 'sudo' })).toMatchObject({ status: 404, body: { message: expect.stringMatching(/could not locate `Available Package`/) } });
    expect(s.handle('POST', '/system/package', {})).toMatchObject({ status: 400 });
    expect(s.handle('PATCH', '/system/package', { id: 0 })).toMatchObject({ status: 405 });
    expect(s.handle('PUT', '/system/packages', [])).toMatchObject({ status: 405 });
    expect(s.handle('DELETE', '/system/packages')).toMatchObject({ status: 400 });
    expect(s.handle('DELETE', '/system/package/available', { name: 'x' })).toMatchObject({ status: 405 });
  });
});

describe('rest store: routing', () => {
  const gateway = { name: 'LAB_GW', ipprotocol: 'inet', interface: 'lan', gateway: '192.0.2.1' };
  const route = { network: '198.51.100.0/24', gateway: 'DMZ_CORE' };
  const refusal = (s: ReturnType<typeof store>, method: string, path: string, body: Record<string, unknown>) => {
    const { status, body: answer } = s.handle(method, path, body)!;
    return `${status} ${answer.message ?? ''}`;
  };

  it('fills in the defaults of a gateway and numbers it by position', () => {
    const s = store();
    expect(s.handle('POST', '/routing/gateway', gateway)!.body.data).toMatchObject({
      id: 2, disabled: false, monitor: null, nonlocalgateway: true, weight: 1, interval: 500, time_period: 60000, gw_down_kill_states: '',
    });
    expect(s.handle('GET', '/routing/apply')!.body.data).toEqual({ applied: false });
  });

  it.each([
    [{ name: undefined }, /400 .*`name` is required/],
    [{ interface: undefined }, /400 .*`interface` is required/],
    [{ interface: 'opt9' }, /400 .*`interface` must be one of \[wan, lan, opt1, opt2\]/],
    [{ gateway: '2001:db8::1' }, /400 .*must be an IPv4 address when `ipprotocol` is set to `inet`/],
    [{ ipprotocol: 'inet6' }, /400 .*must be an IPv6 address/],
    [{ ipprotocol: 'inet6', interface: 'opt1', gateway: '2001:db8::1' }, /400 .*existing IPv6 address/],
    [{ gateway: '192.0.2.256' }, /400 /],
    [{ monitor: 'example.com' }, /400 .*`monitor`/],
    [{ name: 'WAN_GW' }, /400 .*must be unique/],
    [{ interface: 'opt1', gateway: '10.10.10.254' }, /400 .*together must be unique/],
    [{ name: 'lab-gw' }, /400 .*invalid characters/],
    [{ weight: 31 }, /400 .*`weight` must be less than or equal to `30`/],
    [{ weight: '1' }, /400 .*type/],
    [{ latencylow: 600 }, /400 .*latencyhigh/],
    [{ interval: 1000 }, /400 .*alert_interval/],
  ])('refuses a gateway with %j', (change, reason) => {
    expect(refusal(store(), 'POST', '/routing/gateway', { ...gateway, ...change })).toMatch(reason);
  });

  it('keeps a gateway that is in use, and its name', () => {
    const s = store();
    expect(refusal(s, 'DELETE', '/routing/gateway', { id: 1 })).toMatch(/409 .*referenced/);
    expect(refusal(s, 'PATCH', '/routing/gateway', { id: 1, disabled: true })).toMatch(/400 .*in use by gateway route/);
    expect(refusal(s, 'PATCH', '/routing/gateway', { id: 0, name: 'NEW' })).toMatch(/400 .*cannot be changed/);
    expect(s.handle('PATCH', '/routing/gateway', { id: 0, name: 'WAN_GW', descr: 'x' })).toMatchObject({ status: 200 });
    s.handle('DELETE', '/routing/static_route', { id: 0 });
    expect(s.handle('DELETE', '/routing/gateway', { id: 1 })).toMatchObject({ status: 200 });
  });

  it.each([
    [{ network: undefined }, /400 .*`network` is required/],
    [{ network: '198.51.100.0' }, /400 .*subnet CIDR/],
    [{ network: '198.51.100.0/33' }, /400 .*subnet CIDR/],
    [{ network: '2001:db8::/32' }, /400 Cannot assign non-IPv4/],
    [{ network: '192.168.1.5/24' }, /400 .*`192.168.1.0\/24` conflicts .*`lan`/],
    [{ gateway: 'NOPE' }, /404 .*could not locate/],
  ])('refuses a static route with %j', (change, reason) => {
    expect(refusal(store(), 'POST', '/routing/static_route', { ...route, ...change })).toMatch(reason);
  });

  it('accepts an alias, stores the network address, and wants the route disabled with its gateway', () => {
    const s = store();
    expect(s.handle('POST', '/routing/static_route', { ...route, network: 'RFC1918' })).toMatchObject({ status: 200 });
    expect(s.handle('POST', '/routing/static_route', { ...route, network: '198.51.100.77/25' })!.body.data).toMatchObject({ network: '198.51.100.0/25' });
    s.handle('POST', '/routing/gateway', { ...gateway, disabled: true });
    expect(refusal(s, 'POST', '/routing/static_route', { ...route, gateway: 'LAB_GW' })).toMatch(/400 .*must also be `disabled`/);
    expect(s.handle('POST', '/routing/static_route', { ...route, gateway: 'LAB_GW', disabled: true })).toMatchObject({ status: 200 });
  });

  it('lets a route use a gateway group, whose gateways cannot be disabled then', () => {
    const s = store();
    const group = { name: 'FAILOVER', priorities: [{ gateway: 'WAN_GW', tier: 1, virtual_ip: 'address' }] };
    expect(s.handle('POST', '/routing/gateway/group', group)!.body.data).toMatchObject({ ipprotocol: 'inet' });
    expect(s.handle('POST', '/routing/static_route', { ...route, gateway: 'FAILOVER' })).toMatchObject({ status: 200 });
    expect(refusal(s, 'PATCH', '/routing/gateway', { id: 0, disabled: true })).toMatch(/400 .*gateway group/);
    expect(refusal(s, 'DELETE', '/routing/gateway/group', { id: 0 })).toMatch(/409 .*referenced/);
  });

  const member = { gateway: 'WAN_GW', tier: 1 };
  const group = { name: 'FAILOVER', priorities: [member] };

  it('fills in the defaults of a gateway group', () => {
    expect(store().handle('POST', '/routing/gateway/group', group)!.body.data).toEqual({
      id: 0, name: 'FAILOVER', trigger: 'down', descr: '', ipprotocol: 'inet',
      priorities: [{ id: 0, gateway: 'WAN_GW', tier: 1, virtual_ip: 'address' }],
    });
  });

  it.each([
    [{ name: undefined }, /400 .*`name` is required/],
    [{ name: 'fail-over' }, /400 .*invalid characters/],
    [{ name: 'lan' }, /400 .*existing interface/],
    [{ trigger: 'loss' }, /400 .*`trigger` must be one of/],
    [{ trigger: '' }, /400 .*`trigger` cannot be empty/],
    [{ descr: 'x'.repeat(256) }, /400 .*`descr`/],
    [{ priorities: undefined }, /400 .*`priorities` is required/],
    [{ priorities: [] }, /400 .*minimum length/],
    [{ priorities: [{ tier: 1 }] }, /400 .*nested.*`gateway` is required/],
    [{ priorities: [{ gateway: 'NOPE', tier: 1 }] }, /400 .*nested.*could not locate/],
    [{ priorities: [{ gateway: 'WAN_GW' }] }, /400 .*nested.*`tier` is required/],
    [{ priorities: [{ ...member, tier: 0 }] }, /400 .*`tier` must be greater/],
    [{ priorities: [{ ...member, tier: 6 }] }, /400 .*`tier` must be less/],
    [{ priorities: [{ ...member, tier: '1' }] }, /400 .*`tier` must be of type/],
    [{ priorities: [member, { ...member, tier: 2 }] }, /400 .*'gateway' must be unique/],
    [{ priorities: [{ ...member, virtual_ip: 'nope' }] }, /400 .*`virtual_ip` could not locate/],
  ])('refuses a gateway group with %j', (change, reason) => {
    expect(refusal(store(), 'POST', '/routing/gateway/group', { ...group, ...change })).toMatch(reason);
  });

  it('keeps the name and the address family of a gateway group, but not its gateways', () => {
    const s = store();
    s.handle('POST', '/routing/gateway', { name: 'V6_GW', ipprotocol: 'inet6', interface: 'lan', gateway: '2001:db8::1' });
    expect(s.handle('POST', '/routing/gateway/group', group)).toMatchObject({ status: 200 });
    expect(refusal(s, 'POST', '/routing/gateway/group', group)).toMatch(/400 .*must be unique/);
    expect(refusal(s, 'PATCH', '/routing/gateway/group', { id: 0, name: 'OTHER' })).toMatch(/400 .*cannot be changed/);
    expect(refusal(s, 'PATCH', '/routing/gateway/group', { id: 0, priorities: [{ gateway: 'V6_GW', tier: 1 }] })).toMatch(/400 .*Expected inet, got inet6/);
    // Only new members are looked up, and a new group may mix families.
    expect(s.handle('DELETE', '/routing/gateway', { id: 0 })).toMatchObject({ status: 200 });
    expect(s.handle('PATCH', '/routing/gateway/group', { id: 0, descr: 'x' })).toMatchObject({ status: 200 });
    expect(refusal(s, 'PATCH', '/routing/gateway/group', { id: 0, priorities: [member] })).toMatch(/could not locate/);
    const mixed = [{ gateway: 'DMZ_CORE', tier: 1 }, { gateway: 'V6_GW', tier: 2 }];
    expect(s.handle('POST', '/routing/gateway/group', { name: 'MIX', priorities: mixed })).toMatchObject({ status: 200 });
  });
});

describe('LAGGs, GRE tunnels and interface groups', () => {
  const refusal = (s: ReturnType<typeof store>, method: string, path: string, body: unknown) => {
    const result = s.handle(method, path, body)!;
    return `${result.status} ${result.body.message}`;
  };
  const lagg = { members: ['em4', 'em5'], proto: 'lacp' };
  const gre = { if: 'opt1', remote_addr: '198.51.100.9', tunnel_local_addr: '10.9.0.1', tunnel_remote_addr: '10.9.0.2' };
  const group = { ifname: 'Guests', members: ['opt1'] };

  it('fills in what was not sent, and names the devices', () => {
    const s = store();
    expect(s.handle('POST', '/interface/lagg', lagg)!.body.data).toEqual({
      id: 1, laggif: 'lagg1', descr: '', members: ['em4', 'em5'], proto: 'lacp', lacptimeout: 'slow', lagghash: 'l2,l3,l4', failovermaster: null,
    });
    expect(s.handle('POST', '/interface/gre', gre)!.body.data).toMatchObject({
      greif: 'gre2', add_static_route: false, tunnel_remote_net: 32, tunnel_local_addr6: null, tunnel_remote_addr6: null, tunnel_remote_net6: null,
    });
    expect(s.handle('POST', '/interface/group', { ifname: 'Empty' })!.body.data).toEqual({ id: 2, ifname: 'Empty', members: [], descr: '' });
  });

  it.each([
    ['/interface/lagg', { ...lagg, members: undefined }, /400 .*`members` is required/],
    ['/interface/lagg', { ...lagg, members: [] }, /400 .*`members`/],
    ['/interface/lagg', { ...lagg, members: 'em4' }, /400 .*type/],
    ['/interface/lagg', { ...lagg, members: ['opt1'] }, /400 Member interface `opt1` does not exist/],
    ['/interface/lagg', { ...lagg, proto: 'LACP' }, /400 .*`proto` must be one of/],
    ['/interface/lagg', { ...lagg, lacptimeout: 'medium' }, /400 .*`lacptimeout`/],
    ['/interface/lagg', { ...lagg, proto: 'failover', failovermaster: 'em3' }, /400 .*not a member/],
    ['/interface/gre', { ...gre, if: 'em2' }, /400 .*`if` must be one of/],
    ['/interface/gre', { ...gre, remote_addr: 'gw.example.com' }, /400 .*`remote_addr`/],
    ['/interface/gre', { ...gre, tunnel_local_addr: null }, /400 GRE tunnel must have/],
    ['/interface/gre', { ...gre, tunnel_local_addr6: '' }, /400 .*cannot be empty/],
    ['/interface/gre', { ...gre, tunnel_local_addr6: 'fd00::1' }, /400 .*`tunnel_remote_addr6` is required/],
    ['/interface/gre', { ...gre, tunnel_remote_addr: 'fd00::1' }, /400 .*IPv4/],
    ['/interface/gre', { ...gre, tunnel_remote_addr: '10.255.0.2' }, /400 .*must be unique/],
    ['/interface/gre', { ...gre, tunnel_remote_net: 33 }, /400 .*less than or equal/],
    ['/interface/group', { ...group, ifname: undefined }, /400 .*`ifname` is required/],
    ['/interface/group', { ...group, ifname: 'sixteen_letters_' }, /400 .*15 characters/],
    ['/interface/group', { ...group, ifname: 'my-group' }, /400 .*invalid characters/],
    ['/interface/group', { ...group, ifname: 'Trusted' }, /400 .*must be unique/],
    ['/interface/group', { ...group, ifname: 'lan' }, /400 .*existing interface/],
    ['/interface/group', { ...group, ifname: 'LAN' }, /400 .*reserved/],
    ['/interface/group', { ...group, ifname: 'queue' }, /400 .*reserved/],
    ['/interface/group', { ...group, members: ['em2'] }, /400 .*`members` must be one of/],
  ])('refuses at %s: %j', (path, body, reason) => {
    expect(refusal(store(), 'POST', path, body)).toMatch(reason);
  });

  it('forgets the settings of the old protocol', () => {
    const s = store();
    expect(s.handle('PATCH', '/interface/lagg', { id: 0, proto: 'failover', failovermaster: 'em7' })!.body.data)
      .toMatchObject({ lacptimeout: null, lagghash: null, failovermaster: 'em7', laggif: 'lagg0' });
    expect(refusal(s, 'PATCH', '/interface/lagg', { id: 0, members: ['em6'] })).toMatch(/400 .*not a member/);
  });

  it('refuses a change of a tunnel of the stock GUI until its empty family is null', () => {
    const s = store();
    expect(refusal(s, 'PATCH', '/interface/gre', { id: 0, descr: 'x' })).toMatch(/400 .*`tunnel_local_addr6` cannot be empty/);
    expect(s.handle('PATCH', '/interface/gre', { id: 0, descr: 'x', tunnel_local_addr6: null })!.body.data).toMatchObject({ descr: 'x', tunnel_remote_addr6: null });
  });

  it('keeps the name of a group, and refuses any change of one in capitals', () => {
    const s = store();
    expect(refusal(s, 'PATCH', '/interface/group', { id: 1, ifname: 'Other' })).toMatch(/400 .*cannot be changed/);
    expect(s.handle('PATCH', '/interface/group', { id: 1, members: [] })).toMatchObject({ status: 200 });
    expect(s.handle('POST', '/interface/group', { ...group, ifname: 'GUESTS' })).toMatchObject({ status: 200 });
    expect(refusal(s, 'PATCH', '/interface/group', { id: 2, descr: 'x' })).toMatch(/400 .*reserved/);
  });

  it('keeps what is in use', () => {
    const s = store();
    s.handle('PATCH', '/interface', { id: 'opt2', if: 'lagg0' });
    expect(refusal(s, 'DELETE', '/interface/lagg', { id: 0 })).toMatch(/409 .*`opt2`/);
    s.handle('PATCH', '/interface', { id: 'opt2', if: 'gre1' });
    expect(refusal(s, 'DELETE', '/interface/gre', { id: 1 })).toMatch(/409 /);
    expect(refusal(s, 'DELETE', '/interface', { id: 'opt1' })).toMatch(/400 .*interface group/);
    expect(refusal(s, 'DELETE', '/interface', { id: 'wan' })).toMatch(/400 /);
  });

  it('lists every device with the interface that uses it, and takes no writes there', () => {
    const s = store();
    const devices = s.handle('GET', '/interface/available_interfaces')!.body.data as Record<string, unknown>[];
    expect(devices.find((d) => d.if === 'em0')).toMatchObject({ in_use_by: 'wan', mac: '52:54:00:12:34:00' });
    expect(devices.find((d) => d.if === 'em4')).toMatchObject({ in_use_by: null });
    expect(devices.find((d) => d.if === 'lagg0')).toMatchObject({ in_use_by: null, mac: null });
    expect(s.handle('PUT', '/interface/available_interfaces', [])).toBeNull();
  });
});
