import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SnackbarProvider } from 'notistack';
import type { ReactElement } from 'react';
import type { PanelLayout } from '@/layout/types';
import { NatContextProvider } from '../NatContext';
import { PortForwardsPanel } from '../panels/PortForwardsPanel';
import { OutboundNatPanel } from '../panels/OutboundNatPanel';
import { OneToOneNatPanel } from '../panels/OneToOneNatPanel';

const row = { id: 1, disabled: false, interface: 'wan', protocol: 'tcp', source: 'any', destination: 'wanip', destport: '80', target: '10.0.0.5', local_port: '8080', descr: 'web', external: '1.2.3.4', ipprotocol: 'inet' };

vi.mock('@/api/modules/nat', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/modules/nat')>()),
  fetchPortForwards: async () => [row],
  fetchOutboundNatMappings: async () => [{ ...row, target: '1.2.3.4', targetip: '1.2.3.4' }],
  fetchOutboundNatMode: async () => ({ mode: 'automatic' }),
  fetchOneToOneNatMappings: async () => [row],
}));

const cfg = (componentConfig?: Record<string, unknown>) => ({ componentConfig }) as unknown as PanelLayout;

function renderPanel(ui: ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <SnackbarProvider>
        <NatContextProvider>{ui}</NatContextProvider>
      </SnackbarProvider>
    </QueryClientProvider>,
  );
}

const headers = () => screen.getAllByRole('columnheader').map((h) => h.textContent);

describe.each([
  ['port-forwards', (l?: PanelLayout) => <PortForwardsPanel panelId="port-forwards" layout={l} />],
  ['outbound-nat', (l?: PanelLayout) => <OutboundNatPanel panelId="outbound-nat" layout={l} />],
  ['one-to-one-nat', (l?: PanelLayout) => <OneToOneNatPanel panelId="one-to-one-nat" layout={l} />],
] as const)('%s', (_id, make) => {
  it('shows every column with defaults', async () => {
    renderPanel(make(cfg()));
    await waitFor(() => expect(headers()).toContain('Description'));
    expect(headers()).toContain('Status');
    expect(headers()).toContain('Interface');
  });

  it('hides a column and keeps header and cells in sync', async () => {
    const { container } = renderPanel(make(cfg({ showDescription: false })));
    await waitFor(() => expect(headers()).toContain('Status'));
    expect(headers()).not.toContain('Description');
    const ths = container.querySelectorAll('thead th').length;
    expect(container.querySelectorAll('tbody tr:first-child td').length).toBe(ths);
    expect(screen.queryByText('web')).toBeNull();
  });

  it('hides the toolbar buttons independently', async () => {
    renderPanel(make(cfg({ showAddButton: false })));
    await waitFor(() => expect(screen.getByRole('button', { name: /refresh/i })).toBeTruthy());
    expect(screen.queryByRole('button', { name: /^add/i })).toBeNull();
  });

  it('renders without a layout (falls back to defaults)', async () => {
    renderPanel(make(undefined));
    await waitFor(() => expect(headers()).toContain('Description'));
  });
});

describe('port-forwards reorder toggle', () => {
  it('shows drag handles by default and removes them when disabled', async () => {
    const on = renderPanel(<PortForwardsPanel panelId="port-forwards" layout={cfg()} />);
    await waitFor(() => expect(screen.getAllByLabelText('Drag to reorder').length).toBe(1));
    on.unmount();
    renderPanel(<PortForwardsPanel panelId="port-forwards" layout={cfg({ enableReorder: false })} />);
    await waitFor(() => expect(headers()).toContain('Status'));
    expect(screen.queryAllByLabelText('Drag to reorder').length).toBe(0);
  });
});
