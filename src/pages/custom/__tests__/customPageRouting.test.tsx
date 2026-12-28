import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SnackbarProvider } from 'notistack';
import { ThemeProvider, createTheme } from '@mui/material';
import { createMemoryRouter, Outlet, RouterProvider, type RouteObject } from 'react-router-dom';
import { useCurrentPageId } from '@/layout/useCurrentPageId';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { buildBreadcrumbs } from '@/components/layout/breadcrumbTrail';
import { SearchPalette } from '@/components/shared/SearchPalette';
import { useConfigStore } from '@/stores/configStore';
import type { CustomPage as CustomPageEntry } from '@/config/schema';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { vpnRoute } from '@/pages/vpn/vpnRoutes';
import { CustomPage, NestedCustomPage } from '../CustomPage';

vi.mock('@/api/modules/vpn', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/modules/vpn')>()),
  fetchWireGuardTunnels: async () => ({ data: [] }),
  fetchWireGuardPeers: async () => ({ data: [] }),
  fetchWireGuardTunnelStatus: async () => ({ data: [] }),
  fetchOpenVpnServers: async () => ({ data: [] }),
  fetchOpenVpnClients: async () => ({ data: [] }),
  fetchOpenVpnServerStatus: async () => ({ data: [] }),
  fetchIpsecPhase1s: async () => ({ data: [] }),
  fetchIpsecPhase2s: async () => ({ data: [] }),
  fetchIpsecSaStatus: async () => ({ data: [] }),
}));

const legacy: CustomPageEntry = { id: 'old_ops', title: 'Old ops', icon: 'Dashboard' };
const lab: CustomPageEntry = { id: 'lab', title: 'Lab', icon: 'Router', slug: 'my-lab' };
const tunnels: CustomPageEntry = { id: 'tunnels', title: 'Tunnels', icon: 'Shield', slug: 'tunnels', parent: 'vpn' };
const blocked: CustomPageEntry = { id: 'blocked', title: 'Blocked hosts', icon: 'Shield', slug: 'blocked', parent: 'firewall' };

function Probe() {
  return <div data-testid="probe" data-page-id={useCurrentPageId() ?? ''} />;
}

/** Mirrors the custom-page routes of src/router/router.tsx (the real one builds a browser router at import). */
const routes: RouteObject[] = [
  {
    path: '/',
    element: <><Probe /><Breadcrumbs /><Outlet /></>,
    handle: { breadcrumb: 'Home' },
    children: [
      { path: 'dashboard', element: <div>Dashboard page</div>, handle: { breadcrumb: 'Dashboard' } },
      {
        path: 'firewall',
        element: <Outlet />,
        handle: { breadcrumb: 'Firewall' },
        children: [
          { path: 'aliases', element: <div>Aliases page</div>, handle: { breadcrumb: 'Aliases' } },
          { path: ':slug', element: <NestedCustomPage parent="firewall" fallback={<NotFoundPage />} />, handle: { customPage: true } },
        ],
      },
      vpnRoute,
      { path: 'p/:slug', element: <CustomPage />, handle: { breadcrumb: 'My pages', customPage: true } },
    ],
  },
];

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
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
  return router;
}

const probe = () => screen.getByTestId('probe');
const crumbs = () => within(screen.getByRole('navigation', { name: 'breadcrumb' })).getAllByRole('listitem').map((li) => li.textContent);
const storedPages = () => useConfigStore.getState().config.customPages ?? [];

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  useConfigStore.setState({ baseConfig: null, storedOverrides: {} }, false);
  useConfigStore.getState().resetToDefaults();
  for (const page of [legacy, lab, tunnels, blocked]) useConfigStore.getState().addCustomPage(page);
});

describe('custom page routes', () => {
  it('serves a slugged page at /p/<slug> with its title, page id and breadcrumbs', async () => {
    renderAt('/p/my-lab');
    expect(await screen.findByRole('heading', { level: 1, name: 'Lab' })).toBeTruthy();
    expect(probe().dataset.pageId).toBe('custom:lab');
    expect(crumbs()).toEqual(['Home', 'My pages', 'Lab']);
  });

  it('keeps pages saved before slugs at /p/<id>', async () => {
    renderAt('/p/old_ops');
    expect(await screen.findByRole('heading', { level: 1, name: 'Old ops' })).toBeTruthy();
    expect(probe().dataset.pageId).toBe('custom:old_ops');
  });

  it('shows the 404 for an unknown slug, and for a page id that has a different slug', async () => {
    renderAt('/p/lab');
    expect(await screen.findByText('Page not found')).toBeTruthy();
    expect(probe().dataset.pageId).toBe('');
  });

  it('redirects /p/<slug> of a nested page to its section', async () => {
    const router = renderAt('/p/blocked');
    await waitFor(() => expect(router.state.location.pathname).toBe('/firewall/blocked'));
  });

  it('serves a page placed under Firewall as a sub-page', async () => {
    renderAt('/firewall/blocked');
    expect(await screen.findByRole('heading', { level: 1, name: 'Blocked hosts' })).toBeTruthy();
    expect(probe().dataset.pageId).toBe('custom:blocked');
    expect(crumbs()).toEqual(['Home', 'Firewall', 'Blocked hosts']);
  });

  it('keeps built-in Firewall sub-pages ahead of custom slugs and 404s unknown ones', async () => {
    renderAt('/firewall/aliases');
    expect(await screen.findByText('Aliases page')).toBeTruthy();
  });

  it('404s an unknown /firewall/<slug>', async () => {
    renderAt('/firewall/nope');
    expect(await screen.findByText('Page not found')).toBeTruthy();
  });

  it('redirects /firewall/<slug> of a page placed elsewhere to its real address', async () => {
    const router = renderAt('/firewall/tunnels');
    await waitFor(() => expect(router.state.location.pathname).toBe('/vpn/tunnels'));
  });

  it('shows a page placed under VPN as an extra, selected tab after the built-in ones', async () => {
    renderAt('/vpn/tunnels');
    const tab = await screen.findByRole('tab', { name: 'Tunnels' });
    expect(tab.getAttribute('aria-selected')).toBe('true');
    const names = screen.getAllByRole('tab').map((t) => t.textContent);
    expect(names).toEqual(['WireGuard', 'OpenVPN', 'IPsec', 'L2TP', 'Tunnels']);
    expect(probe().dataset.pageId).toBe('custom:tunnels');
    expect(crumbs()).toEqual(['Home', 'VPN', 'Tunnels']);
  });

  it('lists VPN custom tabs on built-in tabs too, and navigates to them', async () => {
    const router = renderAt('/vpn/wireguard');
    fireEvent.click(await screen.findByRole('tab', { name: 'Tunnels' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/vpn/tunnels'));
  });

  it('sends unknown /vpn/<slug> back through the default tab', async () => {
    const router = renderAt('/vpn/nope');
    await waitFor(() => expect(router.state.location.pathname).toBe('/vpn/wireguard'));
  });
});

describe('Edit page dialog', () => {
  it('renames the URL: the new slug resolves, the old one does not, the layout key is kept', async () => {
    localStorage.setItem('pfsense-layout-custom:lab', JSON.stringify({ pageId: 'custom:lab', panels: [] }));
    const router = renderAt('/p/my-lab');
    fireEvent.click(await screen.findByRole('button', { name: 'Edit page' }));
    const url = screen.getByRole('textbox', { name: /URL/ });
    expect((url as HTMLInputElement).value).toBe('my-lab');
    fireEvent.change(url, { target: { value: 'home-lab' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/p/home-lab'));
    expect(storedPages().find((p) => p.id === 'lab')?.slug).toBe('home-lab');
    expect(localStorage.getItem('pfsense-layout-custom:lab')).not.toBeNull();

    await act(() => router.navigate('/p/my-lab'));
    expect(await screen.findByText('Page not found')).toBeTruthy();
  });

  it('renames the URL of a VPN tab page without bouncing to the default tab', async () => {
    const router = renderAt('/vpn/tunnels');
    fireEvent.click(await screen.findByRole('button', { name: 'Edit page' }));
    fireEvent.change(screen.getByRole('textbox', { name: /URL/ }), { target: { value: 'site-links' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/vpn/site-links'));
    await new Promise((r) => setTimeout(r, 20));
    expect(router.state.location.pathname).toBe('/vpn/site-links');
    expect(await screen.findByRole('tab', { name: 'Tunnels', selected: true })).toBeTruthy();
  });

  it('redirects the old address of a page moved to another section', async () => {
    useConfigStore.getState().updateCustomPage('tunnels', { parent: 'firewall' });
    const router = renderAt('/vpn/tunnels');
    await waitFor(() => expect(router.state.location.pathname).toBe('/firewall/tunnels'));
  });

  it('shows URL validation messages live and blocks saving', async () => {
    renderAt('/p/my-lab');
    fireEvent.click(await screen.findByRole('button', { name: 'Edit page' }));
    const url = screen.getByRole('textbox', { name: /URL/ });
    fireEvent.change(url, { target: { value: 'dashboard' } });
    expect(screen.getByText(/used by a built-in page/)).toBeTruthy();
    fireEvent.change(url, { target: { value: 'tunnels' } });
    expect(screen.getByText(/Another page already uses this URL/)).toBeTruthy();
    fireEvent.change(url, { target: { value: 'Bad Slug' } });
    expect(screen.getByText(/lowercase letters, digits/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(storedPages().find((p) => p.id === 'lab')?.slug).toBe('my-lab');
  });

  it('moves a page under VPN and back to top level', async () => {
    const router = renderAt('/p/my-lab');
    fireEvent.click(await screen.findByRole('button', { name: 'Edit page' }));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /Place under/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'VPN' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/vpn/my-lab'));
    expect(await screen.findByRole('tab', { name: 'Lab', selected: true })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Edit page' }));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /Place under/ }));
    fireEvent.click(await screen.findByRole('option', { name: /Top level/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/p/my-lab'));
    expect(storedPages().find((p) => p.id === 'lab')).toEqual(lab);
  });

  it('deletes the page after confirmation and leaves for the dashboard', async () => {
    const router = renderAt('/p/my-lab');
    fireEvent.click(await screen.findByRole('button', { name: 'Edit page' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete page' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard'));
    expect(storedPages().some((p) => p.id === 'lab')).toBe(false);
  });
});

describe('New page dialog', () => {
  it('suggests the URL from the title, then follows the user once edited', async () => {
    const { NewPageDialog } = await import('../NewPageDialog');
    const onSaved = vi.fn();
    const router = createMemoryRouter([{ path: '*', element: <NewPageDialog open onClose={() => {}} onSaved={onSaved} /> }]);
    render(<ThemeProvider theme={createTheme()}><RouterProvider router={router} /></ThemeProvider>);

    const title = screen.getByRole('textbox', { name: /Title/ });
    const url = screen.getByRole('textbox', { name: /URL/ }) as HTMLInputElement;
    fireEvent.change(title, { target: { value: 'Lab' } });
    // "lab" is free as a URL but taken as an id: the id gets a suffix, the URL does not
    expect(url.value).toBe('lab');
    expect(screen.getByText('Address: /p/lab')).toBeTruthy();
    fireEvent.change(title, { target: { value: 'My Lab' } });
    expect(url.value).toBe('my-lab-2'); // my-lab is taken by another page

    fireEvent.change(url, { target: { value: 'edge' } });
    fireEvent.change(title, { target: { value: 'Edge routers' } });
    expect(url.value).toBe('edge');

    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    const created = storedPages().at(-1);
    expect(created).toEqual({ id: 'edge', title: 'Edge routers', icon: 'Dashboard', slug: 'edge' });
    expect(onSaved).toHaveBeenCalledWith(created);
  });

  it('assigns a fresh id when the slug equals an existing id', async () => {
    const { NewPageDialog } = await import('../NewPageDialog');
    const router = createMemoryRouter([{ path: '*', element: <NewPageDialog open onClose={() => {}} onSaved={() => {}} /> }]);
    render(<ThemeProvider theme={createTheme()}><RouterProvider router={router} /></ThemeProvider>);
    fireEvent.change(screen.getByRole('textbox', { name: /Title/ }), { target: { value: 'Lab' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(storedPages().at(-1)).toEqual({ id: 'lab-2', title: 'Lab', icon: 'Dashboard', slug: 'lab' });
  });
});

describe('breadcrumb trail', () => {
  const pages = [lab, tunnels];
  it('adds the page title after the section, without linking "My pages"', () => {
    expect(buildBreadcrumbs([
      { pathname: '/', handle: { breadcrumb: 'Home' } },
      { pathname: '/p/my-lab', handle: { breadcrumb: 'My pages', customPage: true } },
    ], pages)).toEqual([
      { key: '/', label: 'Home', to: '/' },
      { key: '/p/my-lab#section', label: 'My pages' },
      { key: '/p/my-lab', label: 'Lab', to: '/p/my-lab' },
    ]);
  });

  it('drops the title crumb when the page is unknown', () => {
    expect(buildBreadcrumbs([
      { pathname: '/', handle: { breadcrumb: 'Home' } },
      { pathname: '/vpn', handle: { breadcrumb: 'VPN' } },
      { pathname: '/vpn/nope', handle: { customPage: true } },
    ], pages).map((c) => c.label)).toEqual(['Home', 'VPN']);
  });
});

describe('search palette', () => {
  it('lists custom pages with their URL', async () => {
    const router = createMemoryRouter([{ path: '*', element: <SearchPalette open onClose={() => {}} /> }]);
    render(<ThemeProvider theme={createTheme()}><RouterProvider router={router} /></ThemeProvider>);
    fireEvent.change(screen.getByPlaceholderText(/Search pages/), { target: { value: 'tunnels' } });
    const option = await screen.findByRole('option', { name: /^Tunnels/ });
    expect(option.textContent).toContain('VPN · /vpn/tunnels');
    fireEvent.change(screen.getByPlaceholderText(/Search pages/), { target: { value: '/p/my-lab' } });
    await waitFor(() => expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Lab/p/my-labMy pages']));
  });
});
