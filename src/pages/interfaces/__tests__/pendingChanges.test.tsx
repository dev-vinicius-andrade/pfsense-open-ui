import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { SnackbarProvider } from 'notistack';
import { createRestStore } from '@/mocks/restStore';
import { REST_SEED } from '@/mocks/restSeed';

const store = vi.hoisted(() => ({ call: (_method: string, _path: string, _body?: unknown): unknown => null }));
vi.mock('@/api/client', () => {
  const send = (method: string) => async (path: string, arg?: { params?: unknown }) =>
    store.call(method, path, arg && 'params' in arg ? arg.params : arg);
  return { get: send('GET'), post: send('POST'), patch: send('PATCH'), del: send('DELETE'), put: send('PUT') };
});

import { InterfaceConfigPage } from '../InterfaceConfigPage';
import { VirtualIpsPanel } from '../panels/VirtualIpsPanel';

const renderAt = (path: string, element: React.ReactNode, route = path) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SnackbarProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes><Route path={route} element={element} /></Routes>
        </MemoryRouter>
      </SnackbarProvider>
    </QueryClientProvider>,
  );

function seed(path: string, rows: Record<string, unknown>[]) {
  const rest = createRestStore({ aliasNames: () => [] });
  rest.seed('/interfaces', REST_SEED['/interfaces']);
  rest.seed(path, rows);
  store.call = (method, url, body) => {
    const result = rest.handle(method, url, body as Record<string, unknown>);
    if (result && result.status >= 400) throw new Error(JSON.stringify(result.body));
    return result?.body ?? { data: [] };
  };
}

beforeEach(() => seed('/firewall/virtual_ips', REST_SEED['/firewall/virtual_ips']));

describe('virtual IPs', () => {
  it('offers to apply after a delete, and only the chosen address is deleted on a double click', async () => {
    renderAt('/', <VirtualIpsPanel panelId="virtual-ips" />);
    await screen.findByText('LAN IP Alias');
    expect(screen.queryByRole('button', { name: 'Apply Changes' })).toBeNull();

    const row = screen.getByText('WAN CARP VIP').closest('tr')!;
    fireEvent.click(within(row).getAllByRole('button').at(-1)!);
    const confirm = await screen.findByRole('button', { name: 'Delete' });
    fireEvent.click(confirm);
    await act(() => new Promise((resolve) => setTimeout(resolve, 5)));
    fireEvent.click(confirm);

    fireEvent.click(await screen.findByRole('button', { name: 'Apply Changes' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Apply Changes' })).toBeNull());
    expect(screen.queryByText('WAN CARP VIP')).toBeNull();
    expect(screen.getByText('LAN IP Alias')).toBeTruthy();
  });
});

describe('interface form', () => {
  it('saves an unrelated change without removing static IPv6, then offers to apply', async () => {
    renderAt('/interfaces/lan/edit', <InterfaceConfigPage />, '/interfaces/:id/edit');
    const descr = await screen.findByLabelText(/^Description/);
    await waitFor(() => expect(descr).toHaveProperty('value', 'LAN'));
    expect(screen.getByLabelText(/^IPv6 Address/)).toHaveProperty('value', 'fd00:1::1');
    fireEvent.change(descr, { target: { value: 'OFFICE' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Apply Changes' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Apply Changes' })).toBeNull());
    const lan = (store.call('GET', '/interfaces') as { data: Record<string, unknown>[] }).data.find((i) => i.id === 'lan');
    expect(lan).toMatchObject({ descr: 'OFFICE', typev6: 'staticv6', ipaddrv6: 'fd00:1::1', subnetv6: 64, ipaddr: '192.168.1.1' });
  });

  const wan = () => (store.call('GET', '/interfaces') as { data: Record<string, unknown>[] }).data[0];

  it('says why an interface with advanced DHCP options cannot be saved, until it stops using DHCP', async () => {
    seed('/interfaces', [{ ...REST_SEED['/interfaces'][0], adv_dhcp_config_advanced: true, adv_dhcp_send_options: 'x' }]);
    renderAt('/interfaces/wan/edit', <InterfaceConfigPage />, '/interfaces/:id/edit');
    expect(await screen.findByText(/would delete these settings: advanced DHCP client options/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save' })).toHaveProperty('disabled', true);

    fireEvent.mouseDown(screen.getAllByRole('combobox')[0]);
    fireEvent.click(await screen.findByRole('option', { name: 'None' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toHaveProperty('disabled', false));
    expect(screen.queryByText(/would delete these settings/)).toBeNull();
  });

  it('asks before it saves a DHCP6 interface, and saves nothing on Cancel', async () => {
    seed('/interfaces', [{ ...REST_SEED['/interfaces'][0], typev6: 'dhcp6', ipaddrv6: 'dhcp6', dhcp6_ia_pd_len: '0' }]);
    renderAt('/interfaces/wan/edit', <InterfaceConfigPage />, '/interfaces/:id/edit');
    const descr = await screen.findByLabelText(/^Description/);
    await waitFor(() => expect(descr).toHaveProperty('value', 'WAN'));
    fireEvent.change(descr, { target: { value: 'UPLINK' } });

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    const question = await screen.findByRole('dialog');
    expect(within(question).getByText(/Request only an IPv6 prefix/)).toBeTruthy();
    fireEvent.click(within(question).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(wan().descr).toBe('WAN');

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Save anyway' }));
    await waitFor(() => expect(wan().descr).toBe('UPLINK'));
  });

  it('does not offer a form for a PPPoE interface', async () => {
    seed('/interfaces', [{ ...REST_SEED['/interfaces'][0], if: 'pppoe0', typev4: 'none', ipaddr: 'pppoe' }]);
    renderAt('/interfaces/wan/edit', <InterfaceConfigPage />, '/interfaces/:id/edit');
    expect(await screen.findByText(/This is a PPPoE interface/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });
});
