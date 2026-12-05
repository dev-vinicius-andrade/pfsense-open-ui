/**
 * Shared contracts for the customization features (custom pages, widget
 * catalog, tab container, layout packs). Owned by the orchestrator; developers
 * implement against these and must not change them without review.
 */
import type { PanelDefinition, PageLayout } from './types';
import type { AppConfig, CustomPage } from '@/config/schema';

// --- Widget catalog (package 2) ---

/** A panel from any page, addressable globally as `<sourcePageId>:<panelId>`. */
export interface CatalogEntry {
  ref: string; // `${sourcePageId}:${definition.id}`
  sourcePageId: string;
  definition: PanelDefinition;
}

export type GetPanelCatalog = () => CatalogEntry[];
export type ResolveCatalogRef = (ref: string) => CatalogEntry | undefined;

/** Prefix for page ids of user-created pages, so they never collide with built-in ones. */
export const CUSTOM_PAGE_PREFIX = 'custom:';
export const customPageId = (id: string) => `${CUSTOM_PAGE_PREFIX}${id}`;

// --- Tab container (package 3) ---

/** Stored in the container panel's componentConfig. */
export interface TabContainerConfig {
  orientation: 'top' | 'bottom' | 'left' | 'right';
  tabs: Array<{ id: string; label: string; panelRef: string /* CatalogEntry.ref */ }>;
}
export const TAB_CONTAINER_REF = 'core:tab-container';

// --- Layout packs (package 4) ---

export const PACK_FORMAT_VERSION = 1;

/** Serialized as TOML; also a valid partial config.toml. */
export interface LayoutPack {
  pack: { formatVersion: number; name: string; author?: string; description?: string };
  customPages?: CustomPage[];
  layouts: Record<string, PageLayout>;
  theme?: AppConfig['theme'];
}

/** Gallery index at <repo>/index.json on raw.githubusercontent.com. */
export interface GalleryIndex {
  formatVersion: number;
  packs: Array<{ id: string; name: string; author: string; description: string; path: string; tags?: string[] }>;
}
