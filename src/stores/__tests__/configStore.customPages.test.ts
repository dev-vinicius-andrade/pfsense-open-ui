import { describe, it, expect, beforeEach } from 'vitest';
import { useConfigStore } from '../configStore';
import { defaultConfig } from '@/config/defaults';

const ops = { id: 'ops', title: 'Ops', icon: 'Dashboard' };
const lab = { id: 'lab', title: 'Lab', icon: 'Router' };

const pages = () => useConfigStore.getState().config.customPages ?? [];

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  useConfigStore.setState({ baseConfig: null, storedOverrides: {} }, false);
  useConfigStore.getState().resetToDefaults();
});

describe('configStore custom pages', () => {
  it('adds pages in order', () => {
    useConfigStore.getState().addCustomPage(ops);
    useConfigStore.getState().addCustomPage(lab);
    expect(pages()).toEqual([ops, lab]);
  });

  it('ignores a page whose id already exists', () => {
    useConfigStore.getState().addCustomPage(ops);
    useConfigStore.getState().addCustomPage({ ...ops, title: 'Other' });
    expect(pages()).toEqual([ops]);
  });

  it('updates title and icon of one page only', () => {
    useConfigStore.getState().addCustomPage(ops);
    useConfigStore.getState().addCustomPage(lab);
    useConfigStore.getState().updateCustomPage('ops', { title: 'Operations', icon: 'Shield' });
    expect(pages()).toEqual([{ id: 'ops', title: 'Operations', icon: 'Shield' }, lab]);
  });

  it('updates slug and placement, and an explicit undefined parent moves back to top level', () => {
    useConfigStore.getState().addCustomPage(ops);
    useConfigStore.getState().updateCustomPage('ops', { slug: 'operations', parent: 'vpn' });
    expect(pages()[0]).toEqual({ ...ops, slug: 'operations', parent: 'vpn' });
    useConfigStore.getState().updateCustomPage('ops', { title: 'Ops 2' });
    expect(pages()[0].parent).toBe('vpn');
    useConfigStore.getState().updateCustomPage('ops', { parent: undefined });
    expect(pages()[0]).toEqual({ ...ops, title: 'Ops 2', slug: 'operations' });
    expect('parent' in pages()[0]).toBe(false);
  });

  it('never changes the id on update', () => {
    useConfigStore.getState().addCustomPage(ops);
    useConfigStore.getState().updateCustomPage('ops', { id: 'hijack' } as never);
    expect(pages()[0].id).toBe('ops');
  });

  it('removes the page and only its stored layout', () => {
    localStorage.setItem('pfsense-layout-custom:ops', '{}');
    localStorage.setItem('pfsense-layout-custom:lab', '{}');
    localStorage.setItem('pfsense-layout-dashboard', '{}');
    useConfigStore.getState().addCustomPage(ops);
    useConfigStore.getState().addCustomPage(lab);

    useConfigStore.getState().removeCustomPage('ops');

    expect(pages()).toEqual([lab]);
    expect(localStorage.getItem('pfsense-layout-custom:ops')).toBeNull();
    expect(localStorage.getItem('pfsense-layout-custom:lab')).toBe('{}');
    expect(localStorage.getItem('pfsense-layout-dashboard')).toBe('{}');
  });

  it('persists custom pages as an override and restores them after a reload', async () => {
    useConfigStore.getState().initConfig(defaultConfig);
    useConfigStore.getState().addCustomPage(ops);
    const stored = JSON.parse(localStorage.getItem('pfsense-ui-overrides')!);
    expect(stored.state.storedOverrides).toEqual({ customPages: [ops] });

    // Simulate a reload: fresh in-memory state, then hydrate and run startup.
    useConfigStore.setState({ config: defaultConfig, baseConfig: null, storedOverrides: {} }, false);
    localStorage.setItem('pfsense-ui-overrides', JSON.stringify(stored));
    await useConfigStore.persist.rehydrate();
    useConfigStore.getState().initConfig(defaultConfig);
    expect(pages()).toEqual([ops]);
  });

  it('does not wipe saved overrides when hydration happens before initConfig', async () => {
    useConfigStore.setState({ baseConfig: null, storedOverrides: {} }, false);
    // Seed storage after setState: setState itself persists, so seeding first would be overwritten.
    localStorage.setItem(
      'pfsense-ui-overrides',
      JSON.stringify({ state: { storedOverrides: { customPages: [ops] } }, version: 1 }),
    );
    await useConfigStore.persist.rehydrate();
    expect(JSON.parse(localStorage.getItem('pfsense-ui-overrides')!).state.storedOverrides).toEqual({
      customPages: [ops],
    });
  });

  it('follows a changed base for keys the user never touched', () => {
    useConfigStore.getState().initConfig(defaultConfig);
    useConfigStore.getState().updateTheme({ mode: 'light' });
    const saved = JSON.parse(localStorage.getItem('pfsense-ui-overrides')!);
    useConfigStore.setState({ baseConfig: null, storedOverrides: saved.state.storedOverrides }, false);
    useConfigStore.getState().initConfig({ ...defaultConfig, theme: { scheme: 'nord', mode: 'dark' } });
    expect(useConfigStore.getState().config.theme).toEqual({ scheme: 'nord', mode: 'light' });
  });

  it('resetToDefaults returns to the base and clears saved overrides', () => {
    const base = { ...defaultConfig, theme: { scheme: 'nord' as const, mode: 'dark' as const } };
    useConfigStore.getState().initConfig(base);
    useConfigStore.getState().updateTheme({ mode: 'light' });
    useConfigStore.getState().resetToDefaults();
    expect(useConfigStore.getState().config.theme).toEqual(base.theme);
    expect(JSON.parse(localStorage.getItem('pfsense-ui-overrides')!).state.storedOverrides).toEqual({});
  });
});

describe('configStore resilience to an invalid saved value', () => {
  it('keeps the other saved preferences when one saved widget is invalid', async () => {
    const bad = { id: 'bad', type: 'template', title: 'bad', template: 'x'.repeat(10241), refreshInterval: 30 };
    useConfigStore.setState({ baseConfig: null, storedOverrides: {} }, false);
    localStorage.setItem(
      'pfsense-ui-overrides',
      JSON.stringify({
        state: { storedOverrides: { theme: { mode: 'light' }, customPages: [ops], dashboard: { customWidgets: [bad] } } },
        version: 1,
      }),
    );
    await useConfigStore.persist.rehydrate();
    useConfigStore.getState().initConfig(defaultConfig);

    const cfg = useConfigStore.getState().config;
    expect(cfg.theme.mode).toBe('light');
    expect(cfg.customPages).toEqual([ops]);
    expect(cfg.dashboard.customWidgets ?? []).toEqual([]);
    // initConfig rewrote storage without the invalid widget, so it is gone for good
    const saved = JSON.parse(localStorage.getItem('pfsense-ui-overrides')!).state.storedOverrides;
    expect(JSON.stringify(saved)).not.toContain('"bad"');
    expect(saved.theme).toEqual({ mode: 'light' });
  });
});
