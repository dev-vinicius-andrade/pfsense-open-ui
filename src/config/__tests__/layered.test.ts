import { describe, it, expect, vi } from 'vitest';
import { applyOverrides, diffConfig } from '../layered';
import { defaultConfig } from '../defaults';
import type { AppConfig } from '../schema';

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

  it('drops invalid overrides instead of breaking startup', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(applyOverrides(base, { theme: { mode: 'sepia' } })).toBe(base);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
