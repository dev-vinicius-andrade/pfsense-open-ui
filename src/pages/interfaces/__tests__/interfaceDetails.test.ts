import { describe, it, expect } from 'vitest';
import type { Gateway, InterfaceStatus } from '@/api/modules/status';
import {
  MISSING,
  PROTECTED_DELETE_REASON,
  deleteBlockedReason,
  deleteConfirmMessage,
  findGateway,
  findStatusRow,
  formatBytes,
  formatLatency,
  linkMedia,
  linkState,
} from '../interfaceDetails';

const gw = (name: string, extra: Partial<Gateway> = {}): Gateway => ({
  name, address: '', status: 'online', latency: 10, loss: 0, monitor: '', description: name, ...extra,
});
const row = (id: string, descr: string, extra: Partial<InterfaceStatus> = {}): InterfaceStatus => ({
  id, descr, status: 'up', ipaddr: '', macaddr: '', mtu: 1500, in_bytes: 0, out_bytes: 0, in_packets: 0, out_packets: 0, ...extra,
});

describe('formatBytes', () => {
  it('formats 1024-based units', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(1_245_678_900)).toBe('1.2 GB');
  });
  it('renders missing or invalid values as a dash', () => {
    for (const v of [undefined, null, NaN, -1, Infinity, '12']) expect(formatBytes(v)).toBe(MISSING);
  });
});

describe('formatLatency', () => {
  it('formats ms and dashes invalid values', () => {
    expect(formatLatency(12.44)).toBe('12.4 ms');
    expect(formatLatency(undefined)).toBe(MISSING);
    expect(formatLatency(NaN)).toBe(MISSING);
  });
});

describe('linkState', () => {
  it('maps API statuses', () => {
    expect(linkState('up')).toEqual({ kind: 'up', label: 'Up' });
    expect(linkState('down')).toEqual({ kind: 'down', label: 'Down' });
    expect(linkState('no carrier')).toEqual({ kind: 'down', label: 'No carrier' });
    expect(linkState(undefined).kind).toBe('unknown');
  });
});

describe('deleteBlockedReason', () => {
  it('protects wan and lan by id or description, any case', () => {
    expect(deleteBlockedReason({ id: 'wan', descr: 'Internet' })).toBe(PROTECTED_DELETE_REASON);
    expect(deleteBlockedReason({ id: 'LAN', descr: '' })).toBe(PROTECTED_DELETE_REASON);
    expect(deleteBlockedReason({ id: 'opt5', descr: 'WAN' })).toBe(PROTECTED_DELETE_REASON);
  });
  it('allows other interfaces', () => {
    expect(deleteBlockedReason({ id: 'opt1', descr: 'DMZ' })).toBeNull();
  });
});

describe('deleteConfirmMessage', () => {
  it('names the interface and its assigned device', () => {
    const msg = deleteConfirmMessage({ id: 'opt1', descr: 'DMZ', if: 'em2' });
    expect(msg).toContain('"DMZ" (opt1)');
    expect(msg).toContain('Assigned: em2');
  });
  it('falls back to a dash when the device is unknown', () => {
    expect(deleteConfirmMessage({ id: 'opt1', descr: '', if: '' })).toContain(`Assigned: ${MISSING}`);
  });
});

describe('findStatusRow', () => {
  it('matches by id, then by description (real API ids are indexes)', () => {
    const rows = [row('0', 'WAN'), row('lan', 'LAN')];
    expect(findStatusRow({ id: 'lan', descr: 'LAN' }, rows)?.id).toBe('lan');
    expect(findStatusRow({ id: 'wan', descr: 'WAN' }, rows)?.id).toBe('0');
    expect(findStatusRow({ id: 'opt9', descr: 'X' }, rows)).toBeUndefined();
    expect(findStatusRow({ id: 'wan', descr: 'WAN' }, undefined)).toBeUndefined();
  });
});

describe('findGateway', () => {
  const gws = [gw('WAN_GWv6'), gw('WAN_GW'), gw('OTHER')];
  it('prefers the configured gateway name', () => {
    expect(findGateway({ id: 'wan', descr: 'WAN', ipv4_gateway: 'OTHER' }, gws)?.name).toBe('OTHER');
  });
  it('falls back to the <IFACE>_ naming convention, IPv4 first', () => {
    expect(findGateway({ id: 'wan', descr: 'WAN' }, gws)?.name).toBe('WAN_GW');
  });
  it('returns undefined without a match or data', () => {
    expect(findGateway({ id: 'opt1', descr: 'DMZ' }, gws)).toBeUndefined();
    expect(findGateway({ id: 'wan', descr: 'WAN' }, undefined)).toBeUndefined();
  });
});

describe('linkMedia', () => {
  it('uses status media, then speed, then configured speed/duplex, then a dash', () => {
    expect(linkMedia({}, row('wan', 'WAN', { media: '1000baseT' }))).toBe('1000baseT');
    expect(linkMedia({}, row('wan', 'WAN', { speed: '10G' }))).toBe('10G');
    expect(linkMedia({ speed_duplex: 'autoselect' }, undefined)).toBe('autoselect');
    expect(linkMedia({}, undefined)).toBe(MISSING);
  });
});
