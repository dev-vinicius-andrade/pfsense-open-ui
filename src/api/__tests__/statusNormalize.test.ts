import { describe, it, expect } from 'vitest';
import {
  parseUptime,
  normalizeSystemStatus,
  normalizeGateway,
  normalizeInterface,
  normalizeService,
} from '../modules/status';

describe('status normalizers (real pfSense REST API v2 payloads)', () => {
  it('parses the uptime string into seconds', () => {
    expect(parseUptime('00 Hour 54 Minutes 56 Seconds')).toBe(3296);
    expect(parseUptime('01 Day 02 Hours 03 Minutes 04 Seconds')).toBe(93784);
    expect(parseUptime(1232000)).toBe(1232000);
  });

  it('maps system status fields', () => {
    const s = normalizeSystemStatus({
      uptime: '00 Hour 01 Minutes 00 Seconds',
      cpu_usage: 22.5,
      mem_usage: 12,
      disk_usage: 8,
      cpu_load_avg: [0.45, 0.27, 0.32],
      temp_c: null,
    });
    expect(s).toMatchObject({ cpu_usage: 22.5, memory_usage: 12, disk_usage: 8, uptime: 60 });
    expect(s.load_average).toEqual([0.45, 0.27, 0.32]);
    expect(s.temp).toBeUndefined();
  });

  it('keeps the mock/UI shape working', () => {
    const s = normalizeSystemStatus({ uptime: 100, memory_usage: 40, load_average: [1, 2, 3] });
    expect(s).toMatchObject({ memory_usage: 40, uptime: 100, load_average: [1, 2, 3] });
  });

  it('maps gateways, interfaces and services', () => {
    expect(
      normalizeGateway({ name: 'WAN_DHCP6', srcip: 'fe80::1', monitorip: 'fe80::2', delay: 0.45, loss: 0, status: 'online' }),
    ).toMatchObject({ address: 'fe80::1', monitor: 'fe80::2', latency: 0.45, status: 'online' });
    expect(
      normalizeInterface({ name: 'wan', descr: 'WAN', mtu: '1500', status: 'up', inbytes: 5, outbytes: 6, inpkts: 7, outpkts: 8 }),
    ).toMatchObject({ id: 'wan', mtu: 1500, in_bytes: 5, out_bytes: 6, in_packets: 7, out_packets: 8 });
    expect(normalizeService({ name: 'unbound', description: 'DNS Resolver', status: true })).toMatchObject({
      status: 'running',
    });
    expect(normalizeService({ name: 'ntpd', status: false }).status).toBe('stopped');
  });
});

import { normalizeUser } from '../modules/system';

describe('normalizeUser', () => {
  it('maps the real API user and never leaves arrays undefined', () => {
    expect(
      normalizeUser({ id: 0, name: 'admin', uid: 0, scope: 'system', priv: ['user-shell-access'], disabled: false, descr: 'System Administrator' }),
    ).toMatchObject({ username: 'admin', full_name: 'System Administrator', privileges: ['user-shell-access'], groups: [] });
  });
});
