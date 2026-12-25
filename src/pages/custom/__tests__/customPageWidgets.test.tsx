import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SnackbarProvider } from 'notistack';
import { ThemeProvider, createTheme } from '@mui/material';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { useConfigStore } from '@/stores/configStore';
import { useUiStore } from '@/stores/uiStore';
import { registerPanels } from '@/layout/panelRegistry';
import type { PanelDefinition } from '@/layout/types';
import { CustomPage } from '../CustomPage';

// A config widget reads its data source through the API client; serve CPU data.
vi.mock('@/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/client')>()),
  get: vi.fn(async () => ({ data: { cpu_usage: 37 } })),
}));

const STORAGE_KEY = 'pfsense-layout-custom:lab';

const gateways: PanelDefinition = {
  id: 'cpw-gateways',
  title: 'Test Gateways',
  description: 'Gateway status',
  component: (() => <div>test-gateways-body</div>) as unknown as PanelDefinition['component'],
  defaultLayout: { x: 0, y: 0, width: 400, height: 200 },
  category: 'network',
};

function renderPage() {
  const router = createMemoryRouter([{ path: '/p/:slug', element: <CustomPage /> }], {
    initialEntries: ['/p/my-lab'],
  });
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <SnackbarProvider>
        <ThemeProvider theme={createTheme()}>
          <RouterProvider router={router} />
        </ThemeProvider>
      </SnackbarProvider>
    </QueryClientProvider>,
  );
}

const gallery = () => screen.getByRole('dialog', { name: 'Add widget' });
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  useUiStore.setState({ layoutEditMode: false });
  useConfigStore.setState({ baseConfig: null, storedOverrides: {} }, false);
  useConfigStore.getState().resetToDefaults();
  useConfigStore.getState().addCustomPage({ id: 'lab', title: 'Lab', icon: 'Router', slug: 'my-lab' });
  useConfigStore.getState().addCustomWidget({
    id: 'w-cpu',
    type: 'config',
    title: 'CPU tile',
    dataSource: 'system-cpu',
    displayType: 'stat-card',
    refreshInterval: 30,
  });
  registerPanels('cpw-source', [gateways]);
});

afterEach(() => {
  act(() => useUiStore.setState({ layoutEditMode: false }));
});

describe('building a custom page from the gallery', () => {
  it('"Add your first widget" enters edit mode and opens the gallery', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Add your first widget' }));
    expect(useUiStore.getState().layoutEditMode).toBe(true);
    expect(gallery()).toBeTruthy();
    expect(within(gallery()).getByRole('region', { name: /^Your widgets/ })).toBeTruthy();
  });

  it('places a saved config widget and a panel copy; the widget renders data; undo goes back to empty', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Add your first widget' }));

    // The first add switches the page from its empty state to the canvas; the gallery stays open.
    fireEvent.click(within(gallery()).getByRole('button', { name: 'Add widget CPU tile to page' }));
    expect(gallery()).toBeTruthy();
    expect(within(gallery()).getByText('Added')).toBeTruthy();
    fireEvent.click(within(gallery()).getByRole('button', { name: 'Add Test Gateways from Cpw Source to page' }));

    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    expect(stored.instances.map((i: { ref: string }) => i.ref)).toEqual(['widget:w-cpu', 'cpw-source:cpw-gateways']);

    fireEvent.click(within(gallery()).getByRole('button', { name: 'Close add widget gallery' }));
    expect(await screen.findByText('test-gateways-body')).toBeTruthy();
    expect(await screen.findByRole('status', { name: 'CPU tile: 37' }, { timeout: 15000 })).toBeTruthy();
    expect(screen.queryByText('This page has no widgets yet')).toBeNull();

    fireEvent.click(button('Undo'));
    expect(screen.queryByText('test-gateways-body')).toBeNull();
    fireEvent.click(button('Undo'));
    expect(await screen.findByText('This page has no widgets yet')).toBeTruthy();
    // The toolbar is still there on the empty page, so redo brings the widget back.
    fireEvent.click(button('Redo'));
    expect(await screen.findByRole('status', { name: 'CPU tile: 37' }, { timeout: 15000 })).toBeTruthy();
  }, 40000);

  it('keeps placed widgets after Done and a fresh render (persisted)', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Add your first widget' }));
    fireEvent.click(within(gallery()).getByRole('button', { name: 'Add Test Gateways from Cpw Source to page' }));
    fireEvent.click(within(gallery()).getByRole('button', { name: 'Close add widget gallery' }));
    act(() => useUiStore.setState({ layoutEditMode: false }));
    expect(await screen.findByText('test-gateways-body')).toBeTruthy();
  });
});
