import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material';
import { useConfigStore } from '@/stores/configStore';
import { DEFAULT_NAV_ITEMS } from '../navConfig';
import { DOCK_HEIGHT, dockRadius } from '../navModel';
import { BottomDock } from '../BottomDock';

function renderAt(path: string, borderRadius = 8) {
  return render(
    <ThemeProvider theme={createTheme({ shape: { borderRadius } })}>
      <MemoryRouter initialEntries={[path]}>
        <BottomDock />
      </MemoryRouter>
    </ThemeProvider>,
  );
}

const nav = () => screen.getByRole('navigation', { name: 'Main navigation' });

beforeEach(() => {
  localStorage.clear();
  useConfigStore.setState({ baseConfig: null, storedOverrides: {} }, false);
  useConfigStore.getState().resetToDefaults();
  useConfigStore.getState().addCustomPage({ id: 'lab', title: 'Lab', icon: 'Router', slug: 'lab' });
});

describe('BottomDock', () => {
  it('shows every section as an icon link named by its label, and marks the current one', () => {
    renderAt('/vpn/wireguard');
    const sections = within(nav()).getByRole('list', { name: 'Sections' });
    const links = within(sections).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('aria-label'))).toEqual(DEFAULT_NAV_ITEMS.map((item) => item.label));
    expect(within(sections).getByRole('link', { name: 'VPN' }).getAttribute('aria-current')).toBe('page');
    expect(within(sections).getByRole('link', { name: 'Dashboard' }).getAttribute('aria-current')).toBeNull();
    // Icons only: the label is not rendered as text.
    expect(within(sections).queryByText('Dashboard')).toBeNull();
  });

  it('floats fixed at the bottom of the viewport, centred', () => {
    renderAt('/dashboard');
    const style = getComputedStyle(nav());
    expect(style.position).toBe('fixed');
    expect(style.bottom).toBe('16px');
    expect(style.left).toBe('50%');
    expect(style.height).toBe(`${DOCK_HEIGHT}px`);
  });

  it('adds favorites and opens My pages above the dock', () => {
    useConfigStore.getState().updateMenu({ favorites: ['monitoring'] });
    renderAt('/p/lab');
    const favorites = within(nav()).getByRole('list', { name: 'Favorites' });
    expect(within(favorites).getByRole('link', { name: 'Monitoring' })).toBeTruthy();
    fireEvent.click(within(nav()).getByRole('button', { name: 'My pages' }));
    const lab = within(screen.getByRole('menu')).getByRole('menuitem', { name: 'Lab' });
    expect(lab.getAttribute('aria-current')).toBe('page');
  });

  it('follows the theme corner radius, capped to a full pill', () => {
    renderAt('/dashboard', 0);
    expect(getComputedStyle(nav()).borderRadius).toBe('0px');
  });
});

describe('dockRadius', () => {
  it('is a full pill with the default 8px theme radius and never rounder', () => {
    expect(dockRadius(8)).toBe(DOCK_HEIGHT / 2);
    expect(dockRadius(32)).toBe(DOCK_HEIGHT / 2);
  });

  it('gets sharper with sharper themes', () => {
    expect(dockRadius(4)).toBe(16);
    expect(dockRadius(0)).toBe(0);
    expect(dockRadius('6px')).toBe(24);
  });

  it('falls back to a pill for unreadable values', () => {
    expect(dockRadius('var(--radius)')).toBe(DOCK_HEIGHT / 2);
  });
});
