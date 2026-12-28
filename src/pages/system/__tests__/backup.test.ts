import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isMissingEndpoint } from '@/api/modules/backup';

/** The API module against the demo store, which answers like the endpoints in `companion/`. */
async function load() {
  vi.stubEnv('VITE_DEMO_MODE', 'true');
  vi.resetModules();
  return import('@/api/modules/backup');
}

const options = { area: '', passphrase: '', skip_packages: false, skip_rrd: true, ssh_keys: true, extra_data: false };

beforeEach(() => vi.unstubAllEnvs());

describe('configuration backup', () => {
  it('downloads a file that can be restored', async () => {
    const api = await load();
    const { filename, data } = await api.downloadConfigBackup(options);
    expect(filename).toMatch(/\.xml$/);
    const text = new TextDecoder().decode(data);
    expect(text).toContain('<pfsense>');
    expect(await api.restoreConfig(text, '', '')).toBe('rebooting');
    expect(await api.restoreConfig('<aliases></aliases>', '', 'aliases')).toBe('restored');
  });

  it('refuses a file that is not a configuration', async () => {
    const api = await load();
    await expect(api.restoreConfig('hello', '', '')).rejects.toMatchObject({ response: { status: 400 } });
  });

  it('knows a firewall without the endpoints', () => {
    expect(isMissingEndpoint({ response: { status: 404 } })).toBe(true);
    expect(isMissingEndpoint({ response: { status: 500 } })).toBe(false);
  });
});
