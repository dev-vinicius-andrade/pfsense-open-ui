import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SnackbarProvider } from 'notistack';
import { ThemeProvider, createTheme } from '@mui/material';
import { createMemoryRouter, Outlet, RouterProvider, useMatches } from 'react-router-dom';
import { getPanelsForPage } from '@/layout/panelRegistry';
import { useCurrentPageId } from '@/layout/useCurrentPageId';
import { resolvePanelRef } from '@/layout/core/resolvePanelRef';
import { globalDefaultsKey, withGlobalComponentDefaults } from '@/layout/globalComponentDefaults';
import type { PanelLayout } from '@/layout/types';
import { vpnRoute } from '../vpnRoutes';

const api = vi.hoisted(() => ({
  wgTunnels: (): Promise<unknown[]> => Promise.resolve([]),
  wgStatus: [] as unknown[],
  ovpnServers: [] as unknown[],
  ovpnStatus: [] as unknown[],
  phase1s: [] as unknown[],
}));

vi.mock('@/api/modules/vpn', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/modules/vpn')>()),
  fetchWireGuardTunnels: async () => ({ data: await api.wgTunnels() }),
  fetchWireGuardPeers: async () => ({ data: [] }),
  fetchWireGuardTunnelStatus: async () => ({ data: api.wgStatus }),
  fetchOpenVpnServers: async () => ({ data: api.ovpnServers }),
  fetchOpenVpnClients: async () => ({ data: [] }),
  fetchOpenVpnServerStatus: async () => ({ data: api.ovpnStatus }),
  fetchIpsecPhase1s: async () => ({ data: api.phase1s }),
  fetchIpsecPhase2s: async () => ({ data: [] }),
  fetchIpsecSaStatus: async () => ({ data: [] }),
}));

const server = { vpnid: 1, enabled: true, mode: 'server_tls', protocol: 'UDP4', interface: 'wan', local_port: 1194, description: 'road', cipher: 'AES-256-GCM', auth_digest: 'SHA256', tlsauth_enable: false, certref: '' };

/** Exposes the current page id and breadcrumb trail for assertions. */
function Probe() {
  const pageId = useCurrentPageId();
  const crumbs = useMatches()
    .map((m) => (m.handle as { breadcrumb?: string } | undefined)?.breadcrumb)
    .filter(Boolean)
    .join(' > ');
  return <div data-testid="probe" data-page-id={pageId ?? ''} data-crumbs={crumbs} />;
}

function renderAt(path: string) {
  const router = createMemoryRouter(
    [{ path: '/', element: <><Probe /><Outlet /></>, children: [vpnRoute] }],
    { initialEntries: [path] },
  );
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

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  api.wgTunnels = () => Promise.resolve([]);
  api.wgStatus = [];
  api.ovpnServers = [];
  api.ovpnStatus = [];
  api.phase1s = [];
});

describe('VPN route-backed tabs', () => {
  it.each([
    ['/vpn/wireguard', 'wireguard', 'WireGuard'],
    ['/vpn/openvpn', 'openvpn', 'OpenVPN'],
    ['/vpn/ipsec', 'ipsec', 'IPsec'],
  ])('%s renders only its own panel on its own page', async (path, panelId, label) => {
    renderAt(path);
    // Panels are lazy chunks; the first import in a cold test run can be slow.
    await waitFor(() => expect(document.querySelector(`[data-panel-id="${panelId}"]`)).not.toBeNull(), { timeout: 5000 });
    for (const other of ['wireguard', 'openvpn', 'ipsec'].filter((id) => id !== panelId)) {
      expect(document.querySelector(`[data-panel-id="${other}"]`)).toBeNull();
    }
    expect(probe().dataset.pageId).toBe(`vpn-${panelId}`);
    expect(probe().dataset.crumbs).toBe(`VPN > ${label}`);
    expect(screen.getByRole('tab', { selected: true }).textContent).toMatch(new RegExp(`^${label}`));
  });

  it('/vpn opens the first configured type', async () => {
    api.ovpnServers = [server];
    const router = renderAt('/vpn');
    await waitFor(() => expect(router.state.location.pathname).toBe('/vpn/openvpn'));
    await waitFor(() => expect(document.querySelector('[data-panel-id="openvpn"]')).not.toBeNull(), { timeout: 5000 });
  });

  it('/vpn falls back to WireGuard when nothing is configured', async () => {
    const router = renderAt('/vpn');
    await waitFor(() => expect(router.state.location.pathname).toBe('/vpn/wireguard'));
  });

  it('/vpn shows a placeholder and no tab while an earlier type is loading', async () => {
    api.ovpnServers = [server];
    let resolveWg: (v: unknown[]) => void = () => {};
    api.wgTunnels = () => new Promise((resolve) => { resolveWg = resolve; });
    const router = renderAt('/vpn');

    expect(await screen.findByLabelText('Loading VPN')).toBeTruthy();
    expect(screen.queryByRole('tab')).toBeNull();
    // OpenVPN is known to be configured, but WireGuard (earlier) is undecided: stay put.
    await new Promise((r) => setTimeout(r, 20));
    expect(router.state.location.pathname).toBe('/vpn');

    resolveWg([{ id: 1, enabled: true, name: 'wg0', listen_port: 51820, private_key: '', public_key: '', addresses: [], description: '' }]);
    await waitFor(() => expect(router.state.location.pathname).toBe('/vpn/wireguard'));
  });

  it('unknown /vpn/<x> goes back through the default selection', async () => {
    const router = renderAt('/vpn/pptp');
    await waitFor(() => expect(router.state.location.pathname).toBe('/vpn/wireguard'));
  });

  it('tab labels carry live status badges from the shared queries', async () => {
    api.wgTunnels = () => Promise.resolve([
      { id: 1, enabled: true, name: 'wg0', listen_port: 51820, private_key: '', public_key: '', addresses: [], description: '' },
      { id: 2, enabled: true, name: 'wg1', listen_port: 51821, private_key: '', public_key: '', addresses: [], description: '' },
    ]);
    api.wgStatus = [{ id: 1, status: 'up', peers_connected: 1, bytes_in: 0, bytes_out: 0 }];
    api.ovpnServers = [server];
    api.ovpnStatus = [{ vpnid: 1, status: 'up', connected_clients: 2, bytes_in: 0, bytes_out: 0 }];
    renderAt('/vpn/wireguard');
    expect(await screen.findByRole('tab', { name: 'WireGuard · 1/2 tunnels up' })).toBeTruthy();
    expect(await screen.findByRole('tab', { name: 'OpenVPN · 1/1 servers running' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'IPsec' })).toBeTruthy();
  });
});

describe('VPN page registration', () => {
  it('registers one panel per tab page and nothing on the old page id', () => {
    expect(getPanelsForPage('vpn-wireguard').map((p) => p.id)).toEqual(['wireguard']);
    expect(getPanelsForPage('vpn-openvpn').map((p) => p.id)).toEqual(['openvpn']);
    expect(getPanelsForPage('vpn-ipsec').map((p) => p.id)).toEqual(['ipsec']);
    expect(getPanelsForPage('vpn')).toEqual([]);
  });

  it('keeps legacy vpn:<panel> refs and global defaults working', () => {
    const def = getPanelsForPage('vpn-wireguard')[0];
    expect(resolvePanelRef('vpn:wireguard')?.definition).toBe(def);
    expect(resolvePanelRef('vpn-wireguard:wireguard')?.definition).toBe(def);
    expect(resolvePanelRef('vpn:pptp')).toBeUndefined();

    expect(globalDefaultsKey(def)).toBe('vpn-wireguard:wireguard');
    const layout = { id: 'wireguard', visible: true, x: 0, y: 0 } as unknown as PanelLayout;
    expect(withGlobalComponentDefaults(layout, def, { 'vpn:wireguard': { showKeys: true } }).componentConfig)
      .toEqual({ showKeys: true });
    // A default saved under the new key wins over the legacy one.
    expect(withGlobalComponentDefaults(layout, def, {
      'vpn:wireguard': { showKeys: true },
      'vpn-wireguard:wireguard': { compactMode: true },
    }).componentConfig).toEqual({ compactMode: true });
  });
});
