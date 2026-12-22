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
export function galleryCategories(items: ReadonlyArray<GalleryItem>): string[] {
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

/**
 * Items matching the filter. Every whitespace-separated word of the query must appear
 * (case-insensitive) in the title, description or category.
 */
export function filterGalleryItems(items: ReadonlyArray<GalleryItem>, filter: GalleryFilter): GalleryItem[] {
  const words = filter.query.toLowerCase().split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    if (filter.category != null && item.category !== filter.category) return false;
    if (words.length === 0) return true;
    const haystack = `${item.title} ${item.description} ${item.category}`.toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}

/** Split items into the gallery sections, keeping their order. */
export function groupGalleryItems(items: ReadonlyArray<GalleryItem>): GalleryGroups {
  return {
    hidden: items.filter((item) => item.status === 'hidden'),
    visible: items.filter((item) => item.status === 'visible'),
  };
}
