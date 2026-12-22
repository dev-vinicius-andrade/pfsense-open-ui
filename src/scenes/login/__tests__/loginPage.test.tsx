import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { LoginConfig, SceneId } from '@/config/schema';
import { useConfigStore } from '@/stores/configStore';
import { defaultConfig } from '@/config/defaults';

const login = vi.fn<(username: string, password: string) => Promise<void>>();
vi.mock('@/auth/useAuth', () => ({
  useAuth: () => ({ login, logout: vi.fn(), token: null, user: null, isAuthenticated: false }),
}));

import { LoginPage } from '@/pages/LoginPage';

function setLogin(loginConfig?: LoginConfig, brandName?: string) {
  useConfigStore.setState({
    baseConfig: defaultConfig,
    config: { ...defaultConfig, login: loginConfig, brand: brandName ? { name: brandName } : undefined },
  });
}

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboard" element={<div>Dashboard page</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

const usernameField = (label = 'Username') => screen.getByLabelText(label, { exact: false }) as HTMLInputElement;
const passwordField = (label = 'Password') => screen.getByLabelText(label, { exact: false }) as HTMLInputElement;

function fill(username: string, password: string, labels?: { user: string; pass: string }) {
  fireEvent.change(usernameField(labels?.user), { target: { value: username } });
  fireEvent.change(passwordField(labels?.pass), { target: { value: password } });
}

beforeEach(() => {
  localStorage.clear();
  login.mockReset();
  setLogin();
});

describe('LoginPage without a scene', () => {
  it('shows the stock card text', () => {
    renderLogin();
    expect(screen.getByRole('heading', { level: 5, name: 'pfSense UI' })).toBeTruthy();
    expect(screen.getByText('Sign in to manage your firewall')).toBeTruthy();
    expect(usernameField().getAttribute('autocomplete')).toBe('username');
    expect(passwordField().getAttribute('autocomplete')).toBe('current-password');
    expect(passwordField().type).toBe('password');
    expect(document.activeElement).toBe(usernameField());
    expect(screen.getByRole('button', { name: 'Sign In' })).toBeTruthy();
    expect(document.querySelector('.MuiCard-root')).toBeTruthy();
    expect(document.querySelector('form')).toBeTruthy();
  });

  it('keeps Sign In disabled until both fields are filled', () => {
    renderLogin();
    const button = screen.getByRole('button', { name: 'Sign In' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.change(usernameField(), { target: { value: 'admin' } });
    expect(button.disabled).toBe(true);
    fireEvent.change(passwordField(), { target: { value: 'pfsense' } });
    expect(button.disabled).toBe(false);
  });

  it('signs in and goes to the dashboard', async () => {
    login.mockResolvedValue(undefined);
    renderLogin();
    fill('admin', 'pfsense');
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
    expect(login).toHaveBeenCalledWith('admin', 'pfsense');
    expect(await screen.findByText('Dashboard page')).toBeTruthy();
  });

  it('shows a spinner while signing in and the error when it fails', async () => {
    let reject: (err: Error) => void = () => {};
    login.mockImplementation(() => new Promise((_, r) => { reject = r; }));
    renderLogin();
    fill('admin', 'wrong');
    fireEvent.submit(document.querySelector('form')!);
    expect(await screen.findByRole('progressbar')).toBeTruthy();
    expect((document.querySelector('button[type="submit"]') as HTMLButtonElement).disabled).toBe(true);
    reject(new Error('Invalid credentials'));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText('Invalid credentials')).toBeTruthy();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Sign In' })).toBeTruthy());
  });

  it('uses the brand name as the title and the configured labels', () => {
    setLogin({ subtitle: 'Welcome back', usernameLabel: 'User', passwordLabel: 'Secret', buttonLabel: 'Enter' }, 'Home Lab');
    renderLogin();
    expect(screen.getByRole('heading', { name: 'Home Lab' })).toBeTruthy();
    expect(screen.getByText('Welcome back')).toBeTruthy();
    expect(usernameField('User')).toBeTruthy();
    expect(passwordField('Secret')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Enter' })).toBeTruthy();
  });
});

describe.each<SceneId>(['starfield', 'purple-door', 'pub'])('LoginPage with the %s scene', (scene) => {
  it('draws the scene title and a working form', async () => {
    login.mockResolvedValue(undefined);
    setLogin({ scene, title: 'Front door', buttonLabel: 'Knock' });
    renderLogin();
    expect(document.querySelector('.MuiCard-root')).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Front door' })).toBeTruthy();
    expect(usernameField().getAttribute('autocomplete')).toBe('username');
    expect(passwordField().getAttribute('autocomplete')).toBe('current-password');
    expect(document.activeElement).toBe(usernameField());

    const button = screen.getByRole('button', { name: 'Knock' }) as HTMLButtonElement;
    expect(button.type).toBe('submit');
    expect(button.disabled).toBe(true);
    fill('admin', 'pfsense');
    expect(button.disabled).toBe(false);
    fireEvent.click(button);
    expect(login).toHaveBeenCalledWith('admin', 'pfsense');
    expect(await screen.findByText('Dashboard page')).toBeTruthy();
  });

  it('shows the sign-in error', async () => {
    login.mockRejectedValue(new Error('Invalid credentials'));
    setLogin({ scene });
    renderLogin();
    fill('admin', 'nope');
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
    expect(await screen.findByText('Invalid credentials')).toBeTruthy();
    expect(screen.getByRole('alert')).toBeTruthy();
  });
});

describe('starfield crawl', () => {
  it('rolls the default crawl, or the configured one', () => {
    setLogin({ scene: 'starfield' });
    const view = renderLogin();
    expect(screen.getByText(/Long ago, in a data centre far, far away/)).toBeTruthy();
    view.unmount();

    setLogin({ scene: 'starfield', crawl: 'Our own short story.' });
    renderLogin();
    expect(screen.getByText('Our own short story.')).toBeTruthy();
  });

  it('is not shown on other scenes', () => {
    setLogin({ scene: 'pub', crawl: 'Our own short story.' });
    renderLogin();
    expect(screen.queryByText('Our own short story.')).toBeNull();
  });
});
