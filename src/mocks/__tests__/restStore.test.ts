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
  it.each(['restStore.ts', 'restSeed.ts'])('%s is the same file in docker/mock-api', (name) => {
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

  it('reports pending changes until they are applied', () => {
    const s = store();
    s.handle('DELETE', '/firewall/virtual_ip', { id: 1 });
    expect(s.handle('GET', '/firewall/virtual_ip/apply')!.body.data).toEqual({ applied: false });
    s.handle('POST', '/firewall/virtual_ip/apply');
    expect(s.handle('GET', '/firewall/virtual_ip/apply')!.body.data).toEqual({ applied: true });
  });
});
