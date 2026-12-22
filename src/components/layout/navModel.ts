/**
 * Shared navigation model: the items every navigation surface shows (side rail, mobile drawer,
 * top bar, bottom dock), resolved once from config so each surface only decides how to draw them.
 */
import { useMemo } from 'react';
import type React from 'react';
import DashboardIcon from '@mui/icons-material/Dashboard';
import { useConfigStore } from '@/stores/configStore';
import { customPagePath } from '@/pages/custom/customPageRoutes';
import type { AppConfig, CustomPage } from '@/config/schema';
import { DEFAULT_NAV_ITEMS } from './navConfig';
import { getIcon } from './iconRegistry';
import { getPageById } from './pageRegistry';

/** One navigable entry, with the user's label and icon overrides already applied. */
export interface NavLinkItem {
  id: string;
  label: string;
  path: string;
  iconKey: string;
}

/** Where the main navigation sits on desktop (>= md). Below md the overlay drawer is always used. */
export type NavPosition = NonNullable<AppConfig['layout']['navPosition']>;

export const DEFAULT_NAV_POSITION: NavPosition = 'left';

/** Accessible name shared by every desktop navigation landmark (rail, top bar, dock). */
export const MAIN_NAV_LABEL = 'Main navigation';

/** Bottom dock geometry: the dock's outer height and its gap to the viewport edge. */
export const DOCK_HEIGHT = 60;
export const DOCK_GAP = 16;
/** Bottom padding the content needs so nothing hides behind the dock. */
export const DOCK_RESERVED_SPACE = DOCK_HEIGHT + DOCK_GAP * 2;
/** Space between the dock's edge and its buttons. */
export const DOCK_PADDING = 8;

/**
 * Corner radius of the dock, following the theme's corner radius: a full pill with the default
 * theme (8px), sharper with sharper themes, never rounder than half the dock height.
 */
export function dockRadius(themeRadius: number | string): number {
  const base = typeof themeRadius === 'number' ? themeRadius : Number.parseFloat(themeRadius);
  if (!Number.isFinite(base)) return DOCK_HEIGHT / 2;
  return Math.min(Math.max(base * 4, 0), DOCK_HEIGHT / 2);
}

/** Stable module-level fallback so the store selector never allocates per render. */
const EMPTY_CUSTOM_PAGES: CustomPage[] = [];

/** The configured navigation position, `left` when unset. */
export function useNavPosition(): NavPosition {
  return useConfigStore((state) => state.config.layout.navPosition ?? DEFAULT_NAV_POSITION);
}

/** Left and right keep a side rail; top and bottom replace it with a bar or a dock. */
export function navUsesSidebar(position: NavPosition): boolean {
  return position === 'left' || position === 'right';
}

/** The icon component for an icon key, with the dashboard icon as fallback. */
export function navIconComponent(iconKey: string): React.ElementType {
  return getIcon(iconKey, DashboardIcon);
}

/**
 * Whether a nav entry is the current page. Sections match their sub-pages (prefix);
 * custom pages match exactly, as in the sidebar.
 */
export function isNavPathActive(pathname: string, path: string, exact = false): boolean {
  return exact ? pathname === path : pathname.startsWith(path);
}

/**
 * Resolve nav items with config overrides applied.
 * Returns items in configured order, with hidden items removed,
 * and custom labels/icons applied.
 */
export function useResolvedNavItems(): NavLinkItem[] {
  const menuConfig = useConfigStore((state) => state.config.menu);

  return useMemo(() => {
    const hiddenSet = new Set(menuConfig.hidden ?? []);
    const orderArray = menuConfig.order ?? [];
    const customLabels = menuConfig.customLabels ?? {};
    const customIcons = menuConfig.customIcons ?? {};

    // Apply overrides to each default item
    const overriddenItems = DEFAULT_NAV_ITEMS.map((item) => ({
      ...item,
      label: customLabels[item.id] ?? item.label,
      iconKey: customIcons[item.id] ?? item.icon,
    }));

    // Filter out hidden items
    const visibleItems = overriddenItems.filter((item) => !hiddenSet.has(item.id));

    // Sort by configured order; items not in order array appear at end in default order
    if (orderArray.length > 0) {
      const orderIndex = new Map(orderArray.map((id, index) => [id, index]));
      visibleItems.sort((a, b) => {
        const aIndex = orderIndex.get(a.id);
        const bIndex = orderIndex.get(b.id);
        if (aIndex !== undefined && bIndex !== undefined) return aIndex - bIndex;
        if (aIndex !== undefined) return -1;
        if (bIndex !== undefined) return 1;
        return 0;
      });
    }

    return visibleItems;
  }, [menuConfig]);
}

/**
 * Resolve favorite nav items from config.
 * Supports both top-level nav items and sub-pages from PAGE_REGISTRY.
 * Invalid IDs are silently ignored.
 */
export function useFavoriteNavItems(): NavLinkItem[] {
  const menuConfig = useConfigStore((state) => state.config.menu);
  const resolvedItems = useResolvedNavItems();

  return useMemo(() => {
    const favoriteIds = menuConfig.favorites ?? [];
    if (favoriteIds.length === 0) return [];

    const allItemsMap = new Map(
      DEFAULT_NAV_ITEMS.map((item) => [
        item.id,
        {
          ...item,
          label: menuConfig.customLabels?.[item.id] ?? item.label,
          iconKey: menuConfig.customIcons?.[item.id] ?? item.icon,
        },
      ]),
    );

    const resolvedMap = new Map(resolvedItems.map((item) => [item.id, item]));

    const favorites: NavLinkItem[] = [];
    for (const id of favoriteIds) {
      const resolved = resolvedMap.get(id);
      if (resolved) {
        favorites.push(resolved);
        continue;
      }
      const allItem = allItemsMap.get(id);
      if (allItem) {
        favorites.push(allItem);
        continue;
      }
      // Check PAGE_REGISTRY for sub-pages
      const pageEntry = getPageById(id);
      if (pageEntry) {
        favorites.push({
          id: pageEntry.id,
          label: menuConfig.customLabels?.[pageEntry.id] ?? pageEntry.label,
          path: pageEntry.path,
          iconKey: menuConfig.customIcons?.[pageEntry.id] ?? pageEntry.icon,
        });
      }
    }

    return favorites;
  }, [menuConfig, resolvedItems]);
}

/**
 * Resolve custom pinned sidebar items from config.menu.customItems.
 * Each item references a PAGE_REGISTRY entry with optional label/icon overrides.
 */
export function useCustomSidebarItems(): NavLinkItem[] {
  const menuConfig = useConfigStore((state) => state.config.menu);

  return useMemo(() => {
    const customItems = menuConfig.customItems ?? [];
    if (customItems.length === 0) return [];

    const result: NavLinkItem[] = [];
    for (const item of customItems) {
      const pageEntry = getPageById(item.id);
      if (!pageEntry) continue;
      result.push({
        id: pageEntry.id,
        label: item.label ?? pageEntry.label,
        path: pageEntry.path,
        iconKey: item.icon ?? pageEntry.icon,
      });
    }

    return result;
  }, [menuConfig]);
}

/** The user's own pages ("My Pages"), as nav entries pointing at their current URL. */
export function useCustomPageNavItems(): NavLinkItem[] {
  const customPages = useConfigStore((state) => state.config.customPages ?? EMPTY_CUSTOM_PAGES);

  return useMemo(
    () =>
      customPages.map((page) => ({
        id: page.id,
        label: page.title,
        path: customPagePath(page),
        iconKey: page.icon,
      })),
    [customPages],
  );
}
