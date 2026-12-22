import { describe, it, expect, beforeEach } from 'vitest';
import { validatePack, MAX_VIEWS_PER_PAGE } from '../packSchema';
import { parsePack, applyPack } from '../packImport';
import { exportPack } from '../packExport';
import { starterToToml } from '../starterToml';
import type { StarterDefinition, StarterPack } from '../starters/types';
import { getStarter } from '../starters';
import { PACK_FORMAT_VERSION } from '@/layout/contracts';
import type { PageLayout } from '@/layout/types';
import { useConfigStore } from '@/stores/configStore';
import { defaultConfig } from '@/config/defaults';
import { diffConfig } from '@/config/layered';
import { DEFAULT_VIEW_ID, loadViewsState, saveCurrentAsView, writeViews } from '@/layout/layoutViews';

const layout = (pageId: string, panelId = 'panel-a', width = 400): PageLayout => ({
  pageId,
  version: 2,
  canvasWidth: 1200,
  canvasHeight: 800,
  snapGridSize: 16,
  panels: [{ id: panelId, x: 0, y: 0, width, height: 200, visible: true }],
  updatedAt: 0,
});

const basePack = (): StarterPack => ({
  pack: { formatVersion: PACK_FORMAT_VERSION, name: 'Fixture' },
  layouts: { dashboard: layout('dashboard') },
});

const fixtureStarter: StarterDefinition = {
  id: 'homelab',
  name: 'Fixture lab',
  tagline: 'A test starter',
  audience: 'Tests.',
  highlights: ['one'],
  pack: {
    pack: { formatVersion: PACK_FORMAT_VERSION, name: 'Fixture lab', author: 'tests', description: 'Fixture' },
    customPages: [{ id: 'lab', title: 'Lab', icon: 'Dashboard', slug: 'lab' }],
    layouts: {
      dashboard: { ...layout('dashboard'), defaultsVersion: 3 },
      'custom:lab': layout('custom:lab', 'core:tab-container'),
    },
    theme: { scheme: 'default-teal', mode: 'dark' },
    preferences: {
      layout: {
        preset: 'relaxed',
        density: 'compact',
        fontScale: 1.1,
        tabOrientation: 'left',
        componentConfigs: { 'dashboard:gateways': { limit: 3, showChart: false, label: 'WAN' } },
      },
      menu: {
        order: ['dashboard', 'firewall'],
        hidden: ['vpn'],
        favorites: ['firewall'],
        customLabels: { firewall: 'Rules' },
      },
    },
    views: {
      dashboard: [
        { name: 'Compact', layout: layout('dashboard', 'panel-b', 300) },
        { name: 'Wide', layout: layout('dashboard', 'panel-c', 900) },
      ],
    },
  },
};

describe('pack schema: starter extras', () => {
  it('still accepts an old pack without preferences or views', () => {
    const result = validatePack(basePack());
    expect(result.ok).toBe(true);
    expect(result.pack?.preferences).toBeUndefined();
    expect(result.pack?.views).toBeUndefined();
  });

  it('keeps unknown keys tolerated and passes instances / defaultsVersion through layouts', () => {
    const pack = {
      ...basePack(),
      somethingNew: { a: 1 },
      layouts: { dashboard: { ...layout('dashboard'), defaultsVersion: 2, instances: { x: { ref: 'a:b' } } } },
    };
    const result = validatePack(pack);
    expect(result.ok).toBe(true);
    const stored = result.pack?.layouts.dashboard as Record<string, unknown>;
    expect(stored.defaultsVersion).toBe(2);
    expect(stored.instances).toEqual({ x: { ref: 'a:b' } });
  });

  it('accepts the fixture starter', () => {
    expect(validatePack(fixtureStarter.pack).ok).toBe(true);
  });

  it('rejects a fontScale out of bounds', () => {
    const result = validatePack({ ...basePack(), preferences: { layout: { fontScale: 2 } } });
    expect(result.ok).toBe(false);
    expect(result.error).toContain('preferences.layout.fontScale');
  });

  it('rejects an unknown preset and an overlong menu id', () => {
    expect(validatePack({ ...basePack(), preferences: { layout: { preset: 'huge' } } }).ok).toBe(false);
    expect(validatePack({ ...basePack(), preferences: { menu: { hidden: ['x'.repeat(65)] } } }).ok).toBe(false);
  });

  it('rejects duplicate view names on a page (case-insensitive)', () => {
    const result = validatePack({
      ...basePack(),
      views: { dashboard: [{ name: 'Ops', layout: layout('dashboard') }, { name: 'ops', layout: layout('dashboard') }] },
    });
    expect(result.ok).toBe(false);
    expect(result.error).toContain('duplicate view name');
  });

  it('rejects more than the maximum views per page', () => {
    const views = Array.from({ length: MAX_VIEWS_PER_PAGE + 1 }, (_, i) => ({ name: `V${i}`, layout: layout('dashboard') }));
    expect(validatePack({ ...basePack(), views: { dashboard: views } }).ok).toBe(false);
    expect(validatePack({ ...basePack(), views: { dashboard: views.slice(0, MAX_VIEWS_PER_PAGE) } }).ok).toBe(true);
  });

  it('rejects a view name that is empty or too long', () => {
    expect(validatePack({ ...basePack(), views: { dashboard: [{ name: ' ', layout: layout('dashboard') }] } }).ok).toBe(false);
    expect(validatePack({ ...basePack(), views: { dashboard: [{ name: 'x'.repeat(41), layout: layout('dashboard') }] } }).ok).toBe(false);
  });
});

describe('starterToToml', () => {
  it('round-trips through parsePack to the validated pack', () => {
    const toml = starterToToml(fixtureStarter);
    expect(toml.startsWith('# Fixture lab starter for pfsense-open-ui')).toBe(true);
    const parsed = parsePack(toml);
    expect(parsed.ok).toBe(true);
    expect(parsed.pack).toEqual(validatePack(fixtureStarter.pack).pack);
  });
});

describe('exportPack with preferences and views', () => {
  beforeEach(() => localStorage.clear());

  it('writes them when given and parsePack reads them back', () => {
    localStorage.setItem('pfsense-layout-dashboard', JSON.stringify(layout('dashboard')));
    const toml = exportPack({
      pageIds: ['dashboard'],
      includeTheme: false,
      preferences: fixtureStarter.pack.preferences,
      views: { dashboard: fixtureStarter.pack.views!.dashboard, firewall: [] },
    });
    const parsed = parsePack(toml);
    expect(parsed.ok).toBe(true);
    expect(parsed.pack?.preferences).toEqual(fixtureStarter.pack.preferences);
    expect(Object.keys(parsed.pack?.views ?? {})).toEqual(['dashboard']);
  });

  it('leaves them out when not given', () => {
    const parsed = parsePack(exportPack({ pageIds: [], includeTheme: false }));
    expect(parsed.pack?.preferences).toBeUndefined();
    expect(parsed.pack?.views).toBeUndefined();
  });
});

describe('writeViews', () => {
  beforeEach(() => localStorage.clear());

  it('gives fresh ids, dedupes names with " (2)" and keeps the active view', () => {
    const saved = saveCurrentAsView('dashboard', 'Ops', layout('dashboard'));
    expect(saved.ok).toBe(true);
    const result = writeViews('dashboard', [
      { name: 'Ops', layout: layout('other') },
      { name: 'Default', layout: layout('dashboard') },
      { name: 'Ops', layout: layout('dashboard') },
    ]);
    expect(result.ok).toBe(true);
    const state = loadViewsState('dashboard');
    expect(state.views.map((v) => v.name)).toEqual(['Ops', 'Ops (2)', 'Default (2)', 'Ops (3)']);
    expect(new Set(state.views.map((v) => v.id)).size).toBe(4);
    expect(state.views[1].layout.pageId).toBe('dashboard');
    expect(state.activeId).toBe(saved.ok ? saved.view?.id : undefined);
  });

  it('replace drops existing views and falls back to Default', () => {
    saveCurrentAsView('dashboard', 'Ops', layout('dashboard'));
    writeViews('dashboard', [{ name: 'New', layout: layout('dashboard') }], undefined, { replace: true });
    const state = loadViewsState('dashboard');
    expect(state.views.map((v) => v.name)).toEqual(['New']);
    expect(state.activeId).toBe(DEFAULT_VIEW_ID);
  });
});

describe('applyPack with preferences and views', () => {
  beforeEach(() => {
    localStorage.clear();
    useConfigStore.setState({ baseConfig: defaultConfig, config: defaultConfig, storedOverrides: {} });
  });

  const overrides = () => {
    const { baseConfig, config } = useConfigStore.getState();
    return diffConfig(baseConfig!, config);
  };

  it('merge sets preferences as sparse overrides that Settings reset undoes', () => {
    useConfigStore.getState().setComponentDefaults('firewall:rules', { dense: true });
    useConfigStore.getState().setComponentDefaults('dashboard:gateways', { limit: 9, other: 'x' });
    useConfigStore.getState().updateMenu({ customLabels: { vpn: 'Tunnels' }, hidden: ['nat'] });

    const summary = applyPack(fixtureStarter.pack, 'merge');

    const { config } = useConfigStore.getState();
    expect(config.layout.fontScale).toBe(1.1);
    expect(config.layout.preset).toBe('relaxed');
    expect(config.layout.panelDefaults).toEqual(defaultConfig.layout.panelDefaults);
    expect(config.layout.componentConfigs).toEqual({
      'firewall:rules': { dense: true },
      'dashboard:gateways': { limit: 3, other: 'x', showChart: false, label: 'WAN' },
    });
    expect(config.menu.hidden).toEqual(['vpn']); // replaced as a whole
    expect(config.menu.customLabels).toEqual({ vpn: 'Tunnels', firewall: 'Rules' });
    expect(summary.preferencesApplied).toEqual([
      'layout.preset',
      'layout.density',
      'layout.fontScale',
      'layout.tabOrientation',
      'layout.componentConfigs',
      'menu.order',
      'menu.hidden',
      'menu.favorites',
      'menu.customLabels',
    ]);

    const diff = overrides();
    expect(Object.keys(diff).sort()).toEqual(['customPages', 'layout', 'menu', 'theme']);
    expect(Object.keys(diff.layout as object)).not.toContain('panelDefaults');
    const stored = JSON.parse(localStorage.getItem('pfsense-ui-overrides')!);
    expect(stored.state.storedOverrides.layout.fontScale).toBe(1.1);

    useConfigStore.getState().resetToDefaults();
    expect(overrides()).toEqual({});
  });

  it('merge appends views, dedupes names, skips existing layouts and reports a summary', () => {
    localStorage.setItem('pfsense-layout-dashboard', JSON.stringify(layout('dashboard', 'mine', 111)));
    const mine = saveCurrentAsView('dashboard', 'Compact');
    expect(mine.ok).toBe(true);

    const summary = applyPack(fixtureStarter.pack, 'merge');

    expect(summary).toMatchObject({ layouts: 1, customPages: 1, views: 2 });
    expect(JSON.parse(localStorage.getItem('pfsense-layout-dashboard')!).panels[0].id).toBe('mine');
    const state = loadViewsState('dashboard');
    expect(state.views.map((v) => v.name)).toEqual(['Compact', 'Compact (2)', 'Wide']);
    expect(state.activeId).toBe(mine.ok ? mine.view?.id : undefined);
  });

  it('replace replaces views for pack pages, keeps other pages views and preference keys the pack leaves out', () => {
    useConfigStore.getState().setComponentDefaults('firewall:rules', { dense: true });
    useConfigStore.getState().updateMenu({ customLabels: { vpn: 'Tunnels' }, customItems: [{ id: 'custom:x' }] });
    useConfigStore.getState().updateLayout({ sidebarWidth: 300 });
    localStorage.setItem('pfsense-layout-dashboard', JSON.stringify(layout('dashboard', 'mine')));
    saveCurrentAsView('dashboard', 'Old');
    localStorage.setItem('pfsense-layout-firewall', JSON.stringify(layout('firewall', 'fw-edited')));
    const fw = saveCurrentAsView('firewall', 'Mine');
    expect(fw.ok).toBe(true);

    const summary = applyPack(fixtureStarter.pack, 'replace');

    expect(summary).toMatchObject({ layouts: 2, customPages: 1, views: 2 });
    const { config } = useConfigStore.getState();
    expect(config.layout.componentConfigs).toEqual({
      'dashboard:gateways': { limit: 3, showChart: false, label: 'WAN' },
    });
    expect(config.menu.customLabels).toEqual({ firewall: 'Rules' });
    expect(config.menu.customItems).toEqual([{ id: 'custom:x' }]); // not in the pack: untouched
    expect(config.layout.sidebarWidth).toBe(300);

    // Pack page: views replaced, Default active, main key holds the pack layout.
    const dash = loadViewsState('dashboard');
    expect(dash.views.map((v) => v.name)).toEqual(['Compact', 'Wide']);
    expect(dash.activeId).toBe(DEFAULT_VIEW_ID);
    expect(JSON.parse(localStorage.getItem('pfsense-layout-dashboard')!).panels[0].id).toBe('panel-a');

    // Other page: layout cleared (replace), saved view kept with its edits, Default active.
    const firewall = loadViewsState('firewall');
    expect(firewall.views.map((v) => v.name)).toEqual(['Mine']);
    expect(firewall.views[0].layout.panels[0].id).toBe('fw-edited');
    expect(firewall.activeId).toBe(DEFAULT_VIEW_ID);
    expect(localStorage.getItem('pfsense-layout-firewall')).toBeNull();
  });

  it('replace clears saved views of a pack page when the pack has none for it', () => {
    localStorage.setItem('pfsense-layout-dashboard', JSON.stringify(layout('dashboard', 'mine')));
    saveCurrentAsView('dashboard', 'Old');
    const summary = applyPack(basePack(), 'replace');
    expect(summary).toEqual({ layouts: 1, customPages: 0, widgets: 0, shapes: 0, views: 0, preferencesApplied: [] });
    expect(loadViewsState('dashboard').views).toEqual([]);
  });

  it('an old pack still applies with no preference changes', () => {
    const summary = applyPack(basePack(), 'merge');
    expect(summary).toEqual({ layouts: 1, customPages: 0, widgets: 0, shapes: 0, views: 0, preferencesApplied: [] });
    expect(overrides().layout).toBeUndefined();
    expect(overrides().menu).toBeUndefined();
  });

  it('adds pack widgets by id, updates one with the same id and keeps the others', () => {
    const mine = { id: 'mine', type: 'config' as const, title: 'Mine', refreshInterval: 30, dataSource: 'system-cpu', displayType: 'gauge' as const };
    useConfigStore.setState({
      config: { ...useConfigStore.getState().config, dashboard: { customWidgets: [mine, { ...mine, id: 'dup', title: 'Old' }] } },
    });
    const incoming = { ...mine, id: 'dup', title: 'New' };
    const summary = applyPack({ ...basePack(), widgets: [incoming] }, 'replace');
    expect(summary.widgets).toBe(1);
    const widgets = useConfigStore.getState().config.dashboard.customWidgets ?? [];
    expect(widgets.map((w) => w.id).sort()).toEqual(['dup', 'mine']);
    expect(widgets.find((w) => w.id === 'dup')?.title).toBe('New');
  });

  it.each(['saga', 'door', 'booth'])('replace with the %s starter stores its scene, sign-in wording, backdrop and brand', (id) => {
    const starter = getStarter(id)!;
    const prefs = starter.pack.preferences!;
    const summary = applyPack(starter.pack, 'replace');
    expect(summary.preferencesApplied).toEqual(expect.arrayContaining(['layout.backdrop', 'layout.panelShape', 'layout.panelDefaults', 'login', 'brand']));
    const { config } = useConfigStore.getState();
    expect(config.login).toMatchObject(prefs.login!);
    expect(config.layout.backdrop).toBe(prefs.layout?.backdrop);
    expect(config.layout.panelDefaults?.opacity).toBe(prefs.layout?.panelDefaults?.opacity);
    expect(config.brand?.name).toBe(prefs.brand?.name);
    // Sparse overrides: the new keys are saved as user changes over config.toml.
    const diff = overrides();
    expect(diff.login).toBeDefined();
    expect(diff.brand).toBeDefined();
  });

  it('the experience starters keep login and brand through a TOML export and re-import', () => {
    for (const id of ['saga', 'door', 'booth']) {
      const starter = getStarter(id)!;
      const parsed = parsePack(starterToToml(starter));
      expect(parsed.ok, id).toBe(true);
      expect(parsed.pack?.preferences?.login, id).toEqual(starter.pack.preferences?.login);
      expect(parsed.pack?.preferences?.brand, id).toEqual(starter.pack.preferences?.brand);
      expect(parsed.pack?.preferences?.layout?.backdrop, id).toBe(starter.pack.preferences?.layout?.backdrop);
    }
  });

  it('validates widgets in a pack and rejects an unknown widget type', () => {
    const ok = { ...basePack(), widgets: [{ id: 'w', type: 'config', title: 'W', dataSource: 'system-cpu', displayType: 'gauge' }] };
    expect(validatePack(ok).ok).toBe(true);
    const bad = { ...basePack(), widgets: [{ id: 'w', type: 'nope', title: 'W' }] };
    expect(validatePack(bad).ok).toBe(false);
  });
});
