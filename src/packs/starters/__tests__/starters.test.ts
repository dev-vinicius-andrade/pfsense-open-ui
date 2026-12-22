import { describe, it, expect } from 'vitest';
// Side-effect imports: register every page's panels (and the core tab container) in the registry.
import '@/pages/dashboard/panels';
import '@/pages/firewall/panels';
import '@/pages/interfaces/panels';
import '@/pages/monitoring/panels';
import '@/pages/nat/panels';
import '@/pages/services/panels';
import '@/pages/system/panels';
import '@/pages/vpn/panels';
import '@/layout/core/corePanels';
import { STARTERS, getStarter } from '../index';
import type { StarterDefinition } from '../types';
import { validatePack } from '@/packs/packSchema';
import { parsePack } from '@/packs/packImport';
import { starterToToml } from '@/packs/starterToml';
import { getPagePanelDefinitions } from '@/layout/pagePanels';
import { isInstanceId } from '@/layout/panelInstances';
import { resolvePanelRef } from '@/layout/core/resolvePanelRef';
import { TAB_ORIENTATIONS, validatePanelRef } from '@/layout/core/tabContainerConfig';
import { CUSTOM_PAGE_PREFIX, TAB_CONTAINER_REF, customPageId } from '@/layout/contracts';
import { currentDefaultsVersion } from '@/layout/layoutDefaultsVersion';
import { resolvePanelWidth, resolvePanelX } from '@/layout/resolveWidth';
import { DEFAULT_NAV_ITEMS } from '@/components/layout/navConfig';
import { customPageSchema, type CustomWidget } from '@/config/schema';
import { colorSchemes } from '@/theme/schemes';
import { effectiveSlug, validateSlug } from '@/pages/custom/customPageRoutes';
import type { ComponentConfigField, PageLayout, PanelDefinition } from '@/layout/types';

const CANVAS = 1200;
const NAV_IDS = new Set(DEFAULT_NAV_ITEMS.map((item) => item.id));

/** Every layout a starter carries: active layouts and saved views, labelled for messages. */
function allLayouts(starter: StarterDefinition): Array<{ label: string; pageId: string; layout: PageLayout }> {
  const active = Object.entries(starter.pack.layouts).map(([pageId, layout]) => ({ label: `layouts.${pageId}`, pageId, layout }));
  const views = Object.entries(starter.pack.views ?? {}).flatMap(([pageId, list]) =>
    list.map((view) => ({ label: `views.${pageId}.${view.name}`, pageId, layout: view.layout })),
  );
  return [...active, ...views];
}

function definitionsFor(pageId: string, layout: PageLayout, widgets: CustomWidget[] = []): PanelDefinition[] {
  return getPagePanelDefinitions(pageId, layout, widgets);
}

function isValidValue(field: ComponentConfigField, value: unknown): boolean {
  switch (field.type) {
    case 'boolean':
      return typeof value === 'boolean';
    case 'number':
      return (
        typeof value === 'number' &&
        Number.isFinite(value) &&
        (field.min === undefined || value >= field.min) &&
        (field.max === undefined || value <= field.max)
      );
    case 'text':
      return typeof value === 'string';
    case 'select':
      return (field.options ?? []).some((option) => option.value === value);
    default:
      return false;
  }
}

interface Box {
  id: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

function toBox(panel: PageLayout['panels'][number]): Box {
  const left = resolvePanelX(panel.x, panel.xPct, CANVAS);
  const width = resolvePanelWidth(panel.width, CANVAS);
  if (typeof width !== 'number') throw new Error(`${panel.id}: width ${String(panel.width)} does not resolve to px`);
  return { id: panel.id, left, right: left + width, top: panel.y, bottom: panel.y + panel.height };
}

const overlaps = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

describe('STARTERS', () => {
  it('has the personas and concept layouts, unique ids, and getStarter finds each', () => {
    expect(STARTERS.map((s) => s.id)).toEqual([
      'specialist',
      'homelab',
      'junior',
      'wall',
      'cockpit',
      'ledger',
      'pocket',
      'terminal',
      'dock',
      'paper',
      'nightshift',
      'bridge',
      'reactor',
      'hangar',
      'saga',
      'door',
      'booth',
    ]);
    for (const starter of STARTERS) expect(getStarter(starter.id)).toBe(starter);
    expect(getStarter('nope')).toBeUndefined();
  });

  it('custom page ids and slugs are unique across all starters', () => {
    const pages = STARTERS.flatMap((s) => s.pack.customPages ?? []);
    expect(new Set(pages.map((p) => p.id)).size).toBe(pages.length);
    expect(new Set(pages.map(effectiveSlug)).size).toBe(pages.length);
  });

  it('is deterministic: every layout has updatedAt 0', () => {
    for (const starter of STARTERS) {
      for (const { label, layout } of allLayouts(starter)) {
        expect(layout.updatedAt, `${starter.id} ${label}`).toBe(0);
      }
    }
  });
});

describe.each(STARTERS.map((s) => [s.id, s] as const))('starter %s', (_id, starter) => {
  it('has display metadata and 4-6 highlights', () => {
    expect(starter.name.trim()).not.toBe('');
    expect(starter.tagline.trim()).not.toBe('');
    expect(starter.audience.trim()).not.toBe('');
    expect(starter.highlights.length).toBeGreaterThanOrEqual(4);
    expect(starter.highlights.length).toBeLessThanOrEqual(6);
    expect(starter.pack.pack.author).toBe('pfsense-open-ui');
    expect(starter.pack.pack.name).toBe(starter.name);
  });

  it('passes validatePack and keeps preferences and views', () => {
    const result = validatePack(starter.pack);
    expect(result.error).toBeUndefined();
    expect(result.ok).toBe(true);
    // Structural check in case the schema ever strips these silently.
    expect(result.pack?.preferences).toEqual(starter.pack.preferences);
    expect(Object.keys(result.pack?.views ?? {})).toEqual(Object.keys(starter.pack.views ?? {}));
    for (const [pageId, views] of Object.entries(starter.pack.views ?? {})) {
      const parsed = result.pack?.views?.[pageId] ?? [];
      expect(parsed.map((v) => v.name)).toEqual(views.map((v) => v.name));
      parsed.forEach((view, i) => expect(view.layout.panels).toEqual(views[i].layout.panels));
    }
    // Instances survive validation (the page layout schema is loose).
    for (const [pageId, layout] of Object.entries(starter.pack.layouts)) {
      expect((result.pack?.layouts[pageId] as PageLayout | undefined)?.instances).toEqual(layout.instances);
    }
  });

  it('round-trips through TOML export and import', () => {
    const parsed = parsePack(starterToToml(starter));
    expect(parsed.error).toBeUndefined();
    expect(parsed.pack?.layouts.dashboard.panels).toEqual(starter.pack.layouts.dashboard.panels);
    expect(parsed.pack?.customPages).toEqual(starter.pack.customPages);
    for (const [pageId, layout] of Object.entries(starter.pack.layouts)) {
      expect(parsed.pack?.layouts[pageId]?.panels, pageId).toEqual(layout.panels);
      expect(parsed.pack?.layouts[pageId]?.instances, pageId).toEqual(layout.instances);
    }
    expect(parsed.pack?.preferences).toEqual(starter.pack.preferences);
  });

  it('uses a real theme scheme that has the chosen mode', () => {
    const theme = starter.pack.theme;
    expect(theme).toBeDefined();
    const scheme = colorSchemes[theme!.scheme];
    expect(scheme, theme!.scheme).toBeDefined();
    if (theme!.mode === 'auto') {
      expect(scheme.light && scheme.dark, `${theme!.scheme} needs both modes for auto`).toBeTruthy();
    } else {
      expect(scheme[theme!.mode], `${theme!.scheme} has no ${theme!.mode} variant`).toBeDefined();
    }
  });

  it('every layout panel exists on its page (registered panel or resolvable instance)', () => {
    for (const { label, pageId, layout } of allLayouts(starter)) {
      expect(layout.pageId, label).toBe(pageId);
      const ids = new Set(definitionsFor(pageId, layout, starter.pack.widgets ?? []).map((d) => d.id));
      expect(ids.size, `${label}: page has no panels`).toBeGreaterThan(0);
      for (const panel of layout.panels) expect(ids.has(panel.id), `${label}: unknown panel ${panel.id}`).toBe(true);
      expect(new Set(layout.panels.map((p) => p.id)).size, `${label}: duplicate panel entries`).toBe(layout.panels.length);
    }
  });

  it('built-in page layouts place every registered panel, so none falls back to the default spot', () => {
    for (const { label, pageId, layout } of allLayouts(starter)) {
      if (pageId.startsWith(CUSTOM_PAGE_PREFIX)) continue;
      const placed = new Set(layout.panels.map((p) => p.id));
      for (const def of definitionsFor(pageId, layout, starter.pack.widgets ?? [])) expect(placed.has(def.id), `${label}: ${def.id} not placed`).toBe(true);
      expect(layout.defaultsVersion, label).toBe(currentDefaultsVersion(pageId));
    }
  });

  it('component config keys exist in the panel schema and values are valid', () => {
    for (const { label, pageId, layout } of allLayouts(starter)) {
      const defs = new Map(definitionsFor(pageId, layout, starter.pack.widgets ?? []).map((d) => [d.id, d]));
      for (const panel of layout.panels) {
        const def = defs.get(panel.id)!;
        if (!panel.componentConfig) continue;
        // The tab container has no schema; it is checked below.
        if (def.source && `${def.source.pageId}:${def.source.panelId}` === TAB_CONTAINER_REF) continue;
        const fields = new Map((def.componentConfigSchema ?? []).map((f) => [f.key, f]));
        for (const [key, value] of Object.entries(panel.componentConfig)) {
          const field = fields.get(key);
          expect(field, `${label}: ${panel.id} has no config key ${key}`).toBeDefined();
          expect(isValidValue(field!, value), `${label}: ${panel.id}.${key} = ${JSON.stringify(value)}`).toBe(true);
        }
      }
    }
  });

  it('panels respect their minimum size at a 1200px canvas', () => {
    for (const { label, pageId, layout } of allLayouts(starter)) {
      const defs = new Map(definitionsFor(pageId, layout, starter.pack.widgets ?? []).map((d) => [d.id, d]));
      for (const panel of layout.panels) {
        const def = defs.get(panel.id)!;
        const box = toBox(panel);
        if (def.minHeight) expect(panel.height, `${label}: ${panel.id} height`).toBeGreaterThanOrEqual(def.minHeight);
        if (def.minWidth) expect(box.right - box.left, `${label}: ${panel.id} width`).toBeGreaterThanOrEqual(def.minWidth);
        expect(box.left, `${label}: ${panel.id} left`).toBeGreaterThanOrEqual(0);
        expect(box.right, `${label}: ${panel.id} right`).toBeLessThanOrEqual(CANVAS);
      }
    }
  });

  it('no two panels overlap at a 1200px canvas (hidden ones included)', () => {
    for (const { label, layout } of allLayouts(starter)) {
      const boxes = layout.panels.map(toBox);
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          expect(overlaps(boxes[i], boxes[j]), `${label}: ${boxes[i].id} overlaps ${boxes[j].id}`).toBe(false);
        }
      }
      for (const panel of layout.panels.filter((p) => p.visible)) {
        expect(panel.y + panel.height, `${label}: ${panel.id} below canvas`).toBeLessThanOrEqual(layout.canvasHeight);
      }
    }
  });

  it('every instance is well formed and every tab container points at real panels', () => {
    for (const { label, layout } of allLayouts(starter)) {
      for (const instance of layout.instances ?? []) {
        expect(isInstanceId(instance.id), `${label}: ${instance.id}`).toBe(true);
        if (instance.ref.startsWith('widget:')) {
          const widgetId = instance.ref.slice('widget:'.length);
          expect((starter.pack.widgets ?? []).some((w) => w.id === widgetId), `${label}: widget ${widgetId} is not in the pack`).toBe(true);
        } else {
          expect(resolvePanelRef(instance.ref), `${label}: instance ref ${instance.ref}`).toBeDefined();
        }
        const entry = layout.panels.find((p) => p.id === instance.id);
        expect(entry, `${label}: instance ${instance.id} has no layout entry`).toBeDefined();
        if (instance.ref !== TAB_CONTAINER_REF) continue;

        const config = entry!.componentConfig as { orientation?: unknown; tabs?: unknown } | undefined;
        expect(TAB_ORIENTATIONS).toContain(config?.orientation);
        const tabs = config?.tabs as Array<{ id: string; label: string; panelRef: string }>;
        expect(Array.isArray(tabs) && tabs.length > 0, `${label}: tab container has no tabs`).toBe(true);
        expect(new Set(tabs.map((t) => t.id)).size, `${label}: duplicate tab ids`).toBe(tabs.length);
        for (const tab of tabs) {
          expect(tab.label.trim(), `${label}: tab ${tab.id} label`).not.toBe('');
          expect(validatePanelRef(tab.panelRef), `${label}: tab ${tab.id}`).toBeUndefined();
          expect(resolvePanelRef(tab.panelRef), `${label}: tab ref ${tab.panelRef}`).toBeDefined();
        }
      }
    }
  });

  it('custom pages are valid, have a layout, and their slugs pass the validator without colliding', () => {
    const pages = starter.pack.customPages ?? [];
    const slugs = pages.map(effectiveSlug);
    pages.forEach((page, i) => {
      expect(customPageSchema.safeParse(page).success, page.id).toBe(true);
      expect(page.slug, `${page.id} has an explicit slug`).toBeDefined();
      const others = slugs.filter((_, j) => j !== i);
      expect(validateSlug(page.slug!, others), page.id).toBeUndefined();
      expect(starter.pack.layouts[customPageId(page.id)], `${page.id} has no layout`).toBeDefined();
    });
    // No layout for a custom page the starter does not create.
    for (const pageId of Object.keys(starter.pack.layouts).filter((id) => id.startsWith(CUSTOM_PAGE_PREFIX))) {
      expect(pages.some((p) => customPageId(p.id) === pageId), `${pageId} has no custom page`).toBe(true);
    }
  });

  it('menu ids exist in DEFAULT_NAV_ITEMS and UI Preferences is never hidden', () => {
    const menu = starter.pack.preferences?.menu ?? {};
    const ids = [
      ...(menu.order ?? []),
      ...(menu.hidden ?? []),
      ...(menu.favorites ?? []),
      ...Object.keys(menu.customLabels ?? {}),
    ];
    for (const id of ids) expect(NAV_IDS.has(id), `unknown nav id ${id}`).toBe(true);
    expect(new Set(menu.order ?? []).size).toBe((menu.order ?? []).length);
    expect(menu.hidden ?? []).not.toContain('ui-preferences');
    for (const id of menu.favorites ?? []) expect(menu.hidden ?? []).not.toContain(id);
  });
});

describe('persona content', () => {
  it('specialist: dark, compact, Daily and Incident views, rules page under Firewall', () => {
    const s = getStarter('specialist')!;
    expect(s.pack.theme?.mode).toBe('dark');
    expect(s.pack.preferences?.layout).toMatchObject({ preset: 'enterprise', density: 'compact', fontScale: 0.95 });
    expect(s.pack.views?.dashboard.map((v) => v.name)).toEqual(['Daily', 'Incident']);
    expect(s.pack.views?.dashboard[0].layout).toEqual(s.pack.layouts.dashboard);
    expect(s.pack.customPages?.find((p) => p.slug === 'rules-review')?.parent).toBe('firewall');
    expect(s.pack.customPages?.find((p) => p.slug === 'traffic')?.parent).toBeUndefined();
  });

  it('homelab: relaxed, auto theme, VPN third in the menu, Home view equals the active dashboard', () => {
    const s = getStarter('homelab')!;
    expect(s.pack.theme?.mode).toBe('auto');
    expect(s.pack.preferences?.menu?.order?.indexOf('vpn')).toBe(2);
    expect(s.pack.views?.dashboard.map((v) => v.name)).toEqual(['Home']);
    expect(s.pack.views?.dashboard[0].layout).toEqual(s.pack.layouts.dashboard);
  });

  it.each([
    ['saga', 'starfield', 'Far Reach Station'],
    ['door', 'purple-door', 'The Apartment'],
    ['booth', 'pub', 'The Corner Booth'],
  ] as const)('%s: dresses the sign-in screen and the backdrop with its scene, names the app and lets the backdrop show through', (id, scene, brand) => {
    const prefs = getStarter(id)!.pack.preferences!;
    expect(prefs.login?.scene).toBe(scene);
    expect(prefs.layout?.backdrop).toBe(scene);
    expect(prefs.brand?.name).toBe(brand);
    expect(prefs.login?.title?.trim()).toBeTruthy();
    expect(prefs.login?.buttonLabel?.trim()).toBeTruthy();
    expect(prefs.layout?.panelDefaults?.opacity).toBeGreaterThanOrEqual(0.85);
    expect(prefs.layout?.panelDefaults?.opacity).toBeLessThan(1);
  });

  it('only the starfield starter carries an intro crawl', () => {
    expect(getStarter('saga')!.pack.preferences?.login?.crawl?.trim()).toBeTruthy();
    expect(getStarter('door')!.pack.preferences?.login?.crawl).toBeUndefined();
    expect(getStarter('booth')!.pack.preferences?.login?.crawl).toBeUndefined();
  });

  it('experience widgets are prefixed exp- and placed by the experience starters', () => {
    for (const id of ['saga', 'door', 'booth']) {
      const widgets = getStarter(id)!.pack.widgets ?? [];
      expect(widgets.length, id).toBeGreaterThan(0);
      for (const widget of widgets) expect(widget.id, id).toMatch(/^exp-/);
    }
  });

  it('junior: light, larger text, NAT and System hidden, a caveat note', () => {
    const s = getStarter('junior')!;
    expect(s.pack.theme?.mode).toBe('light');
    expect(s.pack.preferences?.layout?.fontScale).toBe(1.1);
    expect(s.pack.preferences?.menu?.hidden).toEqual(['nat', 'settings']);
    expect(s.note).toMatch(/not security/);
  });
});
