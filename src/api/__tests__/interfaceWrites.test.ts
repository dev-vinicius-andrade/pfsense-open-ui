import { describe, it, expect, vi, beforeEach } from 'vitest';

const get = vi.fn();
const post = vi.fn();
const patch = vi.fn();
const del = vi.fn();
vi.mock('../client', () => ({
  get: (...a: unknown[]) => get(...a),
  post: (...a: unknown[]) => post(...a),
  patch: (...a: unknown[]) => patch(...a),
  del: (...a: unknown[]) => del(...a),
  put: vi.fn(),
}));

import {
  normalizeVlan, toWireVlan, createVlan, updateVlan, deleteVlan, fetchVlans,
  normalizeBridge, toWireBridge, createBridge, updateBridge, deleteBridge,
  fetchAvailableInterfaces,
  normalizeLagg, toWireLagg, createLagg, updateLagg, deleteLagg,
  normalizeGre, toWireGre, createGre, updateGre, deleteGre,
  normalizeInterfaceGroup, createInterfaceGroup, updateInterfaceGroup, deleteInterfaceGroup,
} from '../modules/interfaces';
import {
  normalizeVirtualIp, toWireVirtualIp, createVirtualIp, updateVirtualIp, deleteVirtualIp,
} from '../modules/nat';

beforeEach(() => [get, post, patch, del].forEach((m) => m.mockReset()));

describe('VLANs', () => {
  it('normalizes the real shape (numeric id, null pcp, empty descr)', () => {
    expect(normalizeVlan({ id: 1, if: 'vtnet0', tag: 20, pcp: null, descr: '', vlanif: 'vtnet0.20' }))
      .toEqual({ id: '1', if: 'vtnet0', tag: 20, pcp: undefined, descr: undefined });
  });
  it('omits empty optionals on the wire', () => {
    expect(toWireVlan({ if: 'vtnet0', tag: 20, pcp: undefined, descr: '' })).toEqual({ if: 'vtnet0', tag: 20 });
    expect(toWireVlan({ if: 'vtnet0', tag: 20, pcp: 0, descr: 'x' })).toEqual({ if: 'vtnet0', tag: 20, pcp: 0, descr: 'x' });
  });
  it('creates, updates and deletes through the singular endpoint by array index', async () => {
    await createVlan({ if: 'vtnet0', tag: 20 });
    expect(post).toHaveBeenCalledWith('/interface/vlan', { if: 'vtnet0', tag: 20 });
    await updateVlan('2', { if: 'vtnet0', tag: 30 });
    expect(patch).toHaveBeenCalledWith('/interface/vlan', { id: 2, if: 'vtnet0', tag: 30, pcp: null, descr: '' });
    await deleteVlan('2');
    expect(del).toHaveBeenCalledWith('/interface/vlan', { params: { id: 2 } });
  });
  it('lists through the normalizer', async () => {
    get.mockResolvedValue({ data: [{ id: 0, if: 'vtnet0', tag: 5 }] });
    expect((await fetchVlans())[0].id).toBe('0');
  });
});

describe('Bridges', () => {
  it('turns the real stp member list into a boolean', () => {
    expect(normalizeBridge({ id: 0, members: ['lan'], stp: ['lan'] }).stp).toBe(true);
    expect(normalizeBridge({ id: 0, members: ['lan'], stp: [] }).stp).toBe(false);
    expect(normalizeBridge({ id: 0, members: ['lan'] }).stp).toBe(false);
  });
  it('sends stp as the member list and omits empty optionals', () => {
    expect(toWireBridge({ members: ['lan', 'opt1'], descr: '', stp: true })).toEqual({ members: ['lan', 'opt1'], stp: ['lan', 'opt1'] });
    expect(toWireBridge({ members: ['lan'], descr: 'b', stp: false })).toEqual({ members: ['lan'], stp: [], descr: 'b' });
  });
  it('uses the singular endpoint with an index id', async () => {
    await createBridge({ members: ['lan'], stp: false });
    expect(post).toHaveBeenCalledWith('/interface/bridge', { members: ['lan'], stp: [] });
    await updateBridge('1', { members: ['lan'], stp: false });
    expect(patch).toHaveBeenCalledWith('/interface/bridge', { id: 1, members: ['lan'], stp: [], descr: '' });
    await deleteBridge('1');
    expect(del).toHaveBeenCalledWith('/interface/bridge', { params: { id: 1 } });
  });
});

describe('available interfaces', () => {
  it('reads the names of the API model', async () => {
    get.mockResolvedValue({ data: [{ id: 'em0', if: 'em0', mac: '52:54:00:00:00:01', dmesg: 'Intel', in_use_by: 'wan' }, { if: 'lagg0', mac: null, dmesg: '', in_use_by: null }] });
    expect(await fetchAvailableInterfaces()).toEqual([
      { port: 'em0', macaddr: '52:54:00:00:00:01', inUseBy: 'wan' }, { port: 'lagg0', macaddr: undefined, inUseBy: undefined },
    ]);
  });
});

describe('LAGGs', () => {
  it('normalizes the real shape', () => {
    expect(normalizeLagg({ id: 0, laggif: 'lagg0', descr: '', members: ['em4'], proto: 'failover', lacptimeout: null, lagghash: null, failovermaster: 'auto' }))
      .toEqual({ id: '0', laggif: 'lagg0', descr: undefined, members: ['em4'], proto: 'failover', lacptimeout: undefined, lagghash: undefined, failovermaster: 'auto' });
  });
  it('sends only the settings of the protocol', () => {
    const all = { members: ['em4', 'em5'], descr: 'x', lacptimeout: 'fast' as const, lagghash: 'l2' as const, failovermaster: 'em5' };
    const rest = { members: ['em4', 'em5'], descr: 'x' };
    expect(toWireLagg({ ...all, proto: 'lacp' })).toEqual({ ...rest, proto: 'lacp', lacptimeout: 'fast', lagghash: 'l2' });
    expect(toWireLagg({ ...all, proto: 'loadbalance' })).toEqual({ ...rest, proto: 'loadbalance', lagghash: 'l2' });
    expect(toWireLagg({ ...all, proto: 'failover' })).toEqual({ ...rest, proto: 'failover', failovermaster: 'em5' });
    expect(toWireLagg({ ...all, proto: 'roundrobin' })).toEqual({ ...rest, proto: 'roundrobin' });
  });
  it('uses the singular endpoint with an index id', async () => {
    await createLagg({ members: ['em4'], proto: 'none' });
    expect(post).toHaveBeenCalledWith('/interface/lagg', { members: ['em4'], proto: 'none', descr: '' });
    await updateLagg('1', { members: ['em4'], proto: 'none' });
    expect(patch).toHaveBeenCalledWith('/interface/lagg', { id: 1, members: ['em4'], proto: 'none', descr: '' });
    await deleteLagg('1');
    expect(del).toHaveBeenCalledWith('/interface/lagg', { params: { id: 1 } });
  });
});

describe('GRE tunnels', () => {
  const v4 = { if: 'opt1', remote_addr: '198.51.100.9', add_static_route: false, tunnel_local_addr: '10.9.0.1', tunnel_remote_addr: '10.9.0.2', tunnel_remote_net: 30 };
  it('normalizes what the stock GUI stores for an unused family', () => {
    expect(normalizeGre({ ...v4, id: 0, greif: 'gre0', descr: 'x', tunnel_local_addr6: '', tunnel_remote_addr6: '', tunnel_remote_net6: 128 }))
      .toEqual({ ...v4, id: '0', greif: 'gre0', descr: 'x', tunnel_local_addr6: undefined, tunnel_remote_addr6: undefined, tunnel_remote_net6: 128 });
  });
  it('sends an unused family as null and nothing else of it', () => {
    expect(toWireGre({ ...v4, tunnel_local_addr6: '', tunnel_remote_addr6: '', tunnel_remote_net6: 128 })).toEqual({ ...v4, descr: '', tunnel_local_addr6: null });
  });
  it('uses the singular endpoint with an index id', async () => {
    await createGre(v4);
    expect(post).toHaveBeenCalledWith('/interface/gre', expect.objectContaining(v4));
    await updateGre('2', v4);
    expect(patch).toHaveBeenCalledWith('/interface/gre', expect.objectContaining({ id: 2, tunnel_local_addr6: null }));
    await deleteGre('2');
    expect(del).toHaveBeenCalledWith('/interface/gre', { params: { id: 2 } });
  });
});

describe('Interface groups', () => {
  it('reads the name from ifname, and never sends it on a change', async () => {
    expect(normalizeInterfaceGroup({ id: 0, ifname: 'Trusted', members: ['lan'], descr: '' })).toEqual({ id: '0', ifname: 'Trusted', members: ['lan'], descr: undefined });
    await createInterfaceGroup({ ifname: 'Guests', members: [] });
    expect(post).toHaveBeenCalledWith('/interface/group', { ifname: 'Guests', members: [], descr: '' });
    await updateInterfaceGroup('1', { members: ['opt1'], descr: 'y' });
    expect(patch).toHaveBeenCalledWith('/interface/group', { id: 1, members: ['opt1'], descr: 'y' });
    await deleteInterfaceGroup('1');
    expect(del).toHaveBeenCalledWith('/interface/group', { params: { id: 1 } });
  });
});

describe('Virtual IPs', () => {
  it('normalizes with defaults', () => {
    const v = normalizeVirtualIp({ id: 3, mode: 'carp', interface: 'wan', subnet: '10.0.0.5', subnet_bits: '24', vhid: 2 });
    expect(v).toMatchObject({ id: 3, mode: 'carp', subnet_bits: 24, vhid: 2, noexpand: false, type: 'single' });
  });
  it('sends CARP fields only for carp', () => {
    const base = { interface: 'wan', subnet: '10.0.0.5', subnet_bits: 32, descr: '', vhid: 1, advbase: 1, advskew: 0, password: 'pw' };
    expect(toWireVirtualIp({ ...base, mode: 'ipalias' })).toEqual({ mode: 'ipalias', interface: 'wan', subnet: '10.0.0.5', subnet_bits: 32 });
    expect(toWireVirtualIp({ ...base, mode: 'carp' })).toMatchObject({ vhid: 1, advbase: 1, advskew: 0, password: 'pw' });
  });
  it('uses the singular endpoint', async () => {
    const v = { mode: 'ipalias' as const, interface: 'wan', subnet: '10.0.0.5', subnet_bits: 32, descr: '' };
    await createVirtualIp(v);
    expect(post).toHaveBeenCalledWith('/firewall/virtual_ip', { mode: 'ipalias', interface: 'wan', subnet: '10.0.0.5', subnet_bits: 32 });
    await updateVirtualIp(4, v);
    expect(patch).toHaveBeenCalledWith('/firewall/virtual_ip', expect.objectContaining({ id: 4, descr: '' }));
    await deleteVirtualIp(4);
    expect(del).toHaveBeenCalledWith('/firewall/virtual_ip', { params: { id: 4 } });
  });
});
