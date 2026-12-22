import { parse } from 'smol-toml';
import { customScenesSchema, loginSchema, type AppConfig, type CustomScene } from '@/config/schema';
import { mergeCustomShapes } from '@/layout/customShapes';
import { useConfigStore } from '@/stores/configStore';
import { mergeCustomPages } from '@/pages/custom/customPageRoutes';
import {
  DEFAULT_VIEW_ID,
  isLayoutViewsStorageKey,
  listViewPageIds,
  loadViewsState,
  switchView,
  writeViews,
} from '@/layout/layoutViews';
import { validatePack, checkPackSizeLimit } from './packSchema';
import type { PackPreferences, StarterPack } from './starters/types';

const LAYOUT_PREFIX = 'pfsense-layout-';

export interface ParseResult {
  ok: boolean;
  /** A LayoutPack, plus the starter extras (`preferences`, `views`) when the file has them. */
  pack?: StarterPack;
  error?: string;
}

/**
 * Parses and validates a TOML text as a LayoutPack.
 */
export function parsePack(text: string): ParseResult {
  const sizeCheck = checkPackSizeLimit(text);
  if (!sizeCheck.ok) {
    return { ok: false, error: sizeCheck.error };
  }

  let parsed: unknown;
  try {
    parsed = parse(text);
  } catch (e) {
    return {
      ok: false,
      error: `Invalid TOML: ${e instanceof Error ? e.message : String(e)}`,
    };
  }

  const validation = validatePack(parsed);
  if (!validation.ok || !validation.pack) {
    return { ok: false, error: validation.error };
  }

  return { ok: true, pack: validation.pack as StarterPack };
}

export type ApplyMode = 'merge' | 'replace';

/** What `applyPack` changed, for the UI to report. */
export interface ApplyPackSummary {
  /** Page layouts written (merge skips pages that already have one). */
  layouts: number;
  /** Custom pages added. */
  customPages: number;
  /** Custom widgets added or updated from the pack. */
  widgets: number;
  /** Panel shapes added or updated from the pack. */
  shapes: number;
  /** User-defined scenes added or updated from the pack; absent when it has none. */
  scenes?: number;
  /** Saved views written. */
  views: number;
  /** Dot paths of the preferences that were set, e.g. `layout.fontScale`, `menu.hidden`. */
  preferencesApplied: string[];
}

const LAYOUT_PREF_KEYS = ['preset', 'density', 'fontScale', 'tabOrientation', 'navPosition', 'fontFamily', 'panelShape', 'backdrop'] as const;
const MENU_LIST_KEYS = ['order', 'hidden', 'favorites'] as const;

/** Drops entries whose value is an empty object, as `setComponentDefaults` does. */
function withoutEmpty(configs: Record<string, Record<string, unknown>>): Record<string, Record<string, unknown>> {
  return Object.fromEntries(Object.entries(configs).filter(([, v]) => Object.keys(v).length > 0));
}

/**
 * Applies `preferences` through the config store's own actions (the ones Settings > UI Preferences
 * uses), so they end up as sparse user overrides over config.toml and Settings reset undoes them.
 */
function applyPreferences(prefs: PackPreferences | undefined, mode: ApplyMode): string[] {
  if (!prefs) return [];
  const applied: string[] = [];
  const store = useConfigStore.getState();
  const config = store.config;

  if (prefs.layout) {
    const patch: Partial<AppConfig['layout']> = {};
    for (const key of LAYOUT_PREF_KEYS) {
      const value = prefs.layout[key];
      if (value === undefined) continue;
      (patch as Record<string, unknown>)[key] = value;
      applied.push(`layout.${key}`);
    }
    if (prefs.layout.panelDefaults) {
      patch.panelDefaults = { ...(config.layout.panelDefaults ?? {}), ...prefs.layout.panelDefaults };
      applied.push('layout.panelDefaults');
    }
    const incoming = prefs.layout.componentConfigs;
    if (incoming) {
      let next: Record<string, Record<string, unknown>>;
      if (mode === 'replace') {
        next = { ...incoming };
      } else {
        next = { ...(config.layout.componentConfigs ?? {}) };
        for (const [key, values] of Object.entries(incoming)) next[key] = { ...(next[key] ?? {}), ...values };
      }
      patch.componentConfigs = withoutEmpty(next);
      applied.push('layout.componentConfigs');
    }
    if (Object.keys(patch).length > 0) store.updateLayout(patch);
  }

  if (prefs.menu) {
    const patch: Partial<AppConfig['menu']> = {};
    for (const key of MENU_LIST_KEYS) {
      const value = prefs.menu[key];
      if (value === undefined) continue;
      patch[key] = [...value];
      applied.push(`menu.${key}`);
    }
    if (prefs.menu.customLabels) {
      patch.customLabels =
        mode === 'replace'
          ? { ...prefs.menu.customLabels }
          : { ...(config.menu.customLabels ?? {}), ...prefs.menu.customLabels };
      applied.push('menu.customLabels');
    }
    if (Object.keys(patch).length > 0) store.updateMenu(patch);
  }

  if (prefs.login) {
    // Replace clears what the pack leaves out (a crawl from an earlier pack must not outlive it).
    const cleared = mode === 'replace' ? Object.fromEntries(Object.keys(loginSchema.shape).map((k) => [k, undefined])) : {};
    store.updateLogin({ ...cleared, ...prefs.login });
    applied.push('login');
  }
  if (prefs.brand) {
    store.updateBrand(prefs.brand);
    applied.push('brand');
  }

  return applied;
}

/**
 * Adds a pack's scenes to the user's by id. One that no longer fits (too many scenes, or too much picture
 * data for the browser's storage) is left out; a setting that names it then shows no scene.
 */
function mergeScenes(current: CustomScene[], incoming: CustomScene[]): { scenes: CustomScene[]; written: number } {
  let scenes = current;
  let written = 0;
  for (const scene of incoming) {
    const known = scenes.some((s) => s.id === scene.id);
    const next = known ? scenes.map((s) => (s.id === scene.id ? scene : s)) : [...scenes, scene];
    if (!customScenesSchema.safeParse(next).success) continue;
    scenes = next;
    written++;
  }
  return { scenes, written };
}

/**
 * Applies a validated pack (a LayoutPack, optionally with starter `preferences` and `views`).
 *
 * merge:
 *  - layouts: written only for pages that have no stored layout yet.
 *  - widgets: added by id (a widget with the same id is updated; your other widgets are kept).
 *  - customShapes: added by id, like widgets (in replace mode too, so your own shapes are never lost).
 *  - scenes: added by id, like widgets.
 *  - customPages: added after the existing ones (same id skipped, colliding URL slug renamed).
 *  - theme: shallow-merged over the current theme.
 *  - preferences: key by key; a key the pack leaves out is untouched. Scalars (preset, density,
 *    fontScale, tabOrientation) are set; menu.order / hidden / favorites are replaced as a whole;
 *    menu.customLabels are merged per menu id; layout.componentConfigs are merged per
 *    `pageId:panelId` key (the pack's values win field by field, other keys are kept).
 *  - views: appended to each page's saved views (fresh ids, taken names become "<name> (2)"); the
 *    active view does not change.
 *
 * replace:
 *  - layouts: every stored page layout is removed, then the pack's are written. Before that, a page
 *    whose active view is a saved one switches to Default (its on-screen layout is first saved back
 *    into that view), so saved views of other pages stay intact and consistent.
 *  - widgets and scenes: added by id, as in merge; yours are never removed.
 *  - customPages: replaced by the pack's list.  theme: replaced when the pack has one.
 *  - preferences: replaced for the keys the pack provides (componentConfigs and customLabels as a
 *    whole); keys it leaves out are untouched.
 *  - views: for every page the pack has a layout or views for, the saved views are replaced by the
 *    pack's (none if it has none) and Default is active, i.e. the pack's layout. Other pages' views
 *    are untouched.
 *
 * Preferences go through the config store actions, so they are sparse user overrides over
 * config.toml and Settings reset undoes them.
 */
export function applyPack(pack: StarterPack, mode: ApplyMode): ApplyPackSummary {
  // Write layouts to localStorage
  if (mode === 'replace') {
    // Leave every saved view consistent before its page's layout key goes away.
    for (const pageId of listViewPageIds()) {
      if (loadViewsState(pageId).activeId !== DEFAULT_VIEW_ID) switchView(pageId, DEFAULT_VIEW_ID);
    }
    // Clear existing layout keys first (saved views share the prefix but are not layouts).
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(LAYOUT_PREFIX) && !isLayoutViewsStorageKey(key)) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      localStorage.removeItem(key);
    }
  }

  let layoutsWritten = 0;
  for (const [pageId, layout] of Object.entries(pack.layouts)) {
    if (mode === 'merge') {
      const existingKey = `${LAYOUT_PREFIX}${pageId}`;
      if (localStorage.getItem(existingKey)) {
        continue; // skip existing in merge mode
      }
    }
    localStorage.setItem(`${LAYOUT_PREFIX}${pageId}`, JSON.stringify(layout));
    layoutsWritten++;
  }

  // Update config store
  const currentState = useConfigStore.getState();
  const currentConfig = currentState.config;

  // Pages keep their id (the layout key); a URL slug that would collide gets a fresh one.
  const existingPages = mode === 'replace' ? [] : (currentConfig.customPages ?? []);
  const customPages = mergeCustomPages(existingPages, pack.customPages ?? []);

  // Widgets are added by id; a widget with the same id as the pack's is updated, others are kept.
  const packWidgets = pack.widgets ?? [];
  const currentWidgets = currentConfig.dashboard.customWidgets ?? [];
  const widgetIds = new Set(packWidgets.map((w) => w.id));
  const customWidgets =
    packWidgets.length > 0 ? [...currentWidgets.filter((w) => !widgetIds.has(w.id)), ...packWidgets] : currentWidgets;

  const packShapes = pack.customShapes ?? [];
  // Scenes go in with the pages and widgets, before the preferences that may use them.
  const packScenes = pack.scenes ?? [];
  const merged = mergeScenes(currentConfig.scenes ?? [], packScenes);

  const nextConfig = {
    ...currentConfig,
    customPages,
    ...(packWidgets.length > 0 ? { dashboard: { ...currentConfig.dashboard, customWidgets } } : {}),
    ...(packShapes.length > 0 ? { customShapes: mergeCustomShapes(currentConfig.customShapes, packShapes) } : {}),
    ...(merged.written > 0 ? { scenes: merged.scenes } : {}),
    ...(pack.theme && mode === 'replace' ? { theme: pack.theme } : {}),
    ...(pack.theme && mode === 'merge' ? { theme: { ...currentConfig.theme, ...pack.theme } } : {}),
  };

  useConfigStore.setState({ config: nextConfig });

  const preferencesApplied = applyPreferences(pack.preferences, mode);

  let viewsWritten = 0;
  const packViews = pack.views ?? {};
  if (mode === 'replace') {
    const pages = new Set([...Object.keys(pack.layouts), ...Object.keys(packViews)]);
    for (const pageId of pages) {
      const list = packViews[pageId] ?? [];
      const result = writeViews(pageId, list, DEFAULT_VIEW_ID, { replace: true });
      if (result.ok) viewsWritten += list.length;
    }
  } else {
    for (const [pageId, list] of Object.entries(packViews)) {
      if (list.length === 0) continue;
      const result = writeViews(pageId, list);
      if (result.ok) viewsWritten += list.length;
    }
  }

  return {
    layouts: layoutsWritten,
    customPages: customPages.length - existingPages.length,
    widgets: packWidgets.length,
    shapes: packShapes.length,
    ...(packScenes.length > 0 ? { scenes: merged.written } : {}),
    views: viewsWritten,
    preferencesApplied,
  };
}
