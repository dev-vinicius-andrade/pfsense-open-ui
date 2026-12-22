import { stringify } from 'smol-toml';
import { PACK_FORMAT_VERSION } from '@/layout/contracts';
import type { PageLayout } from '@/layout/types';
import { shapesForPack } from '@/layout/customShapes';
import { useConfigStore } from '@/stores/configStore';
import type { PackPreferences, PackView, StarterPack } from './starters/types';

const LAYOUT_PREFIX = 'pfsense-layout-';

export interface ExportSelection {
  pageIds: string[];
  includeTheme: boolean;
  /** Adds your own panel shapes, and the panel shape in use. */
  includeShapes?: boolean;
  /** Written as `[preferences]` when given and not empty. */
  preferences?: PackPreferences;
  /** Ids of the user's scenes to include. Scenes that `preferences` use are included anyway. */
  sceneIds?: string[];
  /** Pack name; default "My Layout Pack". */
  name?: string;
  /** pageId -> saved views; pages with no views are left out. */
  views?: Record<string, PackView[]>;
}

/** Reads page layouts from localStorage keys matching pfsense-layout-*. */
function readStoredLayouts(pageIds: string[]): Record<string, PageLayout> {
  const layouts: Record<string, PageLayout> = {};
  for (const pageId of pageIds) {
    const key = `${LAYOUT_PREFIX}${pageId}`;
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        layouts[pageId] = JSON.parse(raw) as PageLayout;
      }
    } catch {
      // Skip corrupt entries
    }
  }
  return layouts;
}

/** Strips null/undefined values that TOML cannot represent. */
export function toTomlSafe(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.filter((v) => v !== null && v !== undefined).map(toTomlSafe);
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, v]) => v !== null && v !== undefined)
        .map(([k, v]) => [k, toTomlSafe(v)]),
    );
  }
  return value;
}

/**
 * Exports selected pages and optional theme as a TOML layout pack string.
 */
export function exportPack(selection: ExportSelection): string {
  const config = useConfigStore.getState().config;
  const layouts = readStoredLayouts(selection.pageIds);

  const pack: StarterPack = {
    pack: {
      formatVersion: PACK_FORMAT_VERSION,
      name: selection.name ?? 'My Layout Pack',
    },
    layouts,
  };

  const customPages = config.customPages?.filter((p) =>
    selection.pageIds.some((id) => id.startsWith('custom:') && id.endsWith(p.id)),
  );
  if (customPages && customPages.length > 0) {
    pack.customPages = customPages;
  }

  if (selection.includeTheme) {
    pack.theme = config.theme;
  }

  if (selection.preferences && Object.keys(selection.preferences).length > 0) {
    pack.preferences = selection.preferences;
  }

  if (selection.includeShapes) {
    const { customShapes, layout } = config;
    if (customShapes && customShapes.length > 0) pack.customShapes = shapesForPack(customShapes, layout.panelShape);
    if (layout.panelShape) {
      pack.preferences = {
        ...pack.preferences,
        layout: { panelShape: layout.panelShape, ...pack.preferences?.layout },
      };
    }
  }

  const used = [selection.preferences?.layout?.backdrop, selection.preferences?.login?.scene];
  const scenes = (config.scenes ?? []).filter((s) => selection.sceneIds?.includes(s.id) || used.includes(`custom:${s.id}`));
  if (scenes.length > 0) {
    pack.scenes = scenes;
  }

  const views = Object.fromEntries(
    Object.entries(selection.views ?? {}).filter(([, list]) => list.length > 0),
  );
  if (Object.keys(views).length > 0) {
    pack.views = views;
  }

  const safe = toTomlSafe(pack) as Record<string, unknown>;
  return stringify(safe);
}