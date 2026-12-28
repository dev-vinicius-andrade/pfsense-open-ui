import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { createRestStore } from '@/mocks/restStore';
import { REST_SEED } from '@/mocks/restSeed';

const http = vi.hoisted(() => ({ call: (_method: string, _path: string, _body?: unknown): unknown => null }));
vi.mock('@/api/client', () => {
  const send = (method: string) => async (path: string, arg?: { params?: unknown; data?: unknown }) =>
    http.call(method, path, arg?.data ?? arg?.params ?? arg);
  return { get: send('GET'), post: send('POST'), patch: send('PATCH'), del: send('DELETE'), put: send('PUT') };
});

import { ArpTablePanel } from '../panels/ArpTablePanel';
import { DefaultGatewayPanel } from '../panels/DefaultGatewayPanel';
import { PfTablesPanel } from '../panels/PfTablesPanel';

const LOAD = { timeout: 20_000 };
const SLOW = 60_000;
let rest: ReturnType<typeof createRestStore>;
const rows = (path: string) => rest.handle('GET', path)!.body.data as Record<string, unknown>[];

beforeEach(() => {
  rest = createRestStore();
  for (const [path, seed] of Object.entries(REST_SEED)) rest.seed(path, seed);
  http.call = (method, path, body) => rest.handle(method, path, body)?.body ?? { data: [] };
});

const show = (panel: ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>{panel}</MemoryRouter>
    </QueryClientProvider>,
  );
const confirm = (name: string) => fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name }));

describe('ARP table', () => {
  it('deletes an entry after asking', async () => {
    show(<ArpTablePanel panelId="arp-table" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Delete ARP entry 192.168.1.100' }, LOAD));
    confirm('Delete');
    await waitFor(() => expect(rows('/diagnostics/arp_table').map((r) => r.ip_address)).not.toContain('192.168.1.100'), LOAD);
  }, SLOW);
});

describe('pf tables', () => {
  it('removes one entry of the table shown', async () => {
    show(<PfTablesPanel panelId="pf-tables" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Remove 127.0.0.0/8' }, LOAD));
    confirm('Remove');
    await waitFor(() => expect(screen.queryByText('127.0.0.0/8')).toBeNull(), LOAD);
  }, SLOW);
});

describe('default gateway', () => {
  it('saves the chosen gateway', async () => {
    show(<DefaultGatewayPanel panelId="default-gateway" />);
    fireEvent.mouseDown(await screen.findByLabelText('Default gateway IPv4', {}, LOAD));
    fireEvent.click(await screen.findByRole('option', { name: 'WAN_GW' }, LOAD));
    fireEvent.click(screen.getByRole('button', { name: 'Save Default Gateway' }));
    await waitFor(
      () => expect(rest.handle('GET', '/routing/gateway/default')!.body.data).toMatchObject({ defaultgw4: 'WAN_GW' }),
      LOAD,
    );
  }, SLOW);
});
