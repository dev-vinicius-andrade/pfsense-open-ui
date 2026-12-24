import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FirewallRuleCreateInput } from '../modules/firewall';

/** Runs the API module against the demo store, which validates like the real REST API (see `src/mocks/restStore.ts`). */
async function load() {
  vi.stubEnv('VITE_DEMO_MODE', 'true');
  vi.resetModules();
  const firewall = await import('../modules/firewall');
  const { demoStore } = await import('@/mocks/mockClient');
  const rows = () => demoStore.handle('GET', '/firewall/rules')!.body.data as Record<string, unknown>[];
  return { firewall, rows };
}

const input: FirewallRuleCreateInput = {
  enabled: true, action: 'pass', interfaces: ['wan'], floating: false, address_family: 'inet', protocol: 'tcp',
  source_type: 'any', source_address: '', source_port: '', destination_type: 'single', destination_address: '192.0.2.10',
  destination_port: '80-443', schedule: '', description: 'web',
};

beforeEach(() => vi.unstubAllEnvs());

describe('firewall rules', () => {
  it('creates a rule with a port range typed with a dash', async () => {
    const { firewall, rows } = await load();
    await firewall.createFirewallRule(input);
    expect(rows().at(-1)).toMatchObject({ interface: ['wan'], floating: false, destination_port: '80:443', source: 'any' });
  });

  it('creates a floating rule on several interfaces', async () => {
    const { firewall, rows } = await load();
    await firewall.createFirewallRule({ ...input, floating: true, interfaces: ['wan', 'opt1'] });
    expect(rows().at(-1)).toMatchObject({ interface: ['wan', 'opt1'], floating: true });
  });

  it('editing a floating rule changes only what was edited and keeps its interfaces', async () => {
    const { firewall, rows } = await load();
    const before = rows();
    const rule = (await firewall.fetchFirewallRules()).data.find((r) => r.floating)!;
    await firewall.updateFirewallRule(rule, { ...rule, description: 'renamed', schedule: '', source_port: '' });
    expect(rows()).toEqual(before.map((r) => (r.id === rule.id ? { ...r, descr: 'renamed' } : r)));
  });

  it('refuses to write a rule whose address is missing, instead of writing any', async () => {
    const { firewall, rows } = await load();
    const before = rows();
    const rule = (await firewall.fetchFirewallRules()).data.find((r) => r.source_type === 'alias')!;
    await expect(firewall.updateFirewallRule(rule, { ...rule, source_address: '' })).rejects.toThrow(/source has no address/);
    await expect(firewall.createFirewallRule({ ...input, destination_address: '' })).rejects.toThrow(/destination has no address/);
    expect(rows()).toEqual(before);
  });

  it('moves one rule and keeps every other rule, in order', async () => {
    const { firewall, rows } = await load();
    const names = () => rows().map((r) => r.descr);
    const before = names();
    await firewall.moveFirewallRule(3, 6);
    const expected = [...before];
    expected.splice(6, 0, ...expected.splice(3, 1));
    expect(names()).toEqual(expected);
    await firewall.moveFirewallRule(6, 3);
    expect(names()).toEqual(before);
  });

  it('has no call that writes or deletes the whole rule list', async () => {
    const { firewall } = await load();
    expect(Object.keys(firewall)).not.toContain('bulkDeleteFirewallRules');
    expect(Object.keys(firewall)).not.toContain('reorderFirewallRules');
  });
});
