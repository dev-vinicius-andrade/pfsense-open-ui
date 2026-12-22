import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import { useConfigStore } from '@/stores/configStore';
import { SIDEBAR_PINNED_KEY, useUiStore } from '@/stores/uiStore';
import type { SceneId } from '@/config/schema';

vi.mock('@/health/HealthChip', () => ({ HealthChip: () => null }));
vi.mock('@/auth/useAuth', () => ({ useAuth: () => ({ user: null, logout: vi.fn() }) }));
vi.mock('@/components/shared/SearchPalette', () => ({ SearchPalette: () => null }));
vi.mock('@/components/StarterPrompt', () => ({ StarterPrompt: () => null }));

import { AppShell } from '../AppShell';

const theme = createTheme();

function renderShell(backdrop: SceneId | undefined) {
  useConfigStore.getState().updateLayout({ backdrop });
  const router = createMemoryRouter(
    [{ element: <AppShell />, children: [{ path: '*', element: <div>Page body</div> }] }],
    { initialEntries: ['/dashboard'] },
  );
  return render(
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <RouterProvider router={router} />
    </ThemeProvider>,
  );
}

const mainBackground = () => getComputedStyle(screen.getByRole('main')).backgroundColor;

beforeEach(() => {
  localStorage.removeItem(SIDEBAR_PINNED_KEY);
  useUiStore.setState({ sidebarPinned: false, sidebarOpen: true, mobileNavOpen: false, layoutEditMode: false });
  useConfigStore.setState({ baseConfig: null, storedOverrides: {} }, false);
  useConfigStore.getState().resetToDefaults();
});

describe('AppShell backdrop', () => {
  it('without a backdrop: no scene, the page keeps the theme background', () => {
    renderShell(undefined);
    expect(screen.getByText('Page body')).toBeTruthy();
    expect(screen.queryByTestId('app-backdrop')).toBeNull();
    expect(document.body.dataset.backdrop).toBeUndefined();
    expect(mainBackground()).toBe('rgb(255, 255, 255)');
    expect(getComputedStyle(document.body).backgroundColor).toBe('rgb(255, 255, 255)');
  });

  it('with a backdrop: draws the scene, makes the shell see-through and marks the body', () => {
    const { unmount } = renderShell('starfield');
    expect(screen.getByText('Page body')).toBeTruthy();
    expect(screen.getByTestId('app-backdrop').getAttribute('data-scene')).toBe('starfield');
    expect(document.body.dataset.backdrop).toBe('starfield');
    expect(mainBackground()).toBe('rgba(0, 0, 0, 0)');
    expect(getComputedStyle(document.body).backgroundColor).toBe('rgba(0, 0, 0, 0)');
    unmount();
    expect(document.body.dataset.backdrop).toBeUndefined();
  });

  it('switching the backdrop off restores the plain background', () => {
    renderShell('pub');
    expect(document.body.dataset.backdrop).toBe('pub');
    act(() => useConfigStore.getState().updateLayout({ backdrop: undefined }));
    expect(screen.queryByTestId('app-backdrop')).toBeNull();
    expect(document.body.dataset.backdrop).toBeUndefined();
    expect(mainBackground()).toBe('rgb(255, 255, 255)');
  });
});
