import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material';
import { useConfigStore } from '@/stores/configStore';
import { SIDEBAR_PINNED_KEY, useUiStore } from '@/stores/uiStore';
import type { NavPosition } from '../navModel';

vi.mock('@/health/HealthChip', () => ({ HealthChip: () => null }));
vi.mock('@/auth/useAuth', () => ({ useAuth: () => ({ user: null, logout: vi.fn() }) }));
vi.mock('@/components/shared/SearchPalette', () => ({ SearchPalette: () => null }));
vi.mock('@/components/StarterPrompt', () => ({ StarterPrompt: () => null }));

import { AppShell } from '../AppShell';

function renderShell(position: NavPosition | undefined, path = '/dashboard') {
  useConfigStore.getState().updateLayout({ navPosition: position });
  // A data router: the breadcrumbs read route matches.
  const router = createMemoryRouter(
    [{ element: <AppShell />, children: [{ path: '*', element: <div>Page body</div> }] }],
    { initialEntries: [path] },
  );
  return render(
    <ThemeProvider theme={createTheme()}>
      <RouterProvider router={router} />
    </ThemeProvider>,
  );
}

const mainNavs = () => screen.queryAllByRole('navigation', { name: 'Main navigation' });
const mainNav = () => {
  const navs = mainNavs();
  expect(navs).toHaveLength(1);
  return navs[0];
};
const main = () => getComputedStyle(screen.getByRole('main'));
const menuButton = () => screen.queryByRole('button', { name: 'toggle sidebar' });

/** Every media query matches: `down('md')` is true, as below the md breakpoint. */
function emulateSmallScreen() {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: true,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}

const originalMatchMedia = window.matchMedia;

beforeEach(() => {
  localStorage.removeItem(SIDEBAR_PINNED_KEY);
  useUiStore.setState({ sidebarPinned: false, sidebarOpen: true, mobileNavOpen: false, layoutEditMode: false });
  useConfigStore.setState({ baseConfig: null, storedOverrides: {} }, false);
  useConfigStore.getState().resetToDefaults();
});

afterEach(() => {
  window.matchMedia = originalMatchMedia;
});

describe('AppShell navigation position (desktop)', () => {
  it('left (default when unset): a fixed rail on the left edge, content pushed by margin-left', () => {
    renderShell(undefined);
    const style = getComputedStyle(mainNav());
    expect(style.position).toBe('fixed');
    expect(style.left).toBe('0px');
    expect(style.borderRightStyle).toBe('solid');
    expect(main().marginLeft).toBe('64px');
    expect(main().marginRight).toBe('0px');
    expect(menuButton()).toBeTruthy();
  });

  it('right: the same rail mirrored to the right edge, content pushed by margin-right', () => {
    renderShell('right');
    const nav = mainNav();
    const style = getComputedStyle(nav);
    expect(style.position).toBe('fixed');
    expect(style.right).toBe('0px');
    expect(['', 'auto']).toContain(style.left);
    expect(style.borderLeftStyle).toBe('solid');
    expect(main().marginRight).toBe('64px');
    expect(main().marginLeft).toBe('0px');
    // Same sidebar content: the section links are there.
    expect(within(nav).getAllByRole('button', { name: /Dashboard/ }).length).toBeGreaterThan(0);
  });

  it('right with the floating (relaxed) sidebar: gap on the right, padding moves to the right', () => {
    useConfigStore.getState().updateLayout({ preset: 'relaxed' });
    renderShell('right');
    const style = getComputedStyle(mainNav());
    expect(style.right).toBe('16px');
    expect(['', 'auto']).toContain(style.left);
    expect(main().paddingRight).toBe(`${260 + 32}px`);
    expect(main().paddingLeft).toBe('16px');
  });

  it('top: no fixed sidebar; a strip under the header with the active section marked', () => {
    renderShell('top', '/firewall');
    const nav = mainNav();
    expect(getComputedStyle(nav).position).not.toBe('fixed');
    expect(main().marginLeft).toBe('0px');
    expect(main().paddingLeft).toBe('0px');
    expect(within(nav).getByRole('link', { name: 'Firewall' }).getAttribute('aria-current')).toBe('page');
    expect(within(nav).getByRole('link', { name: 'Dashboard' }).getAttribute('aria-current')).toBeNull();
    // The strip lives in the main column, right after the header.
    expect(screen.getByRole('main').contains(nav)).toBe(true);
    expect(menuButton()).toBeNull();
  });

  it('bottom: no sidebar; a fixed dock and bottom padding reserved for it', () => {
    renderShell('bottom', '/vpn');
    const nav = mainNav();
    const style = getComputedStyle(nav);
    expect(style.position).toBe('fixed');
    expect(style.bottom).toBe('16px');
    expect(screen.getByRole('main').contains(nav)).toBe(false);
    expect(main().marginLeft).toBe('0px');
    expect(main().paddingBottom).toBe('92px');
    expect(within(nav).getByRole('link', { name: 'VPN' }).getAttribute('aria-current')).toBe('page');
    expect(menuButton()).toBeNull();
  });

  it('`[` pins the rail on the side positions and does nothing on top/bottom', () => {
    renderShell('top');
    fireEvent.keyDown(window, { key: '[' });
    expect(useUiStore.getState().sidebarPinned).toBe(false);
    expect(useUiStore.getState().sidebarOpen).toBe(true);
  });

  it('`[` still pins the rail when it sits on the right', () => {
    renderShell('right');
    fireEvent.keyDown(window, { key: '[' });
    expect(useUiStore.getState().sidebarPinned).toBe(true);
  });
});

describe('AppShell navigation position (below md)', () => {
  it.each<NavPosition | undefined>([undefined, 'left', 'right', 'top', 'bottom'])(
    '%s: keeps the overlay drawer and the header menu button, no desktop nav',
    (position) => {
      emulateSmallScreen();
      renderShell(position);
      expect(mainNavs()).toHaveLength(0);
      expect(menuButton()).toBeTruthy();
      expect(main().marginLeft).toBe('0px');
      expect(main().marginRight).toBe('0px');
      expect(main().paddingBottom).toBe('0px');
      // The drawer is the existing temporary MUI Drawer (kept mounted, closed).
      expect(document.querySelector('.MuiDrawer-root')).toBeTruthy();
    },
  );
});
