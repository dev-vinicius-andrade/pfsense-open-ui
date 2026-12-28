import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Against the demo store, which behaves like the REST API models (see `src/mocks/restStore.ts`). */
async function load() {
  vi.stubEnv('VITE_DEMO_MODE', 'true');
  vi.resetModules();
  const nat = await import('../modules/nat');
  const firewall = await import('../modules/firewall');
  const { demoStore } = await import('@/mocks/mockClient');
  const rows = (path: string) => demoStore.handle('GET', path)!.body.data as Record<string, unknown>[];
  return { nat, firewall, demoStore, rows };
}

beforeEach(() => vi.unstubAllEnvs());

const forward = {
  disabled: false, interface: 'wan', ipprotocol: 'inet' as const, protocol: 'tcp' as const, source: '', destination: 'wan:ip',
  destport: '8080', target: '192.168.1.50', local_port: '80', descr: 'web',
};
const RULES = '/firewall/rules';
const FORWARDS = '/firewall/nat/port_forwards';

describe('port forward filter rule', () => {
  it('makes none unless asked, like the API default', async () => {
    const { nat, rows } = await load();
    const before = rows(RULES).length;
    await nat.createPortForward(forward);
    expect(rows(FORWARDS).at(-1)).toMatchObject({ associated_rule_id: '' });
    expect(rows(RULES)).toHaveLength(before);
  });

  it('creates a linked rule, keeps it in step and deletes it with the port forward', async () => {
    const { nat, rows } = await load();
    const before = rows(RULES).length;
    await nat.createPortForward({ ...forward, associated_rule_id: 'new' });
    const id = String(rows(FORWARDS).at(-1)!.associated_rule_id);
    expect(nat.isLinkedRuleId(id)).toBe(true);
    const linked = () => rows(RULES).find((r) => r.associated_rule_id === id);
    expect(linked()).toMatchObject({ type: 'pass', interface: ['wan'], destination: '192.168.1.50', destination_port: '80' });

    const saved = (await nat.fetchPortForwards()).at(-1)!;
    await nat.updatePortForward(saved, { target: '192.168.1.51' });
    expect(linked()).toMatchObject({ destination: '192.168.1.51' });

    await nat.deletePortForward(saved.id);
    expect(rows(RULES)).toHaveLength(before);
  });

  it('covers the whole range in the linked rule, also after an edit', async () => {
    const { nat, rows } = await load();
    await nat.createPortForward({ ...forward, destport: '8000-8010', associated_rule_id: 'new' });
    expect(rows(RULES).at(-1)).toMatchObject({ destination_port: '80:90' });
    await nat.updatePortForward((await nat.fetchPortForwards()).at(-1)!, { descr: 'renamed' });
    expect(rows(RULES).at(-1)).toMatchObject({ destination_port: '80:90' });
  });

  it('removes the old linked rule when the link is dropped', async () => {
    const { nat, rows } = await load();
    const before = rows(RULES).length;
    await nat.createPortForward({ ...forward, associated_rule_id: 'new' });
    await nat.updatePortForward((await nat.fetchPortForwards()).at(-1)!, { associated_rule_id: 'pass' });
    expect(rows(FORWARDS).at(-1)).toMatchObject({ associated_rule_id: 'pass' });
    expect(rows(RULES)).toHaveLength(before);
  });

  it('refuses a linked rule for protocol any, after saving the port forward, like the appliance', async () => {
    const { nat, rows } = await load();
    await expect(nat.createPortForward({ ...forward, protocol: 'any', associated_rule_id: 'new' })).rejects.toThrow(/500/);
    expect(rows(FORWARDS).at(-1)).toMatchObject({ protocol: 'any' });
  });
});

describe('outbound and 1:1 NAT fields', () => {
  it('writes static port, pool options, subnet and an inverted destination', async () => {
    const { nat, rows } = await load();
    await nat.createOutboundNatMapping({
      interface: 'wan', protocol: 'any', source: '10.0.0.0/24', destination: '!192.168.9.0/24', target: '198.51.100.8',
      targetSubnet: 29, poolopts: 'source-hash', sourceHashKey: `0x${'ab'.repeat(16)}`, staticnatport: true, nosync: true, descr: 'pool',
    });
    expect(rows('/firewall/nat/outbound/mappings').at(-1)).toMatchObject({
      destination: '!192.168.9.0/24', target_subnet: 29, poolopts: 'source-hash', source_hash_key: `0x${'ab'.repeat(16)}`,
      static_nat_port: true, nosync: true,
    });
  });

  it('writes no-BINAT', async () => {
    const { nat, rows } = await load();
    await nat.createOneToOneNatMapping({ interface: 'wan', external: '198.51.100.30', source: '192.168.1.30', nobinat: true, natreflection: 'disable' });
    expect(rows('/firewall/nat/one_to_one/mappings').at(-1)).toMatchObject({ nobinat: true, natreflection: 'disable' });
  });
});

describe('firewall rule options', () => {
  const rule = {
    action: 'pass' as const, interfaces: ['lan'], floating: false, address_family: 'inet' as const, protocol: 'tcp' as const, source_type: 'builtin' as const,
    source_address: 'lan', source_invert: true, destination_type: 'builtin' as const, destination_address: '(self)', description: 'o',
  };

  it('writes log, state and TCP options, and inverted built-in addresses', async () => {
    const { firewall, rows } = await load();
    await firewall.createFirewallRule({
      ...rule, log: true, statetype: 'sloppy state', tcp_flags_any: false, tcp_flags_set: ['syn'], tcp_flags_out_of: ['syn', 'ack'],
      tag: 'web', dscp: 'EF', quick: true, direction: 'in',
    });
    expect(rows(RULES).at(-1)).toMatchObject({
      source: '!lan', destination: '(self)', log: true, statetype: 'sloppy state', tcp_flags_set: ['syn'],
      tcp_flags_out_of: ['syn', 'ack'], tag: 'web', dscp: 'EF', quick: null, direction: null,
    });
    const read = (await firewall.fetchFirewallRules()).data.at(-1)!;
    expect(read).toMatchObject({ source_type: 'builtin', source_address: 'lan', source_invert: true });

    // Leaving TCP clears the flags.
    await firewall.updateFirewallRule(read, { ...read, protocol: 'udp' });
    expect(rows(RULES).at(-1)).toMatchObject({ protocol: 'udp', tcp_flags_set: null, tcp_flags_out_of: null, tag: 'web' });
  });

  it('writes floating direction, quick, any interface and ICMP types', async () => {
    const { firewall, rows } = await load();
    await firewall.createFirewallRule({
      ...rule, interfaces: ['any'], floating: true, protocol: 'icmp', icmptype: ['echoreq', 'echorep'], quick: true, direction: 'out',
    });
    expect(rows(RULES).at(-1)).toMatchObject({ interface: ['any'], quick: true, direction: 'out', icmptype: ['echoreq', 'echorep'] });
  });

  it('puts a new rule at a position', async () => {
    const { firewall, rows } = await load();
    await firewall.createFirewallRule({ ...rule, description: 'first', placement: 0 });
    expect(rows(RULES)[0]).toMatchObject({ descr: 'first', id: 0 });
  });
});
