import { describe, it, expect, beforeEach } from 'vitest';
import { enterpriseRail, navToggleAction, runNavToggle } from '../useNavToggle';
import { SIDEBAR_PINNED_KEY, useUiStore } from '@/stores/uiStore';

const WIDTHS = { sidebarWidth: 260, sidebarCollapsedWidth: 64 };

describe('navToggleAction', () => {
  it('opens the overlay drawer below md, whatever the preset', () => {
    expect(navToggleAction(true, true)).toBe('mobile-drawer');
    expect(navToggleAction(true, false)).toBe('mobile-drawer');
  });

  it('pins the rail on the desktop enterprise preset', () => {
    expect(navToggleAction(false, true)).toBe('pin-rail');
  });

  it('collapses the sidebar on other desktop presets (unchanged)', () => {
    expect(navToggleAction(false, false)).toBe('collapse-sidebar');
  });

  it('keeps the side-rail behaviour when the nav sits on the right', () => {
    expect(navToggleAction(false, true, 'right')).toBe('pin-rail');
    expect(navToggleAction(false, false, 'right')).toBe('collapse-sidebar');
  });

  it('does nothing on desktop when the nav is a top bar or bottom dock', () => {
    expect(navToggleAction(false, true, 'top')).toBe('none');
    expect(navToggleAction(false, false, 'bottom')).toBe('none');
  });

  it('still opens the drawer below md whatever the position', () => {
    expect(navToggleAction(true, true, 'top')).toBe('mobile-drawer');
    expect(navToggleAction(true, false, 'bottom')).toBe('mobile-drawer');
  });
});

describe('runNavToggle', () => {
  beforeEach(() => {
    localStorage.removeItem(SIDEBAR_PINNED_KEY);
    useUiStore.setState({ sidebarPinned: false, sidebarOpen: true, mobileNavOpen: false });
  });

  it('pin-rail pins, then unpins, and persists to localStorage', () => {
    runNavToggle('pin-rail');
    expect(useUiStore.getState().sidebarPinned).toBe(true);
    expect(localStorage.getItem(SIDEBAR_PINNED_KEY)).toBe('true');
    // Does not touch the relaxed-preset state
    expect(useUiStore.getState().sidebarOpen).toBe(true);

    runNavToggle('pin-rail');
    expect(useUiStore.getState().sidebarPinned).toBe(false);
    expect(localStorage.getItem(SIDEBAR_PINNED_KEY)).toBe('false');
  });

  it('collapse-sidebar toggles sidebarOpen only', () => {
    runNavToggle('collapse-sidebar');
    expect(useUiStore.getState().sidebarOpen).toBe(false);
    expect(useUiStore.getState().sidebarPinned).toBe(false);
  });

  it('none leaves every nav state alone', () => {
    runNavToggle('none');
    expect(useUiStore.getState()).toMatchObject({ sidebarPinned: false, sidebarOpen: true, mobileNavOpen: false });
    expect(localStorage.getItem(SIDEBAR_PINNED_KEY)).toBeNull();
  });

  it('mobile-drawer toggles the overlay drawer only', () => {
    runNavToggle('mobile-drawer');
    expect(useUiStore.getState().mobileNavOpen).toBe(true);
    expect(useUiStore.getState().sidebarPinned).toBe(false);
    runNavToggle('mobile-drawer');
    expect(useUiStore.getState().mobileNavOpen).toBe(false);
  });
});

describe('enterpriseRail', () => {
  it('unpinned: collapsed rail, content margin = collapsed width', () => {
    expect(enterpriseRail(false, false, WIDTHS)).toEqual({ expanded: false, railWidth: 64, contentMargin: 64 });
  });

  it('unpinned + hover: rail expands over the content, margin stays collapsed', () => {
    expect(enterpriseRail(false, true, WIDTHS)).toEqual({ expanded: true, railWidth: 260, contentMargin: 64 });
  });

  it('pinned: rail expanded and content margin = expanded width (hover or not)', () => {
    expect(enterpriseRail(true, false, WIDTHS)).toEqual({ expanded: true, railWidth: 260, contentMargin: 260 });
    expect(enterpriseRail(true, true, WIDTHS)).toEqual({ expanded: true, railWidth: 260, contentMargin: 260 });
  });
});
