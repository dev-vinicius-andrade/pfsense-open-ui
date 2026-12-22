import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { BrandingLoginTab } from '../BrandingLoginTab';
import { useConfigStore } from '@/stores/configStore';
import { defaultConfig } from '@/config/defaults';
import { diffConfig } from '@/config/layered';
import type { AppConfig } from '@/config/schema';

vi.mock('../StartersTab', () => ({ StartersTab: () => null }));
vi.mock('../GalleryTab', () => ({ GalleryTab: () => null }));
vi.mock('../PacksTab', () => ({ PacksTab: () => null }));
vi.mock('../TomlConfigTab', () => ({ TomlConfigTab: () => null }));
vi.mock('../WidgetBuilderTab', () => ({ WidgetBuilderTab: () => null }));
vi.mock('../ComponentDefaultsTab', () => ({ ComponentDefaultsTab: () => null }));
vi.mock('../CustomThemeEditor', () => ({ CustomThemeEditor: () => null }));
vi.mock('@/pages/dashboard/panels', () => ({}));

import { SettingsPage } from '../SettingsPage';

const state = () => useConfigStore.getState().config;

function setConfig(config: Partial<AppConfig>, base: Partial<AppConfig> = {}) {
  useConfigStore.setState({ baseConfig: { ...defaultConfig, ...base }, config: { ...defaultConfig, ...base, ...config } });
}

beforeEach(() => {
  localStorage.clear();
  setConfig({});
});

describe('BrandingLoginTab', () => {
  it('saves the app name, and an emptied field unsets it', () => {
    render(<BrandingLoginTab />);
    const field = screen.getByRole('textbox', { name: 'App name' }) as HTMLInputElement;
    expect(field.placeholder).toBe('pfSense UI');
    fireEvent.change(field, { target: { value: 'Home Lab' } });
    expect(state().brand?.name).toBe('Home Lab');
    fireEvent.change(field, { target: { value: '' } });
    expect(state().brand?.name).toBeUndefined();
  });

  it('picks a scene, and None removes it', () => {
    render(<BrandingLoginTab />);
    expect((screen.getByRole('radio', { name: /^None/ }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: /^Purple door/ }));
    // The hint of the chosen scene shows under the tiles (and describes its radio button).
    expect(screen.getAllByText(/golden peephole frame/)).toHaveLength(2);
    expect(state().login?.scene).toBe('purple-door');
    fireEvent.click(screen.getByRole('radio', { name: /^None/ }));
    expect(state().login?.scene).toBeUndefined();
  });

  it('saves the sign-in text, with the defaults as placeholders', () => {
    setConfig({ brand: { name: 'Home Lab' } });
    render(<BrandingLoginTab />);
    const title = screen.getByRole('textbox', { name: 'Title' }) as HTMLInputElement;
    expect(title.placeholder).toBe('Home Lab');
    expect((screen.getByRole('textbox', { name: 'Button label' }) as HTMLInputElement).placeholder).toBe('Sign In');
    fireEvent.change(title, { target: { value: 'Welcome aboard' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Subtitle' }), { target: { value: 'Badge in' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Username label' }), { target: { value: 'Crew id' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Password label' }), { target: { value: 'Code' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Button label' }), { target: { value: 'Board' } });
    expect(state().login).toEqual({
      title: 'Welcome aboard',
      subtitle: 'Badge in',
      usernameLabel: 'Crew id',
      passwordLabel: 'Code',
      buttonLabel: 'Board',
    });
  });

  it('shows the crawl text only for the deep space scene', () => {
    render(<BrandingLoginTab />);
    expect(screen.queryByRole('textbox', { name: 'Crawl text' })).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: /^Deep space/ }));
    const crawl = screen.getByRole('textbox', { name: 'Crawl text' });
    fireEvent.change(crawl, { target: { value: 'Once upon a packet.' } });
    expect(state().login?.crawl).toBe('Once upon a packet.');
  });

  it('resets each group to the administrator value, leaving no saved override', () => {
    const base = { brand: { name: 'Corp FW' }, login: { scene: 'pub' as const, title: 'Corp sign-in', crawl: 'Admin crawl' } };
    setConfig(
      { brand: { name: 'Mine' }, login: { scene: 'starfield', title: 'My title', buttonLabel: 'Go', crawl: 'My crawl' } },
      base,
    );
    render(<BrandingLoginTab />);

    fireEvent.click(screen.getByRole('button', { name: 'Reset to default: Text crawl' }));
    expect(state().login?.crawl).toBe('Admin crawl');
    fireEvent.click(screen.getByRole('button', { name: 'Reset to default: Sign-in text' }));
    expect(state().login?.title).toBe('Corp sign-in');
    expect(state().login?.buttonLabel).toBeUndefined();
    fireEvent.click(screen.getByRole('button', { name: 'Reset to default: App name' }));
    expect(state().brand?.name).toBe('Corp FW');
    fireEvent.click(screen.getByRole('button', { name: 'Reset to default: Sign-in scene' }));
    expect(state().login?.scene).toBe('pub');

    for (const name of ['App name', 'Sign-in scene', 'Sign-in text']) {
      expect((screen.getByRole('button', { name: `Reset to default: ${name}` }) as HTMLButtonElement).disabled).toBe(true);
    }
    const { baseConfig, config } = useConfigStore.getState();
    expect(diffConfig(baseConfig!, config)).toEqual({});
  });

  it('previews the sign-in screen full screen, without signing in, and closes with Escape', async () => {
    setConfig({ login: { scene: 'pub', title: 'The Snug' } });
    render(<BrandingLoginTab />);
    fireEvent.click(screen.getByRole('button', { name: 'Preview sign-in screen' }));

    const dialog = screen.getByRole('dialog', { name: 'Sign-in screen preview' });
    expect(within(dialog).getByRole('heading', { level: 1, name: 'The Snug' })).toBeTruthy();
    const username = within(dialog).getByLabelText('Username', { exact: false }) as HTMLInputElement;
    const password = within(dialog).getByLabelText('Password', { exact: false }) as HTMLInputElement;
    expect(username.getAttribute('autocomplete')).toBe('off');
    fireEvent.change(username, { target: { value: 'admin' } });
    fireEvent.change(password, { target: { value: 'secret' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Sign In' }));
    expect(within(dialog).queryByRole('progressbar')).toBeNull();
    expect(within(dialog).queryByRole('alert')).toBeNull();

    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('closes the preview with the Close button', async () => {
    render(<BrandingLoginTab />);
    fireEvent.click(screen.getByRole('button', { name: 'Preview sign-in screen' }));
    const dialog = screen.getByRole('dialog', { name: 'Sign-in screen preview' });
    expect(within(dialog).getByRole('heading', { name: 'pfSense UI' })).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});

describe('UI Preferences', () => {
  it('lists Branding & login under Appearance and opens it from ?tab=branding', () => {
    render(
      <MemoryRouter initialEntries={['/ui-preferences?tab=branding']}>
        <Routes>
          <Route path="/ui-preferences" element={<SettingsPage />} />
        </Routes>
      </MemoryRouter>,
    );
    const nav = screen.getByRole('navigation', { name: 'UI Preferences sections' });
    const appearance = within(nav).getByRole('list', { name: 'Appearance' });
    expect(within(appearance).getByRole('link', { name: 'Branding & login' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('region', { name: 'Branding & login' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Preview sign-in screen' })).toBeTruthy();
  });
});
