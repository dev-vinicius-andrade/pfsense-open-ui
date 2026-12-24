import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SnackbarProvider } from 'notistack';
import { SEED_DHCP_LEASES } from '@/mocks/restSeed';
import { demoStore } from '@/mocks/mockClient';

const get = vi.hoisted(() => vi.fn());
const patch = vi.hoisted(() => vi.fn());
vi.mock('@/api/client', () => ({ get, patch, post: vi.fn(), put: vi.fn(), del: vi.fn() }));

import { DhcpLeasesPage } from '../DhcpLeasesPage';
import { DhcpStaticMappingsPage } from '../DhcpStaticMappingsPage';

const renderPage = (page: React.ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SnackbarProvider>{page}</SnackbarProvider>
    </QueryClientProvider>,
  );

beforeEach(() => {
  patch.mockReset().mockResolvedValue({ data: {} });
  get.mockImplementation(async (path: string) => ({
    data: path === '/status/dhcp_server/leases'
      ? [...SEED_DHCP_LEASES, { ip: '192.168.1.9', mac: null, hostname: null, if: null, starts: null, ends: null, active_status: null }]
      : demoStore.handle('GET', path)!.body.data,
  }));
});

describe('DHCP pages with the rows the appliance returns', () => {
  it('shows leases, also those without times, MAC or interface', async () => {
    renderPage(<DhcpLeasesPage />);
    expect(await screen.findByText('192.168.1.150')).toBeTruthy();
    expect(screen.getByText('192.168.1.9')).toBeTruthy();
    expect(screen.queryByText('Invalid Date')).toBeNull();
  });

  it('edits a static mapping under its own interface and then offers to apply', async () => {
    renderPage(<DhcpStaticMappingsPage />);
    const row = (await screen.findAllByRole('row')).find((r) => within(r).queryByText('OPT1'))!;
    fireEvent.click(within(row).getByRole('button', { name: /^Edit mapping/ }));
    fireEvent.change(await screen.findByLabelText('Description'), { target: { value: 'edited' } });
    fireEvent.click(screen.getByRole('button', { name: 'Update' }));
    await waitFor(() => expect(patch).toHaveBeenCalled());
    expect(patch).toHaveBeenCalledWith('/services/dhcp_server/static_mapping', { parent_id: 'opt1', id: 0, descr: 'edited' });
    expect(await screen.findByRole('button', { name: /apply/i })).toBeTruthy();
  });
});
