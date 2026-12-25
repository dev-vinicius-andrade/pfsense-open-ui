import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Runs the API module against the demo store, which validates like the real REST API (see `src/mocks/restStore.ts`). */
async function load() {
  vi.stubEnv('VITE_DEMO_MODE', 'true');
  vi.resetModules();
  const nat = await import('../modules/nat');
  const { demoStore } = await import('@/mocks/mockClient');
  const rows = (path: string) => demoStore.handle('GET', `/firewall/nat/${path}`)!.body.data as Record<string, unknown>[];
  const patch = (path: string, params: Record<string, unknown>) => demoStore.handle('PATCH', `/firewall/nat/${path}`, params);
  const seed = (path: string, list: Record<string, unknown>[]) => demoStore.seed(`/firewall/nat/${path}`, list);
  return { nat, rows, patch, seed };
}

beforeEach(() => vi.unstubAllEnvs());

describe('port forwards', () => {
  const input = {
    disabled: false, interface: 'wan', protocol: 'tcp' as const, source: '', sourceport: '', destination: 'wan:ip', destport: '8080-8090',
    target: '192.168.1.10', local_port: '80', descr: '',
  };

  it('creates one with a blank source and a port range', async () => {
    const { nat, rows } = await load();
    await nat.createPortForward(input);
    expect(rows('port_forwards').at(-1)).toMatchObject({ source: 'any', source_port: null, destination_port: '8080:8090', local_port: '80' });
  });

  it('saves every protocol, without ports where there are none', async () => {
    const { nat, rows } = await load();
    for (const protocol of nat.NAT_PROTOCOLS) {
      await nat.createPortForward({ ...input, protocol });
      expect(rows('port_forwards').at(-1)).toMatchObject({ protocol });
    }
  });

  it('an edit changes one field and leaves the others; cleared fields are cleared', async () => {
    const { nat, rows, patch } = await load();
    patch('port_forward', { id: 0, natreflection: 'purenat', source_port: '1024:2048', descr: 'old' });
    const before = rows('port_forwards');
    let rule = (await nat.fetchPortForwards())[0];
    await nat.updatePortForward(rule, { ...input, ...rule, target: '192.168.1.77' });
    expect(rows('port_forwards')).toEqual([{ ...before[0], target: '192.168.1.77' }, ...before.slice(1)]);
    rule = (await nat.fetchPortForwards())[0];
    await nat.updatePortForward(rule, { source: '', sourceport: '', descr: '' });
    expect(rows('port_forwards')[0]).toMatchObject({ source: 'any', source_port: null, descr: '', natreflection: 'purenat' });
  });

  it('moves a rule without losing one', async () => {
    const { nat, rows } = await load();
    await nat.createPortForward({ ...input, descr: 'third' });
    const before = rows('port_forwards').map((r) => r.descr);
    await nat.movePortForward(2, 0);
    expect(rows('port_forwards').map((r) => r.descr)).toEqual([before[2], before[0], before[1]]);
    expect(Object.keys(nat).filter((name) => name.startsWith('reorder'))).toEqual([]);
  });
});

describe('outbound NAT', () => {
  const input = {
    disabled: false, nonat: false, interface: 'wan', protocol: 'any' as const, source: '192.168.5.0/24', destination: '', target: '', descr: 'new',
  };
  const last = (rows: (p: string) => Record<string, unknown>[]) => rows('outbound/mappings').at(-1);

  it('reads and writes every mode of the appliance', async () => {
    const { nat, rows } = await load();
    for (const mode of ['automatic', 'hybrid', 'advanced', 'disabled'] as const) {
      await nat.updateOutboundNatMode(mode);
      expect(rows('outbound/mode')).toMatchObject({ mode });
      expect(await nat.fetchOutboundNatMode()).toBe(mode);
    }
  });

  it.each([
    ['', 'wan:ip', null],
    ['198.51.100.7', '198.51.100.7', 32],
    ['2001:db8::7', '2001:db8::7', 128],
  ])('creates a mapping to "%s"', async (target, wire, subnet) => {
    const { nat, rows } = await load();
    await nat.createOutboundNatMapping({ ...input, target, targetport: '1024-2048' });
    expect(last(rows)).toMatchObject({ target: wire, target_subnet: subnet, nat_port: '1024:2048', destination: 'any' });
  });

  it('keeps a pool prefix until the address changes, then uses a single address', async () => {
    const { nat, rows, patch } = await load();
    await nat.createOutboundNatMapping({ ...input, target: '198.51.100.16' });
    const id = Number(last(rows)!.id);
    patch('outbound/mapping', { id, target_subnet: 28 });
    const mapping = (await nat.fetchOutboundNatMappings())[id];
    await nat.updateOutboundNatMapping(mapping, { descr: 'pool' });
    expect(last(rows)).toMatchObject({ target_subnet: 28, descr: 'pool' });
    await nat.updateOutboundNatMapping(mapping, { target: '198.51.100.40' });
    expect(last(rows)).toMatchObject({ target: '198.51.100.40', target_subnet: 32 });
  });

  it('a static-port mapping stays static when edited, and the translation port can be cleared', async () => {
    const { nat, rows } = await load();
    const before = rows('outbound/mappings')[1];
    expect(before.static_nat_port).toBe(true);
    const mapping = (await nat.fetchOutboundNatMappings())[1];
    await nat.updateOutboundNatMapping(mapping, { ...input, ...mapping, targetport: '', descr: 'renamed' });
    expect(rows('outbound/mappings')[1]).toEqual({ ...before, descr: 'renamed' });
    await nat.createOutboundNatMapping({ ...input, targetport: '5000' });
    const created = (await nat.fetchOutboundNatMappings()).at(-1)!;
    expect(created.targetport).toBe('5000');
    await nat.updateOutboundNatMapping(created, { targetport: '' });
    expect(last(rows)).toMatchObject({ nat_port: '' });
  });

  /** What the stock GUI writes: `sourceport` and `poolopts` are `''` when not set. */
  const guiRow = {
    interface: 'wan', protocol: null, disabled: false, nonat: false, nosync: false, source: '10.0.0.0/8', source_port: '', destination: 'any',
    destination_port: null, target: 'wan:ip', target_subnet: null, static_nat_port: false, nat_port: null, poolopts: '', source_hash_key: '', descr: 'gui',
  };

  it('can edit a mapping made in the pfSense GUI, which stores blanks the API refuses to save again', async () => {
    const { nat, rows, patch, seed } = await load();
    seed('outbound/mappings', [guiRow]);
    expect(patch('outbound/mapping', { id: 0, descr: 'x' })).toMatchObject({ status: 400, body: { message: 'Field `source_port` cannot be empty.' } });
    expect(patch('outbound/mapping', { id: 0, source_port: null })).toMatchObject({ status: 400, body: { message: 'Field `poolopts` cannot be empty.' } });
    const [mapping] = await nat.fetchOutboundNatMappings();
    await nat.updateOutboundNatMapping(mapping, { ...mapping, descr: 'renamed' });
    expect(rows('outbound/mappings')[0]).toMatchObject({ descr: 'renamed', source_port: null, poolopts: null, target: 'wan:ip', source: '10.0.0.0/8' });
  });

  it('a value typed into a blank field wins over the correction', async () => {
    const { nat, rows, seed } = await load();
    seed('outbound/mappings', [{ ...guiRow, protocol: 'udp' }]);
    const [mapping] = await nat.fetchOutboundNatMappings();
    await nat.updateOutboundNatMapping(mapping, { ...mapping, sourceport: '500' });
    expect(rows('outbound/mappings')[0]).toMatchObject({ source_port: '500', poolopts: null });
  });

  it('turns NAT back on for a "do not NAT" mapping made in the pfSense GUI', async () => {
    const { nat, rows, seed } = await load();
    seed('outbound/mappings', [{ ...guiRow, nonat: true, target: '', static_nat_port: null }]);
    const [mapping] = await nat.fetchOutboundNatMappings();
    await nat.updateOutboundNatMapping(mapping, { ...mapping, nonat: false });
    expect(rows('outbound/mappings')[0]).toMatchObject({ nonat: false, target: 'wan:ip', source_port: null, poolopts: null });
  });

  it('leaves pool options and a source port that are set alone', async () => {
    const { nat, rows, seed } = await load();
    const stored = { ...guiRow, protocol: 'udp', source_port: '500', target: '198.51.100.16', target_subnet: 28, nat_port: '', poolopts: 'source-hash', source_hash_key: `0x${'ab'.repeat(16)}` };
    seed('outbound/mappings', [stored]);
    const [mapping] = await nat.fetchOutboundNatMappings();
    await nat.updateOutboundNatMapping(mapping, { ...mapping, descr: 'renamed' });
    expect(rows('outbound/mappings')).toEqual([{ id: 0, ...stored, descr: 'renamed' }]);
  });
});

describe('1:1 NAT', () => {
  it('clears the destination and keeps what was not edited', async () => {
    const { nat, rows, patch } = await load();
    patch('one_to_one/mapping', { id: 0, destination: '203.0.113.0/24', natreflection: 'enable' });
    const mapping = (await nat.fetchOneToOneNatMappings())[0];
    const before = rows('one_to_one/mappings')[0];
    await nat.updateOneToOneNatMapping(mapping, { destination: '', descr: '' });
    expect(rows('one_to_one/mappings')[0]).toEqual({ ...before, destination: 'any', descr: '' });
  });
});
