import { describe, expect, it } from 'vitest';
import { normalizeGateway } from '../modules/status';
import { normalizeGateway as normalizeMonitoringGateway } from '../modules/monitoring';
import { evaluateHealth } from '@/health/evaluateHealth';

/** What `return_gateways_status()` gives on the appliance. */
const row = (status: string | null, substatus: string | null) => ({
  name: 'WAN_DHCP', srcip: '203.0.113.2', monitorip: '203.0.113.1', delay: 3.2, stddev: 0.1, loss: 0, status, substatus,
});

describe('gateway status', () => {
  it.each([
    ['online', 'none', 'online', 'online'],
    ['online', '', 'online', 'online'],
    ['down', 'highloss', 'offline', 'offline'],
    ['down', 'force_down', 'offline', 'offline'],
    ['online', 'force_down', 'offline', 'offline'],
    ['online', 'delay', 'warning', 'latency'],
    ['online', 'highdelay', 'warning', 'latency'],
    ['online', 'loss', 'warning', 'lossy'],
    [null, null, 'unknown', 'unknown'],
  ])('%s/%s is %s on the dashboard and %s in monitoring', (status, substatus, dashboard, monitoring) => {
    expect(normalizeGateway(row(status, substatus)).status).toBe(dashboard);
    expect(normalizeMonitoringGateway(row(status, substatus)).status).toBe(monitoring);
  });

  it('a gateway that is down makes the health verdict critical', () => {
    const health = evaluateHealth({ gateways: [normalizeGateway(row('down', 'highloss'))] });
    expect(health.level).toBe('critical');
    expect(evaluateHealth({ gateways: [normalizeGateway(row('online', 'loss'))] }).level).toBe('warning');
  });
});
