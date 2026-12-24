import { describe, it, expect, vi, beforeEach } from 'vitest';

const get = vi.fn();
const post = vi.fn();
const patch = vi.fn();
const del = vi.fn();
vi.mock('@/api/client', () => ({
  get: (...a: unknown[]) => get(...a),
  post: (...a: unknown[]) => post(...a),
  patch: (...a: unknown[]) => patch(...a),
  del: (...a: unknown[]) => del(...a),
  put: vi.fn(),
}));
vi.mock('../client', () => ({
  get: (...a: unknown[]) => get(...a),
  post: (...a: unknown[]) => post(...a),
  patch: (...a: unknown[]) => patch(...a),
  del: (...a: unknown[]) => del(...a),
  put: vi.fn(),
}));

import {
  createUser, updateUser, deleteUser, deleteUserGroup, updateUserGroup, deleteTunable,
  normalizeSystemDns, toWireSystemDns, normalizeTunable,
} from '../modules/system';
import {
  normalizeDnsResolverSettings, toWireDnsResolverSettings, normalizeNtpSettings, toWireNtpSettings,
  normalizeSshSettings, toWireSshSettings, normalizeDnsHostOverride, toWireDnsHostOverride,
} from '../modules/services';
import { toWireFirewallRule } from '../modules/firewall';
import { normalizePortForward, toWirePortForward, toWireOutboundNatMapping, toWireOneToOneNatMapping } from '../modules/nat';

beforeEach(() => {
  [get, post, patch, del].forEach((m) => m.mockReset());
});

describe('name-keyed objects are addressed by id on the real API', () => {
  it('deletes and updates a user by looked-up id, creating it with `name`', async () => {
    get.mockResolvedValue({ data: [{ id: 0, name: 'admin' }, { id: 1, name: 'bob' }] });
    await deleteUser('bob');
    expect(del).toHaveBeenCalledWith('/user', { params: { id: 1 } });
    await updateUser('bob', { full_name: 'Bob', privileges: ['x'] });
    expect(patch).toHaveBeenCalledWith('/user', expect.objectContaining({ id: 1, descr: 'Bob', priv: ['x'] }));
    await createUser({ username: 'amy', full_name: 'Amy', scope: 'local' });
    const sent = post.mock.calls[0][1] as Record<string, unknown>;
    expect(sent).toMatchObject({ name: 'amy', descr: 'Amy' });
    expect(sent.scope).toBeUndefined();
  });

  it('falls back to the name-keyed request when the list has no ids (mock API)', async () => {
    get.mockResolvedValue({ data: [{ username: 'bob' }] });
    await deleteUser('bob');
    expect(del).toHaveBeenCalledWith('/user', { params: { username: 'bob' } });
  });

  it('groups and tunables', async () => {
    get.mockResolvedValue({ data: [{ id: 2, name: 'ops', tunable: 'net.x' }] });
    await deleteUserGroup('ops');
    expect(del).toHaveBeenCalledWith('/user/group', { params: { id: 2 } });
    await updateUserGroup('ops', { members: ['a'] });
    expect(patch).toHaveBeenCalledWith('/user/group', expect.objectContaining({ id: 2, member: ['a'] }));
    await deleteTunable('net.x');
    expect(del).toHaveBeenCalledWith('/system/tunable', { params: { id: 2 } });
    expect(normalizeTunable({ tunable: 'net.x', value: '1', descr: 'd' })).toMatchObject({ name: 'net.x', description: 'd' });
  });
});

describe('settings objects', () => {
  it('system DNS', () => {
    expect(normalizeSystemDns({ dnsserver: ['1.1.1.1'], dnsallowoverride: true, dnslocalhost: 'remote' })).toEqual({
      dns_servers: ['1.1.1.1'], dns_allow_override: true, dns_gateway_override: true,
    });
    expect(normalizeSystemDns({ dnsserver: null, dnslocalhost: 'local' }).dns_servers).toEqual([]);
    expect(toWireSystemDns({ dns_gateway_override: false, dns_servers: ['8.8.8.8'] })).toMatchObject({
      dnslocalhost: null, dnsserver: ['8.8.8.8'],
    });
  });

  it('resolver, NTP and SSH', () => {
    expect(normalizeDnsResolverSettings({ enable: true, port: '53', dnssec: true, active_interface: ['wan'], strictout: false })).toMatchObject({
      port: 53, enable_dnssec: true, network_interfaces: ['wan'],
    });
    expect(toWireDnsResolverSettings({ enable_dnssec: false })).toMatchObject({ dnssec: false });
    expect(normalizeNtpSettings({ enable: true, orphan: 12, logpeer: true, interface: null })).toMatchObject({
      orphan_stratum: 12, log_peer: true, interfaces: [],
    });
    expect(toWireNtpSettings({ log_peer: true, orphan_stratum: 10 })).toMatchObject({ logpeer: true, orphan: 10 });
    expect(normalizeSshSettings({ enable: true, port: '22', sshdkeyonly: null, sshdagentforwarding: true })).toMatchObject({
      port: 22, auth_method: 'password_or_key', permit_agent_forwarding: true,
    });
    expect(toWireSshSettings({ auth_method: 'password_or_key' }).sshdkeyonly).toBeNull();
    expect(toWireSshSettings({ auth_method: 'key' }).sshdkeyonly).toBe('enabled');
  });
});

describe('overrides and NAT', () => {
  it('host overrides', () => {
    expect(normalizeDnsHostOverride({ host: 'h', domain: 'd', ip: ['10.0.0.1'], descr: 'x' })).toMatchObject({
      ip_address: '10.0.0.1', description: 'x',
    });
    expect(toWireDnsHostOverride({ host: 'h', domain: 'd', ip_address: '10.0.0.1', description: 'x' })).toMatchObject({ ip: ['10.0.0.1'], descr: 'x' });
  });

  it('port forward, outbound and 1:1', () => {
    expect(normalizePortForward({ destination_port: '8080', natreflection: null })).toMatchObject({
      destport: '8080', natreflection: 'default',
    });
    const pf = toWirePortForward({ destport: '80', natreflection: 'default' });
    expect(pf).toMatchObject({ destination_port: '80' });
    expect(pf.natreflection).toBeUndefined();
    expect(toWireOutboundNatMapping({ protocol: 'any', staticnatport: true })).toMatchObject({ protocol: null, static_nat_port: true });
    expect(toWireOneToOneNatMapping({ natreflection: 'default' }).natreflection).toBeUndefined();
    expect(toWireOneToOneNatMapping({ natreflection: 'enable' }).natreflection).toBe('enable');
  });

  it('drops blank optional fields the real API rejects', () => {
    const pf = toWirePortForward({ source: 'any', sourceport: '', destport: '80' });
    expect('source_port' in pf).toBe(false);
    expect(pf.destination_port).toBe('80');
    const rule = toWireFirewallRule({ source_port: '', destination_port: '', description: 'x' });
    expect(rule.source_port).toBeNull();
    expect(rule.destination_port).toBeNull();
  });
});
