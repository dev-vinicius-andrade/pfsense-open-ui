import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { CustomWidget } from '@/config/schema';
import { useConfigStore } from '@/stores/configStore';
import { registerPanels } from '../panelRegistry';
import { loadPageLayout, savePageLayout } from '../layoutStorage';
import { globalDefaultsKey, withGlobalComponentDefaults } from '../globalComponentDefaults';
import { orderPanels, setPanelVisible } from '../panelOrder';
import {
  addInstance,
  getPagePanelDefinitions,
  instanceDefinition,
  isInstanceRefAvailable,
  removeInstance,
  resolvePanels,
} from '../pagePanels';
import type { PageLayout, PanelDefinition } from '../types';

function panel(overrides: Partial<PanelDefinition> & { id: string }): PanelDefinition {
  return {
    title: overrides.id,
    description: `${overrides.id} description`,
    component: {} as PanelDefinition['component'],
    defaultLayout: { x: 0, y: 0, width: 400, height: 300 },
    category: 'system',
    ...overrides,
  };
}

const gateways = panel({
  id: 'gateways',
  title: 'Gateways',
  locked: true,
  defaultLayout: { x: 0, y: 0, width: '100%', height: 180 },
  componentConfigSchema: [{ key: 'compact', label: 'Compact', type: 'boolean', defaultValue: false }],
});
const health = panel({ id: 'health', title: 'Health', defaultLayout: { x: 0, y: 200, width: 400, height: 100 } });

const widget: CustomWidget = {
  id: 'w1',
  title: 'Load gauge',
  description: 'CPU load',
  type: 'config',
  dataSource: 'system',
  displayType: 'gauge',
  refreshInterval: 30,
};

function setCustomWidgets(customWidgets: CustomWidget[] | undefined) {
  useConfigStore.setState((s) => ({ config: { ...s.config, dashboard: { ...s.config.dashboard, customWidgets } } }));
}

function stored(pageId: string, overrides: Partial<PageLayout> = {}): PageLayout {
  return {
    pageId,
    version: 2,
    canvasWidth: 1200,
    canvasHeight: 800,
    snapGridSize: 16,
    panels: [],
    updatedAt: 0,
    ...overrides,
  };
}

beforeEach(() => {
  localStorage.clear();
  registerPanels('pp-source', [gateways, health]);
  registerPanels('pp-target', [panel({ id: 'own', defaultLayout: { x: 0, y: 0, width: 400, height: 200 } })]);
  setCustomWidgets([widget]);
});

afterEach(() => setCustomWidgets(undefined));

describe('instanceDefinition', () => {
  it('copies a built-in panel under the instance id', () => {
    const def = instanceDefinition({ id: 'inst-a', ref: 'pp-source:gateways' });
    expect(def).toMatchObject({
      id: 'inst-a',
      title: 'Gateways',
      description: 'gateways description',
      category: 'system',
      locked: false,
      source: { pageId: 'pp-source', panelId: 'gateways' },
      defaultLayout: { width: '50%', height: 180 },
      componentConfigSchema: gateways.componentConfigSchema,
    });
    expect(def?.component).not.toBe(gateways.component);
  });

  it('uses the instance title when set', () => {
    expect(instanceDefinition({ id: 'inst-a', ref: 'pp-source:gateways', title: 'Backup WAN' })?.title).toBe('Backup WAN');
  });

  it('keeps one component per source, so panels are not remounted', () => {
    const a = instanceDefinition({ id: 'inst-a', ref: 'pp-source:gateways' });
    const b = instanceDefinition({ id: 'inst-b', ref: 'pp-source:gateways' });
    expect(a?.component).toBe(b?.component);
    const w1 = instanceDefinition({ id: 'inst-c', ref: 'widget:w1' });
    const w2 = instanceDefinition({ id: 'inst-d', ref: 'widget:w1' });
    expect(w1?.component).toBe(w2?.component);
  });

  it('renders a custom widget with its title', () => {
    expect(instanceDefinition({ id: 'inst-w', ref: 'widget:w1' })).toMatchObject({
      id: 'inst-w',
      title: 'Load gauge',
      description: 'CPU load',
      category: 'custom',
      defaultLayout: { width: '50%', height: 240 },
    });
  });

  it('keeps a deleted custom widget as a "Widget removed" panel', () => {
    setCustomWidgets([]);
    expect(instanceDefinition({ id: 'inst-w', ref: 'widget:w1' })?.title).toBe('Widget removed');
  });

  it('skips refs that point at nothing', () => {
    expect(instanceDefinition({ id: 'inst-a', ref: 'pp-source:nope' })).toBeUndefined();
    expect(instanceDefinition({ id: 'inst-a', ref: 'no-such-page:gateways' })).toBeUndefined();
    expect(instanceDefinition({ id: 'inst-a', ref: 'garbage' })).toBeUndefined();
  });
});

describe('getPagePanelDefinitions', () => {
  it('lists registered panels, then usable instances', () => {
    const defs = getPagePanelDefinitions('pp-target', {
      instances: [
        { id: 'inst-a', ref: 'pp-source:gateways' },
        { id: 'inst-b', ref: 'pp-source:missing' },
        { id: 'inst-c', ref: 'widget:w1' },
        { id: 'own', ref: 'pp-source:health' } as never, // not an instance id
      ],
    });
    expect(defs.map((d) => d.id)).toEqual(['own', 'inst-a', 'inst-c']);
  });

  it('returns the registry list itself when there are no instances', () => {
    expect(getPagePanelDefinitions('pp-source', undefined)).toEqual([gateways, health]);
    expect(getPagePanelDefinitions('pp-source', { instances: [] })).toEqual([gateways, health]);
  });
});

describe('Settings > Dashboard ordering with instances', () => {
  it('lists instances and keeps their entries when another panel is hidden', () => {
    const layout = stored('pp-target', {
      instances: [{ id: 'inst-a', ref: 'pp-source:health' }],
      panels: [
        { id: 'own', x: 0, y: 0, width: 400, height: 200, visible: true },
        { id: 'inst-a', x: 0, y: 216, width: 300, height: 100, visible: true, componentConfig: { k: 1 } },
      ],
    });
    const defs = getPagePanelDefinitions('pp-target', layout);
    expect(orderPanels(layout, defs).map((p) => p.id)).toEqual(['own', 'inst-a']);
    const next = setPanelVisible(layout, defs, 'own', false);
    expect(next.instances).toEqual(layout.instances);
    expect(next.panels.find((p) => p.id === 'inst-a')).toMatchObject({ width: 300, componentConfig: { k: 1 } });
  });
});

describe('global defaults for instances', () => {
  it('use the key of the copied panel', () => {
    const def = instanceDefinition({ id: 'inst-a', ref: 'pp-source:gateways' })!;
    expect(globalDefaultsKey(def)).toBe('pp-source:gateways');
    const layout = withGlobalComponentDefaults(
      { id: 'inst-a', x: 0, y: 0, width: 400, height: 200, visible: true, componentConfig: { other: 1 } },
      def,
      { 'pp-source:gateways': { compact: true } },
    );
    expect(layout.componentConfig).toEqual({ compact: true, other: 1 });
  });
});

describe('resolvePanels', () => {
  it('places an instance with no stored entry below the other panels', () => {
    const defs = getPagePanelDefinitions('pp-target', { instances: [{ id: 'inst-a', ref: 'pp-source:health' }] });
    const resolved = resolvePanels(defs, stored('pp-target', { panels: [{ id: 'own', x: 0, y: 40, width: 400, height: 200, visible: true }] }));
    const instance = resolved.find((p) => p.definition.id === 'inst-a');
    expect(instance?.layout).toMatchObject({ x: 0, y: 256, width: '50%', height: 100, visible: true });
  });
});

describe('addInstance / removeInstance', () => {
  const ownEntry = { id: 'own', x: 0, y: 0, width: 400, height: 200, visible: true };

  it('saves a new instance with a visible entry at the bottom', () => {
    savePageLayout(stored('pp-target', { panels: [ownEntry] }));
    const instance = addInstance('pp-target', 'pp-source:gateways', undefined, { random: () => 0 });
    expect(instance).toEqual({ id: 'inst-aaaaaaaa', ref: 'pp-source:gateways' });

    const layout = loadPageLayout('pp-target', []);
    expect(layout.instances).toEqual([instance]);
    expect(layout.panels.find((p) => p.id === 'inst-aaaaaaaa')).toMatchObject({
      x: 0,
      y: 216,
      width: '50%',
      height: 180,
      visible: true,
    });
  });

  it('gives each copy of the same panel its own id and entry', () => {
    savePageLayout(stored('pp-target', { panels: [ownEntry] }));
    const first = addInstance('pp-target', 'pp-source:gateways');
    const second = addInstance('pp-target', 'pp-source:gateways', 'Second');
    expect(first?.id).not.toBe(second?.id);
    const layout = loadPageLayout('pp-target', []);
    const entries = layout.panels.filter((p) => p.id === first?.id || p.id === second?.id);
    expect(entries).toHaveLength(2);
    expect(entries[1].y).toBe(216 + 180 + 16);
    expect(layout.instances?.[1]).toMatchObject({ title: 'Second' });
  });

  it('works on a page with no saved layout yet', () => {
    const instance = addInstance('pp-target', 'widget:w1');
    expect(instance).toBeDefined();
    const layout = loadPageLayout('pp-target', []);
    // The default layout was saved with the instance added after the registered panel.
    expect(layout.panels.map((p) => p.id)).toEqual(['own', instance!.id]);
    expect(layout.defaultsVersion).toBeDefined();
  });

  it('refuses refs that point at nothing and saves nothing', () => {
    expect(addInstance('pp-target', 'pp-source:nope')).toBeUndefined();
    expect(addInstance('pp-target', 'widget:not-there')).toBeUndefined();
    expect(addInstance('pp-target', 'garbage')).toBeUndefined();
    expect(localStorage.getItem('pfsense-layout-pp-target')).toBeNull();
    expect(isInstanceRefAvailable('pp-source:health')).toBe(true);
  });

  it('removes an instance and its entry', () => {
    savePageLayout(stored('pp-target', { panels: [ownEntry] }));
    const instance = addInstance('pp-target', 'pp-source:health')!;
    expect(removeInstance('pp-target', instance.id)).toBe(true);
    const layout = loadPageLayout('pp-target', []);
    expect(layout.instances).toBeUndefined();
    expect(layout.panels.map((p) => p.id)).toEqual(['own']);
    expect(removeInstance('pp-target', instance.id)).toBe(false);
  });
});
