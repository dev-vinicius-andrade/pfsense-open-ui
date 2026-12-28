import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PppoeServer, PppoeUser, SnmpSettings, TimeServer } from '@/api/modules/miscServices';

/** The API module against the demo store, which answers like the endpoints in `companion/`. */
async function load() {
  vi.stubEnv('VITE_DEMO_MODE', 'true');
  vi.resetModules();
  return import('@/api/modules/miscServices');
}

beforeEach(() => vi.unstubAllEnvs());

const server = (users: PppoeUser[]) => ({ pppoeid: 0, interface: 'lan', radius_secret: 'r4dius', radius2_secret: '', users });

describe('companion service endpoints', () => {
  it('never returns the SNMP community and keeps it when it is sent empty', async () => {
    const api = await load();
    await api.saveCompanion(api.MISC_PATHS.snmp, { enable: true, rocommunity: '' });
    const settings = await api.fetchCompanion<SnmpSettings>(api.MISC_PATHS.snmp);
    expect(settings).toMatchObject({ enable: true, has_rocommunity: true, has_trapstring: false });
    expect(settings).not.toHaveProperty('rocommunity');
  });

  it('gives a new PPPoE server an id and hides passwords and secrets', async () => {
    const api = await load();
    const path = api.MISC_PATHS.pppoe;
    await api.saveCompanion(path, { servers: [server([{ username: 'alice', ip: '', password: 's3cret' }])] });
    const [saved] = (await api.fetchCompanion<{ servers: PppoeServer[] }>(path)).servers;
    expect(saved).toMatchObject({ pppoeid: 1, has_radius_secret: true, users: [{ username: 'alice', ip: '' }] });
    expect(JSON.stringify(saved)).not.toMatch(/s3cret|r4dius/);

    // A user sent without a password keeps theirs; a new one needs one.
    await api.saveCompanion(path, { servers: [{ ...saved, users: [{ username: 'alice', ip: '10.0.0.5' }] }] });
    await expect(
      api.saveCompanion(path, { servers: [{ ...saved, users: [{ username: 'bob', ip: '' }] }] }),
    ).rejects.toMatchObject({ response: { status: 400 } });
  });

  it('saves several time servers together', async () => {
    const api = await load();
    const servers: TimeServer[] = [
      { server: 'time.example.com', type: 'server', prefer: true, noselect: false },
      { server: '2.pfsense.pool.ntp.org', type: 'pool', prefer: false, noselect: false },
    ];
    await api.saveCompanion(api.MISC_PATHS.timeServers, { servers });
    expect(await api.fetchCompanion(api.MISC_PATHS.timeServers)).toEqual({ servers });
  });

  it('answers every companion path', async () => {
    const api = await load();
    for (const path of Object.values(api.MISC_PATHS)) expect(await api.fetchCompanion(path)).toBeTruthy();
  });
});
