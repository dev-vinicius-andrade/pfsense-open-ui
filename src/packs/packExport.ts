import { stringify } from 'smol-toml';
import type { LayoutPack } from '@/layout/contracts';
import { PACK_FORMAT_VERSION } from '@/layout/contracts';
import type { PageLayout } from '@/layout/types';
import { useConfigStore } from '@/stores/configStore';

const LAYOUT_PREFIX = 'pfsense-layout-';

export interface ExportSelection {
  pageIds: string[];
  includeTheme: boolean;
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
function toTomlSafe(value: unknown): unknown {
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

  const pack: LayoutPack = {
    pack: {
      formatVersion: PACK_FORMAT_VERSION,
      name: 'My Layout Pack',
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

  const safe = toTomlSafe(pack) as Record<string, unknown>;
  return stringify(safe);
}