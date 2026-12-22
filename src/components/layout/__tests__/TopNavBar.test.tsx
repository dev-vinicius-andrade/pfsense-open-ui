import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material';
import { useConfigStore } from '@/stores/configStore';
import { DEFAULT_NAV_ITEMS } from '../navConfig';
import { TopNavBar } from '../TopNavBar';

function renderAt(path: string) {
  return render(
    <ThemeProvider theme={createTheme()}>
      <MemoryRouter initialEntries={[path]}>
        <TopNavBar />
      </MemoryRouter>
    </ThemeProvider>,
  );
}

const nav = () => screen.getByRole('navigation', { name: 'Main navigation' });
const sections = () => within(nav()).getByRole('list', { name: 'Sections' });

beforeEach(() => {
  localStorage.clear();
  useConfigStore.setState({ baseConfig: null, storedOverrides: {} }, false);
  useConfigStore.getState().resetToDefaults();
  useConfigStore.getState().addCustomPage({ id: 'lab', title: 'Lab', icon: 'Router', slug: 'lab' });
});

describe('TopNavBar', () => {
  it('shows every section as a link and marks the current one', () => {
    renderAt('/firewall/rules');
    const links = within(sections()).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(DEFAULT_NAV_ITEMS.map((item) => item.label));
    const firewall = within(sections()).getByRole('link', { name: 'Firewall' });
    expect(firewall.getAttribute('aria-current')).toBe('page');
    expect(firewall.getAttribute('href')).toBe('/firewall');
    expect(within(sections()).getByRole('link', { name: 'Dashboard' }).getAttribute('aria-current')).toBeNull();
  });

  it('applies the menu config: hidden, renamed and ordered like the sidebar', () => {
    useConfigStore.getState().updateMenu({ hidden: ['nat'], customLabels: { vpn: 'Tunnels' }, order: ['vpn'] });
    renderAt('/dashboard');
    const labels = within(sections()).getAllByRole('link').map((link) => link.textContent);
    expect(labels[0]).toBe('Tunnels');
    expect(labels).not.toContain('NAT');
  });

  it('adds favorites and pinned pages as their own groups', () => {
    useConfigStore.getState().updateMenu({ favorites: ['vpn'], customItems: [{ id: 'firewall-aliases' }] });
    renderAt('/firewall/aliases');
    const favorites = within(nav()).getByRole('list', { name: 'Favorites' });
    expect(within(favorites).getByRole('link', { name: 'VPN' })).toBeTruthy();
    const pinned = within(nav()).getByRole('list', { name: 'Pinned pages' });
    expect(within(pinned).getByRole('link', { name: 'Aliases' }).getAttribute('aria-current')).toBe('page');
  });

  it('leaves out empty groups', () => {
    renderAt('/dashboard');
    expect(within(nav()).queryByRole('list', { name: 'Favorites' })).toBeNull();
    expect(within(nav()).queryByRole('list', { name: 'Pinned pages' })).toBeNull();
  });

  it('lists My pages in a menu, with the current page marked and a New page entry', () => {
    renderAt('/p/lab');
    const trigger = within(nav()).getByRole('button', { name: 'My pages' });
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu');
    expect(trigger.getAttribute('aria-expanded')).toBeNull();
    fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    const menu = screen.getByRole('menu');
    const lab = within(menu).getByRole('menuitem', { name: 'Lab' });
    expect(lab.getAttribute('aria-current')).toBe('page');
    expect(lab.getAttribute('href')).toBe('/p/lab');
    expect(within(menu).getByRole('menuitem', { name: 'New page' })).toBeTruthy();
  });

  it('never wraps: the strip scrolls sideways instead', () => {
    renderAt('/dashboard');
    const scroller = sections().parentElement as HTMLElement;
    const style = getComputedStyle(scroller);
    expect(style.overflowX).toBe('auto');
    expect(style.display).toBe('flex');
    expect(style.flexWrap === '' || style.flexWrap === 'nowrap').toBe(true);
  });
});
