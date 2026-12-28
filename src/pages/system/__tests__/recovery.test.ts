import { beforeEach, describe, expect, it, vi } from 'vitest';

/** The API module against the demo store, which answers like the REST API and the endpoints in `companion/`. */
async function load() {
  vi.stubEnv('VITE_DEMO_MODE', 'true');
  vi.resetModules();
  return import('@/api/modules/recovery');
}

const settings = {
  enable: true, frequency: 'every' as const, minute: '', hour: '0', day: '*', month: '*', dow: '*', hint: '',
  numman: '', newest_first: false, encryption_password: 'demo-only-password',
};

beforeEach(() => vi.unstubAllEnvs());

describe('configuration history', () => {
  it('lists, compares and deletes by time', async () => {
    const api = await load();
    const [newest, next] = await api.listRevisions();
    expect(newest.time).toBeGreaterThan(next.time);
    expect((await api.diffRevisions(next.time, 'current')).diff).toContain('@@');
    expect((await api.viewRevision(next.time)).content).toContain('[hidden 1]');
    expect((await api.downloadRevision(next.time)).filename).toContain(String(next.time));
    await api.deleteRevision(newest.time);
    expect((await api.listRevisions())[0].time).toBe(next.time);
    await expect(api.viewRevision(newest.time)).rejects.toMatchObject({ response: { status: 400 } });
  });
});

describe('auto config backup', () => {
  it('needs a password and never returns it', async () => {
    const api = await load();
    await expect(api.saveAcbSettings({ ...settings, encryption_password: '' })).rejects.toMatchObject({ response: { status: 400 } });
    await api.saveAcbSettings(settings);
    const stored = await api.getAcbSettings();
    expect(stored).toMatchObject({ enable: true, has_password: true });
    expect(stored).not.toHaveProperty('encryption_password');
    await api.backupNow('before a change');
    const { entries } = await api.listAcbBackups('');
    expect(entries[0].reason).toBe('before a change');
    await api.deleteAcbBackup(entries[0].revision, '');
    expect((await api.listAcbBackups('')).entries).toHaveLength(entries.length - 1);
  });
});

describe('factory defaults', () => {
  it('is refused without the exact confirmation', async () => {
    const api = await load();
    await expect(api.factoryReset('yes')).rejects.toMatchObject({ response: { status: 400 } });
  });
});
