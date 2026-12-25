import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WriteGuard } from '../lib/guard.mjs';
import { ENTITIES } from '../lib/entities.mjs';

const LISTS = {
  '/firewall/rules': [
    { id: 0, type: 'pass', descr: 'Default allow LAN to any rule', disabled: false },
    { id: 1, type: 'pass', descr: 'uitest_rule', disabled: true, source: '192.0.2.10', destination: '192.0.2.20' },
    { id: 2, type: 'pass', descr: 'about uitest_ things', disabled: true },
  ],
  '/firewall/aliases': [{ id: 0, name: 'web_servers' }, { id: 1, name: 'uitest_alias' }],
  '/firewall/schedules': [{ id: 0, name: 'office' }, { id: 1, name: 'uitest_sched' }],
  '/routing/gateways': [{ id: 0, name: 'WAN_GW', gateway: '203.0.113.1' }, { id: 1, name: 'uitest_gw', gateway: '192.0.2.1', disabled: true }, { id: 2, name: 'uitest_on', gateway: '192.0.2.2', disabled: false }],
  '/routing/gateway/groups': [
    { id: 0, name: 'FAILOVER', priorities: [{ gateway: 'WAN_GW', tier: 1, virtual_ip: 'address' }] },
    { id: 1, name: 'uitest_group', priorities: [{ gateway: 'uitest_gw', tier: 1, virtual_ip: 'address' }] },
  ],
  '/routing/static_routes': [{ id: 0, network: '10.0.0.0/8', gateway: 'WAN_GW', descr: 'office' }, { id: 1, network: '198.51.100.0/24', gateway: 'uitest_gw', descr: 'uitest_route', disabled: true }],
  '/users': [{ id: 0, name: 'admin' }, { id: 1, name: 'uitest_user' }],
  '/vpn/wireguard/tunnels': [{ id: 0, name: 'tun_wg0', descr: 'Office' }, { id: 1, name: 'tun_wg1', descr: 'uitest_wg', enabled: false }],
  '/vpn/ipsec/phase1s': [
    { id: 0, ikeid: 1, descr: 'branch office', disabled: true },
    { id: 1, ikeid: 2, descr: 'uitest_ipsec', disabled: true },
    { id: 2, ikeid: 3, descr: 'uitest_enabled', disabled: false },
  ],
  '/vpn/ipsec/phase2s': [{ id: 0, ikeid: 1, descr: 'office LAN', disabled: false }, { id: 1, ikeid: 2, descr: 'uitest_phase2', disabled: true }],
  '/services/dhcp_server/static_mappings': [{ id: 0, parent_id: 'lan', descr: 'printer' }, { id: 0, parent_id: 'opt1', descr: 'uitest_mapping' }],
  '/system/certificates': [{ id: 0, refid: 'aaa', descr: 'webConfigurator' }, { id: 1, refid: 'bbb', descr: 'uitest_cert' }],
};
const guard = new WriteGuard({ readOnly: false, fetchList: async (path) => LISTS[path] ?? [] });
const refused = async (...args) => assert.ok(await guard.refusal(...args), `should be refused: ${JSON.stringify(args)}`);
const allowed = async (...args) => assert.equal(await guard.refusal(...args), undefined, JSON.stringify(args));
const RULE = { type: 'pass', descr: 'uitest_x', disabled: true, source: 'any', destination: 'any' };

test('anything that is not a listed write is refused', async () => {
  await refused('PATCH', '/interface', { id: 'lan' }, { ipaddr: '10.0.0.1', descr: 'uitest_' });
  await refused('PATCH', '/services/ssh', {}, { port: 2222 });
  await refused('PATCH', '/system/hostname', {}, { hostname: 'uitest_' });
  await refused('PATCH', '/firewall/nat/outbound/mode', {}, { mode: 'advanced' });
  await refused('PUT', '/firewall/rules', {}, []);
  await refused('DELETE', '/firewall/rules', {}, { ids: [1] });
  await refused('POST', '/diagnostics/halt_system');
  await refused('POST', '/diagnostics/command_prompt', {}, { command: '/usr/bin/true uitest_' });
  await refused('POST', '/system/update');
  await refused('POST', '/diagnostics/ping', {}, { host: '198.51.100.1' });
  await allowed('POST', '/diagnostics/ping', {}, { host: '127.0.0.1' });
  await allowed('POST', '/firewall/apply');
  await allowed('GET', '/firewall/rules');
});

test('every entity refuses a new object without the prefix', async () => {
  for (const entity of Object.values(ENTITIES)) await refused('POST', entity.single, {}, { name: 'x', descr: 'x', description: 'x', disabled: true });
});

test('rules must be disabled or stay inside the documentation network', async () => {
  await allowed('POST', '/firewall/rule', {}, RULE);
  await refused('POST', '/firewall/rule', {}, { ...RULE, disabled: false });
  await refused('POST', '/firewall/rule', {}, { ...RULE, disabled: undefined });
  await refused('PATCH', '/firewall/rule', {}, { id: 1, disabled: false, source: 'any' });
  await refused('PATCH', '/firewall/rule', {}, { id: 1, disabled: false, type: 'block' });
  await allowed('PATCH', '/firewall/rule', {}, { id: 1, disabled: false });
});

test('existing objects are only changed or deleted when they carry the prefix', async () => {
  await refused('DELETE', '/firewall/rule', { id: '0' });
  await refused('DELETE', '/firewall/rule', { id: '2' });
  await allowed('DELETE', '/firewall/rule', { id: '1' });
  await refused('PATCH', '/firewall/rule', {}, { id: 0, descr: 'uitest_takeover', disabled: true });
  await refused('PATCH', '/firewall/rule', {}, { id: 1, descr: 'no longer ours' });
  await refused('DELETE', '/firewall/alias', {}, { id: 0 });
  await allowed('DELETE', '/firewall/alias', {}, { id: 1 });
  await refused('DELETE', '/firewall/alias', { id: '1' }, { id: 0 });
  await refused('DELETE', '/firewall/alias');
  await refused('DELETE', '/firewall/alias', { id: '01' });
  await refused('PATCH', '/user', {}, { id: 0, descr: 'x' });
  await refused('DELETE', '/user', { username: 'admin' });
  await refused('DELETE', '/system/certificate', { refid: 'bbb' });
  await refused('DELETE', '/system/certificate', { id: 0 });
  await allowed('DELETE', '/system/certificate', { id: 1 });
});

test('signing requests are test certificates, and only made at their own address', async () => {
  const path = '/system/certificate/signing_request';
  await allowed('POST', path, {}, { descr: 'uitest_csr', dn_commonname: 'uitest.invalid' });
  await refused('POST', path, {}, { descr: 'office', dn_commonname: 'uitest_x' });
  await refused('PATCH', path, {}, { id: 1, descr: 'uitest_csr' });
  await refused('DELETE', path, { id: 1 });
  await refused('POST', `${path}/sign`, {}, { descr: 'uitest_csr' });
});

test('no package is ever installed or removed, whatever it is called', async () => {
  const listed = new WriteGuard({ readOnly: false, fetchList: async () => [{ id: 0, name: 'uitest_pkg', descr: 'uitest_pkg' }] });
  for (const name of ['pfSense-pkg-sudo', 'uitest_pkg']) {
    for (const path of ['/system/package', '/system/packages', '/system/package/', '/system/package/available']) {
      for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
        assert.match(await listed.refusal(method, path, { id: 0, name }, { name, descr: 'uitest_pkg' }), /never installs or removes/);
      }
    }
  }
  await allowed('GET', '/system/packages');
  await allowed('GET', '/system/package/available');
});

test('ids that repeat per parent need all matches to be test objects', async () => {
  await refused('DELETE', '/services/dhcp_server/static_mapping', { id: 0 });
  await refused('DELETE', '/services/dhcp_server/static_mapping', { id: 0, parent_id: 'lan' });
  await allowed('DELETE', '/services/dhcp_server/static_mapping', { id: 0, parent_id: 'opt1' });
  await refused('DELETE', '/services/dhcp_server/static_mapping', { id: 0, parent_id: 'opt1' }, { parent_id: 'lan' });
  await refused('POST', '/firewall/schedule/time_range', {}, { parent_id: 0 });
  await allowed('POST', '/firewall/schedule/time_range', {}, { parent_id: 1 });
});

test('only the real field names count as the mark', async () => {
  await refused('POST', '/firewall/rule', {}, { ...RULE, descr: 'x', description: 'uitest_x' });
  await refused('POST', '/user', {}, { username: 'uitest_user', name: 'someone' });
});

test('objects that could affect the firewall are refused even with the prefix', async () => {
  await refused('POST', '/user', {}, { name: 'uitest_user', priv: ['page-all'] });
  await refused('POST', '/user/group', {}, { name: 'uitest_group', member: [0] });
  await refused('POST', '/interface/bridge', {}, { descr: 'uitest_b', members: ['opt1', 'lan'] });
  await allowed('POST', '/interface/bridge', {}, { descr: 'uitest_b', members: ['opt1'] });
  await refused('POST', '/firewall/virtual_ip', {}, { descr: 'uitest_v', mode: 'ipalias' });
  await refused('POST', '/services/cron/job', {}, { command: '/sbin/reboot; uitest_' });
  await refused('POST', '/services/cron/job', {}, { command: '/usr/bin/true uitest_x; reboot' });
  await refused('POST', '/vpn/wireguard/peer', {}, { descr: 'uitest_p', tun: 'tun_wg0' });
  await allowed('POST', '/vpn/wireguard/peer', {}, { descr: 'uitest_p', tun: 'tun_wg1' });
  await refused('POST', '/services/dns_resolver/host_override', {}, { descr: 'uitest_h', domain: 'example.com' });
  await refused('POST', '/firewall/nat/port_forward', {}, { descr: 'uitest_f' });
  const client = { description: 'uitest_c', disable: true, server_addr: '192.0.2.80' };
  await allowed('POST', '/vpn/openvpn/client', {}, client);
  await refused('POST', '/vpn/openvpn/client', {}, { ...client, disable: false });
  await refused('POST', '/vpn/openvpn/client', {}, { ...client, server_addr: 'vpn.example.com' });
  await allowed('POST', '/system/certificate_authority', {}, { descr: 'uitest_ca', crt: 'x' });
  await refused('POST', '/system/certificate_authority', {}, { descr: 'uitest_ca', crt: 'x', trust: true });
});

test('gateways and static routes stay disabled and inside the documentation networks', async () => {
  const gateway = { name: 'uitest_gw2', disabled: true, gateway: '192.0.2.9' };
  await allowed('POST', '/routing/gateway', {}, gateway);
  await refused('POST', '/routing/gateway', {}, { ...gateway, disabled: false });
  await refused('POST', '/routing/gateway', {}, { ...gateway, gateway: '10.0.0.1' });
  await refused('POST', '/routing/gateway', {}, { ...gateway, gateway: 'dynamic' });
  await refused('POST', '/routing/gateway', {}, { ...gateway, monitor: '1.1.1.1' });
  await refused('PATCH', '/routing/gateway', {}, { id: 1, disabled: false });
  await refused('PATCH', '/routing/gateway', {}, { id: 0, descr: 'x' });
  await refused('DELETE', '/routing/gateway', {}, { id: 0 });
  await allowed('DELETE', '/routing/gateway', {}, { id: 1 });
  await refused('PATCH', '/routing/gateway/default', {}, { defaultgw4: 'uitest_gw' });

  const route = { descr: 'uitest_r', disabled: true, network: '198.51.100.0/24', gateway: 'uitest_gw' };
  await allowed('POST', '/routing/static_route', {}, route);
  await refused('POST', '/routing/static_route', {}, { ...route, disabled: undefined });
  await refused('POST', '/routing/static_route', {}, { ...route, network: '198.51.100.0/8' });
  await refused('POST', '/routing/static_route', {}, { ...route, network: '0.0.0.0/0' });
  await refused('POST', '/routing/static_route', {}, { ...route, gateway: 'WAN_GW' });
  await refused('DELETE', '/routing/static_route', {}, { id: 0 });
  await allowed('PATCH', '/routing/static_route', {}, { id: 1, descr: 'uitest_route edited' });
  await allowed('POST', '/routing/apply');
});

test('a gateway group only holds disabled test gateways', async () => {
  const member = { gateway: 'uitest_gw', tier: 1, virtual_ip: 'address' };
  const group = { name: 'uitest_group2', trigger: 'down', priorities: [member] };
  const refusedMembers = async (priorities) => {
    await refused('POST', '/routing/gateway/group', {}, { ...group, priorities });
    await refused('PATCH', '/routing/gateway/group', {}, { id: 1, priorities });
  };
  await allowed('POST', '/routing/gateway/group', {}, group);
  await allowed('PATCH', '/routing/gateway/group', {}, { id: 1, trigger: 'downloss', priorities: [{ ...member, tier: 2 }] });
  await allowed('PATCH', '/routing/gateway/group', {}, { id: 1, descr: 'x' });
  await allowed('DELETE', '/routing/gateway/group', {}, { id: 1 });
  await refusedMembers([{ ...member, gateway: 'WAN_GW' }]);
  await refusedMembers([member, { ...member, gateway: 'WAN_GW', tier: 2 }]);
  await refusedMembers([{ ...member, gateway: 'uitest_on' }]);
  await refusedMembers([{ ...member, gateway: 'uitest_missing' }]);
  await refusedMembers([{ ...member, virtual_ip: '65a0b1c2d3e4f' }]);
  await refusedMembers([]);
  await refused('POST', '/routing/gateway/group', {}, { ...group, priorities: undefined });
  await refused('POST', '/routing/gateway/group', {}, { ...group, name: 'FAILOVER2' });
  await refused('PATCH', '/routing/gateway/group', {}, { id: 0, descr: 'x' });
  await refused('DELETE', '/routing/gateway/group', {}, { id: 0 });
  await refused('POST', '/routing/gateway/group/priority', {}, { parent_id: 1, ...member });
});

test('an IPsec phase 2 stays disabled and under a disabled test phase 1', async () => {
  const phase2 = { descr: 'uitest_phase2', ikeid: 2, disabled: true };
  await allowed('POST', '/vpn/ipsec/phase2', {}, phase2);
  await refused('POST', '/vpn/ipsec/phase2', {}, { ...phase2, disabled: false });
  await refused('POST', '/vpn/ipsec/phase2', {}, { ...phase2, ikeid: 1 });
  await refused('POST', '/vpn/ipsec/phase2', {}, { ...phase2, ikeid: 3 });
  await refused('POST', '/vpn/ipsec/phase2', {}, { ...phase2, ikeid: 9 });
  await allowed('PATCH', '/vpn/ipsec/phase2', {}, { id: 1, lifetime: 1800 });
  await refused('PATCH', '/vpn/ipsec/phase2', {}, { id: 1, ikeid: 1 });
  await refused('PATCH', '/vpn/ipsec/phase2', {}, { id: 0, lifetime: 1800 });
  await allowed('DELETE', '/vpn/ipsec/phase2', { id: 1 });
  await refused('DELETE', '/vpn/ipsec/phase2', { id: 0 });
});

test('a read-only run lets nothing but reads through', async () => {
  const strict = new WriteGuard({ readOnly: true, fetchList: async () => [] });
  assert.ok(await strict.refusal('POST', '/firewall/rule', {}, RULE));
  assert.ok(await strict.refusal('POST', '/firewall/apply'));
  assert.equal(await strict.refusal('GET', '/firewall/rules'), undefined);
});
