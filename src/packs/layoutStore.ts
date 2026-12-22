import type { PageLayout } from '@/layout/types';
import { isLayoutViewsStorageKey } from '@/layout/layoutViews';

export const LAYOUT_STORAGE_PREFIX = 'pfsense-layout-';

const storageKey = (pageId: string) => `${LAYOUT_STORAGE_PREFIX}${pageId}`;

function isLayoutLike(value: unknown): value is PageLayout {
  return (
    typeof value === 'object' &&
    value !== null &&
    Array.isArray((value as { panels?: unknown }).panels)
  );
}

export function readStoredLayout(pageId: string): PageLayout | undefined {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(storageKey(pageId)) ?? 'null');
    return isLayoutLike(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

export function listStoredLayoutIds(): string[] {
  const ids: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    // Saved views (layoutViews.ts) share the prefix but are not page layouts.
    if (key?.startsWith(LAYOUT_STORAGE_PREFIX) && !isLayoutViewsStorageKey(key)) {
      ids.push(key.slice(LAYOUT_STORAGE_PREFIX.length));
    }
  }
  return ids;
}

export function readAllStoredLayouts(): Record<string, PageLayout> {
  const layouts: Record<string, PageLayout> = {};
  for (const id of listStoredLayoutIds()) {
    const layout = readStoredLayout(id);
    if (layout) layouts[id] = layout;
  }
  return layouts;
}

/** Throws when storage is full or unavailable, so callers can report it. */
export function writeStoredLayout(pageId: string, layout: PageLayout): void {
  localStorage.setItem(storageKey(pageId), JSON.stringify(layout));
}

export function removeAllStoredLayouts(): void {
  for (const id of listStoredLayoutIds()) localStorage.removeItem(storageKey(id));
}
