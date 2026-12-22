import { useCallback } from 'react';
import { useMediaQuery, useTheme } from '@mui/material';
import { useUiStore } from '@/stores/uiStore';
import { useConfigStore } from '@/stores/configStore';
import { DEFAULT_NAV_POSITION, navUsesSidebar, useNavPosition, type NavPosition } from './navModel';

export type NavToggleAction = 'mobile-drawer' | 'pin-rail' | 'collapse-sidebar' | 'none';

/**
 * What the header menu button (and the `[` shortcut) does:
 * - below md: open/close the overlay drawer (always starts closed);
 * - desktop, nav on top or bottom: nothing (there is no sidebar to toggle);
 * - desktop, enterprise preset: pin the hover rail open, or unpin it back to hover mode;
 * - desktop, other presets: collapse/expand the sidebar.
 */
export function navToggleAction(
  isMobile: boolean,
  isEnterprise: boolean,
  navPosition: NavPosition = DEFAULT_NAV_POSITION,
): NavToggleAction {
  if (isMobile) return 'mobile-drawer';
  if (!navUsesSidebar(navPosition)) return 'none';
  return isEnterprise ? 'pin-rail' : 'collapse-sidebar';
}

/** Runs the toggle against the ui store. */
export function runNavToggle(action: NavToggleAction): void {
  if (action === 'none') return;
  const state = useUiStore.getState();
  if (action === 'mobile-drawer') state.setMobileNavOpen(!state.mobileNavOpen);
  else if (action === 'pin-rail') state.toggleSidebarPinned();
  else state.toggleSidebar();
}

/**
 * Enterprise rail geometry. The rail is position: fixed. Unpinned, the content margin is
 * the collapsed width and hovering widens the rail over the content (it does not push it);
 * pinned, the rail stays expanded and the margin follows the expanded width, so nothing is covered.
 */
export function enterpriseRail(
  pinned: boolean,
  hovered: boolean,
  widths: { sidebarWidth: number; sidebarCollapsedWidth: number },
): { expanded: boolean; railWidth: number; contentMargin: number } {
  const expanded = pinned || hovered;
  return {
    expanded,
    railWidth: expanded ? widths.sidebarWidth : widths.sidebarCollapsedWidth,
    contentMargin: pinned ? widths.sidebarWidth : widths.sidebarCollapsedWidth,
  };
}

export function useNavToggle(): () => void {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const isEnterprise = useConfigStore((s) => (s.config.layout.preset ?? 'enterprise') === 'enterprise');
  const navPosition = useNavPosition();

  return useCallback(() => {
    runNavToggle(navToggleAction(isMobile, isEnterprise, navPosition));
  }, [isMobile, isEnterprise, navPosition]);
}
