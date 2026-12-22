import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/api/modules/status', () => ({
  fetchGateways: vi.fn(async () => [
    { name: 'WAN_DHCP', description: 'WAN', address: '203.0.113.1', status: 'online', latency: 12.34, loss: 0, monitor: '' },
    { name: 'WAN2', description: '', address: '198.51.100.1', status: 'offline', latency: 0, loss: 100, monitor: '' },
  ]),
}));

import { GatewaysSection } from '../GatewaysSection';

/** Every media query matches: `down('sm')` is true, as on a phone. */
function emulatePhone(matches: boolean) {
  window.matchMedia = ((query: string) => ({
    matches,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
}

function renderSection(config = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <GatewaysSection config={config} />
    </QueryClientProvider>,
  );
}

const originalMatchMedia = window.matchMedia;
afterEach(() => {
  window.matchMedia = originalMatchMedia;
});

describe('GatewaysSection', () => {
  it('renders a stacked list on phones, no table', async () => {
    emulatePhone(true);
    renderSection();
    const list = await screen.findByRole('list', { name: 'Gateways' });
    expect(document.querySelector('table')).toBeNull();
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(within(items[0]).getByText('WAN')).toBeTruthy();
    expect(within(items[0]).getByText('Online')).toBeTruthy();
    expect(within(items[0]).getByText('203.0.113.1')).toBeTruthy();
    expect(within(items[0]).getByText('Latency 12.3 ms · Loss 0.0 %')).toBeTruthy();
    // No description: the gateway name is shown
    expect(within(items[1]).getByText('WAN2')).toBeTruthy();
  });

  it('respects the column toggles in the stacked list', async () => {
    emulatePhone(true);
    renderSection({ showAddress: false, showLoss: false });
    const list = await screen.findByRole('list', { name: 'Gateways' });
    expect(within(list).queryByText('203.0.113.1')).toBeNull();
    expect(within(list).getByText('Latency 12.3 ms')).toBeTruthy();
  });

  it('keeps the table on wider screens', async () => {
    emulatePhone(false);
    renderSection();
    expect(await screen.findByRole('table')).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Gateways' })).toBeNull();
  });
});
