import { widgetRef } from './panelInstances';
import type { PanelDefinition, PanelLayout } from './types';

/** One card in the Add widget gallery: a panel registered on the current page. */
export interface GalleryItem {
  id: string;
  title: string;
  description: string;
  category: string;
  /** `hidden` panels can be added back; `visible` ones are already on the page. */
  status: 'visible' | 'hidden';
}

export interface GalleryFilter {
  query: string;
  /** Category to keep, or `null` for every category. */
  category: string | null;
}

export interface GalleryGroups {
  hidden: GalleryItem[];
  visible: GalleryItem[];
}

/** Cards for every panel on the page, in the order given (the page's resolved order). */
export function buildGalleryItems(
  panels: ReadonlyArray<{ definition: PanelDefinition; layout: PanelLayout }>,
): GalleryItem[] {
  return panels.map(({ definition, layout }) => ({
    id: definition.id,
    title: definition.title,
    description: definition.description ?? '',
    category: definition.category ?? '',
    status: layout.visible ? 'visible' : 'hidden',
  }));
}

/** Distinct non-empty categories, sorted alphabetically. */
export function galleryCategories(items: ReadonlyArray<{ category: string }>): string[] {
  return [...new Set(items.map((item) => item.category).filter((c) => c.trim() !== ''))].sort((a, b) =>
    a.localeCompare(b),
  );
}

/** Human label for a category id: `vpn` -> `VPN`, `network` -> `Network`. */
export function categoryLabel(category: string): string {
  const upper = new Set(['vpn', 'dns', 'nat', 'arp']);
  if (upper.has(category.toLowerCase())) return category.toUpperCase();
  return category
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

interface Searchable {
  title: string;
  description: string;
  category: string;
  /** Extra searchable text, e.g. the source page of a catalog panel. */
  group?: string;
}

/**
 * Items matching the filter. Every whitespace-separated word of the query must appear
 * (case-insensitive) in the title, description, category or group.
 */
export function filterGalleryItems<T extends Searchable>(items: ReadonlyArray<T>, filter: GalleryFilter): T[] {
  const words = filter.query.toLowerCase().split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    if (filter.category != null && item.category !== filter.category) return false;
    if (words.length === 0) return true;
    const haystack = `${item.title} ${item.description} ${item.category} ${item.group ?? ''}`.toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}

/**
 * A card that places a new panel instance: a custom widget (`widget:<id>`) or a copy of a
 * registered panel (`<sourcePageId>:<panelId>`).
 */
export interface InstanceGalleryItem {
  ref: string;
  title: string;
  description: string;
  category: string;
  /** Source page title for catalog panels; empty for custom widgets. */
  group: string;
  /** Short type label shown on the card, e.g. "Config widget". */
  typeLabel?: string;
  /** The page already shows this panel or widget, so adding places another copy. */
  onPage: boolean;
}

const WIDGET_TYPE_LABELS: Record<string, string> = {
  config: 'Config widget',
  template: 'Template widget',
};

/** Cards for the user's custom widgets, in config order. */
export function buildCustomWidgetItems(
  widgets: ReadonlyArray<{ id: string; title: string; description?: string; type: string }>,
  refsOnPage: ReadonlySet<string>,
  category: string,
): InstanceGalleryItem[] {
  return widgets.map((widget) => {
    const ref = widgetRef(widget.id);
    return {
      ref,
      title: widget.title,
      description: widget.description ?? '',
      category,
      group: '',
      typeLabel: WIDGET_TYPE_LABELS[widget.type] ?? widget.type,
      onPage: refsOnPage.has(ref),
    };
  });
}

/** Cards for every catalog panel, in catalog order, each labelled with its source page. */
export function buildCatalogItems(
  catalog: ReadonlyArray<{ ref: string; sourcePageId: string; definition: PanelDefinition }>,
  refsOnPage: ReadonlySet<string>,
  pageTitle: (pageId: string) => string,
): InstanceGalleryItem[] {
  return catalog.map(({ ref, sourcePageId, definition }) => ({
    ref,
    title: definition.title,
    description: definition.description ?? '',
    category: definition.category ?? '',
    group: pageTitle(sourcePageId),
    onPage: refsOnPage.has(ref),
  }));
}

/** Items grouped by `group`, groups in order of first appearance. */
export function groupBySource(items: ReadonlyArray<InstanceGalleryItem>): Array<[string, InstanceGalleryItem[]]> {
  const groups = new Map<string, InstanceGalleryItem[]>();
  for (const item of items) {
    const list = groups.get(item.group);
    if (list) list.push(item);
    else groups.set(item.group, [item]);
  }
  return Array.from(groups.entries());
}

/** Split items into the gallery sections, keeping their order. */
export function groupGalleryItems(items: ReadonlyArray<GalleryItem>): GalleryGroups {
  return {
    hidden: items.filter((item) => item.status === 'hidden'),
    visible: items.filter((item) => item.status === 'visible'),
  };
}
