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
