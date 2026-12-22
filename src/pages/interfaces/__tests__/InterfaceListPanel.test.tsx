import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SnackbarProvider } from 'notistack';
import { MemoryRouter } from 'react-router-dom';
import type { PanelLayout } from '@/layout/types';
import { InterfaceListPanel } from '../panels/InterfaceListPanel';

const deleteInterface = vi.fn<(id: string) => Promise<void>>(async () => undefined);
let statusFails = false;

vi.mock('@/api/modules/interfaces', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/modules/interfaces')>()),
  fetchInterfaces: async () => [
    { id: 'wan', if: 'em0', descr: 'WAN', enable: true, ipv4_type: 'dhcp', ipv6_type: 'none', blockpriv: false, blockbogons: true, status: 'up' },
    { id: 'lan', if: 'em1', descr: 'LAN', enable: true, ipv4_type: 'static', ipv4_address: '192.168.1.1', ipv6_type: 'none', blockpriv: true, blockbogons: false, status: 'up' },
    { id: 'opt1', if: 'em2', descr: 'DMZ', enable: true, ipv4_type: 'static', ipv4_address: '10.10.10.1', ipv6_type: 'none', blockpriv: false, blockbogons: false, status: 'no carrier' },
  ],
  deleteInterface: (id: string) => deleteInterface(id),
}));

vi.mock('@/api/modules/status', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/modules/status')>()),
  fetchInterfaces: async () => {
    if (statusFails) throw new Error('down');
    return [
      { id: 'wan', descr: 'WAN', status: 'up', ipaddr: '', macaddr: '', mtu: 1500, in_bytes: 1536, out_bytes: 2048, in_packets: 0, out_packets: 0, media: '1000baseT <full-duplex>' },
    ];
  },
  fetchGateways: async () => {
    if (statusFails) throw new Error('down');
    return [{ name: 'WAN_GW', address: '', status: 'online', latency: 12.4, loss: 0, monitor: '', description: 'WAN_GW' }];
  },
}));

const cfg = (componentConfig?: Record<string, unknown>) => ({ componentConfig }) as unknown as PanelLayout;

function renderPanel(layout = cfg()) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <SnackbarProvider>
        <MemoryRouter>
          <InterfaceListPanel panelId="interface-list" layout={layout} />
        </MemoryRouter>
      </SnackbarProvider>
    </QueryClientProvider>,
  );
}

const card = (name: string) => screen.getByText(name, { selector: 'h6, p, span' }).closest('.MuiCard-root') as HTMLElement;

beforeEach(() => {
  statusFails = false;
  deleteInterface.mockClear();
});

describe('InterfaceListPanel delete guard (F14)', () => {
  it('disables delete for WAN and LAN with a reason, keeps it for others', async () => {
    renderPanel();
    await waitFor(() => expect(screen.getByText('DMZ')).toBeTruthy());
    const wanDelete = screen.getByRole('button', { name: /Delete WAN \(WAN\/LAN cannot be deleted here\)/ });
    const lanDelete = screen.getByRole('button', { name: /Delete LAN \(WAN\/LAN cannot be deleted here\)/ });
    expect((wanDelete as HTMLButtonElement).disabled).toBe(true);
    expect((lanDelete as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Delete DMZ' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('confirms a delete naming the interface and its assigned device', async () => {
    renderPanel();
    await waitFor(() => expect(screen.getByText('DMZ')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Delete DMZ' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Delete interface DMZ/)).toBeTruthy();
    expect(within(dialog).getByText(/Assigned: em2/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(deleteInterface).toHaveBeenCalledWith('opt1'));
  });

  it('guards the table layout too', async () => {
    renderPanel(cfg({ layout: 'table' }));
    await waitFor(() => expect(screen.getByText('DMZ')).toBeTruthy());
    expect((screen.getByRole('button', { name: /Delete WAN \(/ }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('InterfaceListPanel card details (F22)', () => {
  it('shows link chip text, media, traffic and the WAN gateway', async () => {
    renderPanel();
    await waitFor(() => expect(screen.getByText('WAN_GW')).toBeTruthy());
    const wan = card('WAN');
    expect(within(wan).getByText('Up')).toBeTruthy();
    expect(within(wan).getByText(/1000baseT <full-duplex>/)).toBeTruthy();
    expect(within(wan).getByText('1.5 KB')).toBeTruthy();
    expect(within(wan).getByText('2.0 KB')).toBeTruthy();
    expect(within(wan).getByText('Online')).toBeTruthy();
    expect(within(wan).getByText('12.4 ms')).toBeTruthy();
    // No status row and no gateway for DMZ: dashes, no gateway tile, no crash.
    const dmz = card('DMZ');
    expect(within(dmz).getByText('No carrier')).toBeTruthy();
    expect(within(dmz).getAllByText('—').length).toBeGreaterThanOrEqual(2);
    expect(within(dmz).queryByText('Gateway')).toBeNull();
  });

  it('renders dashes when status endpoints fail', async () => {
    statusFails = true;
    renderPanel();
    await waitFor(() => expect(screen.getByText('DMZ')).toBeTruthy());
    const wan = card('WAN');
    expect(within(wan).getByText('Gateway')).toBeTruthy();
    expect(within(wan).getAllByText('—').length).toBeGreaterThanOrEqual(3);
  });

  it('hides traffic, gateway and link details when turned off', async () => {
    renderPanel(cfg({ showTraffic: false, showGateway: false, showLinkDetails: false }));
    await waitFor(() => expect(screen.getByText('DMZ')).toBeTruthy());
    const wan = card('WAN');
    expect(within(wan).queryByText('In (total)')).toBeNull();
    expect(within(wan).queryByText('Gateway')).toBeNull();
    expect(within(wan).queryByText(/1000baseT/)).toBeNull();
  });
});
