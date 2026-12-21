import { describe, it, expect } from 'vitest';
import {
  normalizeInterfaceCounters,
  normalizeLogEntries,
  normalizeGateway,
  normalizeFirewallState,
} from '../modules/monitoring';

describe('monitoring: real REST API v2 shapes', () => {
  it('keys interface counters by name', () => {
    const c = normalizeInterfaceCounters([
      { name: 'wan', status: 'up', inbytes: 10, outbytes: 20, inpkts: 1, outpkts: 2, inerrs: 0, outerrs: 0, mtu: '1500' },
    ]);
    expect(c.wan).toMatchObject({ 'in-bytes': 10, 'out-bytes': 20, status: 'up', mtu: 1500 });
  });

  it('keeps the demo keyed shape as is', () => {
    const demo = { wan: { name: 'wan', status: 'up' } };
    expect(normalizeInterfaceCounters(demo)).toBe(demo);
  });

  it('parses syslog text lines, oldest first', () => {
    const logs = normalizeLogEntries(
      [
        { id: 0, text: 'Dec 21 18:43:39 pfSense filterlog[36882]: 1,8,,block,in' },
        { id: 1, text: 'Dec 21 18:42:58 pfSense check_reload_status[526]: Syncing firewall' },
      ],
      'system',
    );
    expect(logs[0]).toMatchObject({ timestamp: expect.stringMatching(/^\d{4}-12-21T18:42:58/), source: 'check_reload_status', message: 'Syncing firewall' });
    expect(logs[1].severity).toBe('warning');
  });

  it('maps gateway fields', () => {
    expect(
      normalizeGateway({ name: 'WAN_DHCP', srcip: '10.50.0.70', monitorip: '10.50.0.1', delay: 0.36, loss: 0, status: 'online' }),
    ).toMatchObject({ address: '10.50.0.70', monitor: '10.50.0.1', latency: 0.36, status: 'online' });
  });

  it('splits state endpoints into host and port', () => {
    expect(
      normalizeFirewallState({ id: 0, protocol: 'udp', source: '10.50.0.1:5353', destination: '224.0.0.251:5353', state: 'X', age: '00:01', expires_in: '00:30' }),
    ).toMatchObject({ source: '10.50.0.1', 'source-port': '5353', destination: '224.0.0.251', 'dest-port': '5353', expiry: '00:30' });
  });
});
