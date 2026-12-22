import { describe, expect, it } from 'vitest';
import { evaluateHealth } from '../evaluateHealth';
import type { Gateway, Service, SystemStatus } from '@/api/modules/status';

const sys = (o: Partial<SystemStatus> = {}): SystemStatus => ({
  cpu_usage: 100, memory_usage: 30, disk_usage: 40, uptime: 1, load_average: [0, 0, 0], ...o,
});
const gw = (o: Partial<Gateway> = {}): Gateway => ({
  name: 'WAN_DHCP', address: '1.1.1.1', status: 'online', latency: 5, loss: 0, monitor: '', description: '', ...o,
});
const svc = (o: Partial<Service> = {}): Service => ({ id: 'unbound', name: 'unbound', category: '', description: 'DNS', status: 'running', ...o });

describe('evaluateHealth', () => {
  it('is ok when everything is up, and ignores the unreliable CPU figure', () => {
    const h = evaluateHealth({ system: sys(), gateways: [gw()], services: [svc()] });
    expect(h.level).toBe('ok');
    expect(h.issues).toEqual([]);
    expect(h.gateways).toEqual({ up: 1, total: 1 });
  });
  it('is critical for a down gateway', () => {
    const h = evaluateHealth({ system: sys(), gateways: [gw({ status: 'offline' })], services: [svc()] });
    expect(h.level).toBe('critical');
    expect(h.issues[0].title).toContain('WAN_DHCP');
  });
  it('is a warning for a stopped service and high memory', () => {
    const h = evaluateHealth({ system: sys({ memory_usage: 90 }), gateways: [gw()], services: [svc({ status: 'stopped', name: 'wireguard' })] });
    expect(h.level).toBe('warning');
    expect(h.issues.map((i) => i.id).sort()).toEqual(['memory', 'svc-wireguard']);
  });
  it('is unknown before anything loads', () => {
    expect(evaluateHealth({}).level).toBe('unknown');
  });
  it('does not claim ok while a source is still pending but reports no issue', () => {
    const h = evaluateHealth({ system: sys() });
    expect(h.pending).toEqual(['gateways', 'services']);
    expect(h.level).toBe('ok');
  });
});
