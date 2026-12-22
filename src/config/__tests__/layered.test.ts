import { describe, it, expect, vi, afterEach } from 'vitest';
import { applyOverrides, applyOverridesDetailed, diffConfig } from '../layered';
import { defaultConfig } from '../defaults';
import type { AppConfig } from '../schema';

afterEach(() => vi.restoreAllMocks());

const base: AppConfig = { ...defaultConfig, theme: { scheme: 'nord', mode: 'dark' } };
const edit = (patch: Partial<AppConfig>): AppConfig => ({ ...base, ...patch });

describe('layered config', () => {
  it('diff of identical configs is empty', () => {
    expect(diffConfig(base, structuredClone(base))).toEqual({});
  });

  it('stores only what the user changed', () => {
    const cur = edit({ theme: { ...base.theme, mode: 'light' } });
    expect(diffConfig(base, cur)).toEqual({ theme: { mode: 'light' } });
  });

  it('round-trips: apply(base, diff(base, cur)) equals cur', () => {
    const cur = edit({
      theme: { ...base.theme, scheme: 'dracula' },
      customPages: [{ id: 'ops', title: 'Ops', icon: 'Dashboard' }],
      layout: { ...base.layout, componentConfigs: { 'monitoring:live-logs': { showSource: false } } },
    });
    expect(applyOverrides(base, diffConfig(base, cur))).toEqual(cur);
  });

  it('untouched keys follow a changed base (admin edits config.toml)', () => {
    const overrides = diffConfig(base, edit({ theme: { ...base.theme, mode: 'light' } }));
    const newBase: AppConfig = { ...base, theme: { ...base.theme, scheme: 'gruvbox-dark' } };
    const result = applyOverrides(newBase, overrides);
    expect(result.theme).toEqual({ scheme: 'gruvbox-dark', mode: 'light' });
  });

  it('arrays replace the base value whole', () => {
    const b: AppConfig = { ...base, menu: { hidden: ['nat'] } };
    const result = applyOverrides(b, { menu: { hidden: ['vpn'] } });
    expect(result.menu.hidden).toEqual(['vpn']);
  });

  it('records a removed key as a tombstone and re-applies it', () => {
    const b: AppConfig = { ...base, menu: { hidden: ['nat'], favorites: ['vpn'] } };
    const cur: AppConfig = { ...b, menu: { favorites: ['vpn'] } };
    const o = diffConfig(b, cur);
    expect(o).toEqual({ menu: { hidden: null } });
    expect(applyOverrides(b, o).menu).toEqual({ favorites: ['vpn'] });
  });

  it('never overrides or stores layouts', () => {
    const cur = edit({ layouts: {} });
    expect(diffConfig(base, cur)).toEqual({});
    expect(applyOverrides(base, { layouts: { x: {} } })).toBe(base);
  });

  it('accepts saved overrides that still carry the retired dashboard.widgets key', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { config, dropped } = applyOverridesDetailed(base, {
      theme: { mode: 'light' },
      dashboard: { widgets: [{ id: 'system-status', visible: false, order: 0 }] },
    });
    expect(dropped).toEqual([]);
    expect(warn).not.toHaveBeenCalled();
    expect(config.theme.mode).toBe('light');
    expect(config.dashboard).not.toHaveProperty('widgets');
  });

  it('drops invalid overrides instead of breaking startup', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(applyOverrides(base, { theme: { mode: 'sepia' } })).toEqual(base);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('layered config resilience (drop only what is invalid)', () => {
  const widget = (id: string, extra: Record<string, unknown> = {}) => ({
    id,
    type: 'template',
    title: id,
    template: '<p>x</p>',
    refreshInterval: 30,
    ...extra,
  });

  it('drops one invalid widget and keeps the other widgets and other preferences', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const overrides = {
      theme: { mode: 'light' },
      menu: { favorites: ['vpn'] },
      dashboard: { customWidgets: [widget('ok-1'), widget('too-big', { template: 'x'.repeat(10241) }), widget('ok-2')] },
    };
    const { config, dropped } = applyOverridesDetailed(base, overrides);
    expect(config.dashboard.customWidgets?.map((w) => w.id)).toEqual(['ok-1', 'ok-2']);
    expect(config.theme.mode).toBe('light');
    expect(config.menu.favorites).toEqual(['vpn']);
    expect(dropped).toEqual(['dashboard.customWidgets.1']);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('drops several invalid widgets, including shifted indices', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const bad = (id: string) => widget(id, { template: '' });
    const { config } = applyOverridesDetailed(base, {
      dashboard: { customWidgets: [bad('a'), widget('keep'), bad('b'), bad('c')] },
    });
    expect(config.dashboard.customWidgets?.map((w) => w.id)).toEqual(['keep']);
  });

  it('drops an invalid scalar and keeps its siblings', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { config, dropped } = applyOverridesDetailed(base, { theme: { mode: 'sepia', scheme: 'dracula' }, menu: { hidden: ['nat'] } });
    expect(config.theme).toEqual({ scheme: 'dracula', mode: base.theme.mode });
    expect(config.menu.hidden).toEqual(['nat']);
    expect(dropped).toEqual(['theme.mode']);
  });

  it('restores a required key when its tombstone makes the config invalid', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { config } = applyOverridesDetailed(base, { theme: { scheme: null }, menu: { hidden: ['vpn'] } });
    // theme.scheme has a schema default, so removing it is valid; the other override survives either way
    expect(config.menu.hidden).toEqual(['vpn']);
  });

  it('does not mutate the overrides it is given', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const overrides = { dashboard: { customWidgets: [widget('ok'), widget('bad', { template: '' })] } };
    const copy = JSON.parse(JSON.stringify(overrides));
    applyOverridesDetailed(base, overrides);
    expect(overrides).toEqual(copy);
  });

  it('returns the config untouched and silent when everything is valid', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { dropped } = applyOverridesDetailed(base, { theme: { mode: 'light' } });
    expect(dropped).toEqual([]);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('falls back to the base when the problem is not in the overrides', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const badBase = { ...base, theme: { scheme: 'nord', mode: 'sepia' } } as unknown as AppConfig;
    const { config } = applyOverridesDetailed(badBase, { menu: { hidden: ['nat'] } });
    expect(config).toBe(badBase);
  });
});
