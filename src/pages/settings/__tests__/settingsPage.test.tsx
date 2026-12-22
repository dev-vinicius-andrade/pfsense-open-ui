import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

// The section bodies have their own tests; stubs keep this one about the page shell.
vi.mock('../GalleryTab', () => ({ GalleryTab: () => <div>Gallery body</div> }));
vi.mock('../PacksTab', () => ({ PacksTab: () => <div>Packs body</div> }));
vi.mock('../TomlConfigTab', () => ({ TomlConfigTab: () => <div>TOML body</div> }));
vi.mock('../WidgetBuilderTab', () => ({ WidgetBuilderTab: () => <div>Widgets body</div> }));
vi.mock('../ComponentDefaultsTab', () => ({ ComponentDefaultsTab: () => <div>Component defaults body</div> }));
vi.mock('../CustomThemeEditor', () => ({ CustomThemeEditor: () => null }));
vi.mock('@/pages/dashboard/panels', () => ({}));

import { SettingsPage } from '../SettingsPage';
import { SettingsHelp, SETTINGS_HELP_KEY } from '../SettingsHelp';
import { useConfigStore } from '@/stores/configStore';
import { defaultConfig } from '@/config/defaults';
import type { AppConfig } from '@/config/schema';

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname + location.search}</div>;
}

function renderPage(entry = '/ui-preferences') {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route
          path="/ui-preferences"
          element={
            <>
              <SettingsPage />
              <LocationProbe />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

function setMenu(menu: AppConfig['menu']) {
  useConfigStore.setState({ config: { ...defaultConfig, menu }, baseConfig: defaultConfig });
}

const sectionNav = () => screen.getByRole('navigation', { name: 'UI Preferences sections' });

beforeEach(() => {
  localStorage.clear();
  setMenu({});
});

describe('UI Preferences shell', () => {
  it('is titled UI Preferences and opens the section named in ?tab=', () => {
    renderPage('/ui-preferences?tab=gallery');
    expect(screen.getByRole('heading', { level: 1, name: 'UI Preferences' })).toBeTruthy();
    const link = within(sectionNav()).getByRole('link', { name: 'Gallery' });
    expect(link.getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('region', { name: 'Gallery' })).toBeTruthy();
    expect(screen.getByText('Gallery body')).toBeTruthy();
  });

  it('opens Gallery for old ?tab=starters links', () => {
    renderPage('/ui-preferences?tab=starters');
    expect(screen.getByText('Gallery body')).toBeTruthy();
    expect(within(sectionNav()).queryByRole('link', { name: 'Starters' })).toBeNull();
  });

  it('groups the sections and falls back to Theme for an unknown tab', () => {
    renderPage('/ui-preferences?tab=nope');
    const nav = sectionNav();
    for (const group of ['Appearance', 'Layout & pages', 'Setups', 'Advanced']) {
      expect(within(nav).getByRole('list', { name: group })).toBeTruthy();
    }
    expect(within(nav).getByRole('link', { name: 'Theme' }).getAttribute('aria-current')).toBe('page');
    expect(within(nav).getByRole('link', { name: 'Gallery' }).getAttribute('aria-current')).toBeNull();
  });

  it('switches sections through ?tab= links', () => {
    renderPage('/ui-preferences?tab=layout');
    fireEvent.click(within(sectionNav()).getByRole('link', { name: 'Gallery' }));
    expect(screen.getByTestId('location').textContent).toBe('/ui-preferences?tab=gallery');
    expect(screen.getByText('Gallery body')).toBeTruthy();
    expect(within(sectionNav()).getByRole('link', { name: 'Gallery' }).getAttribute('aria-current')).toBe('page');
  });

  it('moves focus between sections with the arrow keys, Home and End', () => {
    renderPage();
    const nav = sectionNav();
    const theme = within(nav).getByRole('link', { name: 'Theme' });
    theme.focus();
    fireEvent.keyDown(theme, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(within(nav).getByRole('link', { name: 'Layout' }));
    fireEvent.keyDown(document.activeElement!, { key: 'End' });
    expect(document.activeElement).toBe(within(nav).getByRole('link', { name: 'Config (TOML)' }));
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(theme);
    fireEvent.keyDown(theme, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(within(nav).getByRole('link', { name: 'Config (TOML)' }));
    fireEvent.keyDown(document.activeElement!, { key: 'Home' });
    expect(document.activeElement).toBe(theme);
  });

  describe('on a small screen', () => {
    const original = window.matchMedia;
    beforeEach(() => {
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
    });
    afterEach(() => {
      window.matchMedia = original;
    });

    it('offers a section dropdown that updates ?tab=', () => {
      renderPage('/ui-preferences?tab=packs');
      expect(screen.queryByRole('navigation', { name: 'UI Preferences sections' })).toBeNull();
      const picker = screen.getByRole('combobox', { name: 'Section' });
      expect(picker.textContent).toBe('Layout Packs');
      fireEvent.mouseDown(picker);
      fireEvent.click(screen.getByRole('option', { name: 'Config (TOML)' }));
      expect(screen.getByTestId('location').textContent).toBe('/ui-preferences?tab=toml');
      expect(screen.getByText('TOML body')).toBeTruthy();
    });
  });
});

describe('Navigation section labels', () => {
  it('shows friendly names with the id as a caption, custom labels first', () => {
    setMenu({ customLabels: { monitoring: 'Traffic & Logs' } });
    renderPage('/ui-preferences?tab=navigation');
    expect(screen.getAllByText('System').length).toBeGreaterThan(0);
    expect(screen.getAllByText('ID: settings').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Traffic & Logs').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Default: Monitoring · ID: monitoring').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Move System up' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Move Traffic & Logs down' })).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: 'Hide System' })).toBeTruthy();
  });

  it('lists every menu item even when the saved order misses some, and moves by the shown order', () => {
    setMenu({ order: ['vpn', 'system', 'dashboard'] });
    renderPage('/ui-preferences?tab=navigation');
    expect(screen.getByRole('button', { name: 'Move UI Preferences up' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Move Dashboard up' }));
    const order = useConfigStore.getState().config.menu.order ?? [];
    expect(order.slice(0, 2)).toEqual(['dashboard', 'vpn']);
    expect(order).not.toContain('system');
    expect(order).toContain('ui-preferences');
  });

  it('shows the System category by name in the pin list', () => {
    renderPage('/ui-preferences?tab=navigation');
    expect(screen.queryByText('settings')).toBeNull();
    expect(screen.queryByText('ui-preferences')).toBeNull();
  });
});

describe('How your settings work', () => {
  const summary = () => screen.getByRole('button', { name: 'How your settings work' });

  it('is open on the first visit and collapsed on the next one', () => {
    const first = render(<SettingsHelp />);
    expect(summary().getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText(/saved in this browser as overrides/)).toBeTruthy();
    expect(localStorage.getItem(SETTINGS_HELP_KEY)).toBe('collapsed');
    first.unmount();

    render(<SettingsHelp />);
    expect(summary().getAttribute('aria-expanded')).toBe('false');
  });

  it('remembers an explicit choice', () => {
    localStorage.setItem(SETTINGS_HELP_KEY, 'collapsed');
    const view = render(<SettingsHelp />);
    fireEvent.click(summary());
    expect(summary().getAttribute('aria-expanded')).toBe('true');
    expect(localStorage.getItem(SETTINGS_HELP_KEY)).toBe('expanded');
    view.unmount();

    render(<SettingsHelp />);
    expect(summary().getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(summary());
    expect(localStorage.getItem(SETTINGS_HELP_KEY)).toBe('collapsed');
  });

  it('appears at the top of UI Preferences', () => {
    renderPage();
    expect(summary()).toBeTruthy();
  });
});

describe('Reset to admin default', () => {
  it('panel defaults go back to the config.toml value, leaving no saved override', () => {
    const base: AppConfig = {
      ...defaultConfig,
      layout: { ...defaultConfig.layout, panelDefaults: { ...defaultConfig.layout.panelDefaults!, padding: 4 } },
    };
    useConfigStore.setState({
      baseConfig: base,
      config: { ...base, layout: { ...base.layout, panelDefaults: { ...base.layout.panelDefaults!, padding: 30 } } },
    });
    renderPage('/ui-preferences?tab=appearance');
    fireEvent.click(screen.getByRole('button', { name: 'Reset to admin default' }));
    expect(useConfigStore.getState().config.layout.panelDefaults?.padding).toBe(4);
  });
});
