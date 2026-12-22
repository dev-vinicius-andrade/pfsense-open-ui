import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/api/modules/status', () => ({
  fetchInterfaces: vi.fn(async () => [
    { id: 'wan', descr: 'WAN', status: 'up', ipaddr: '203.0.113.10', in_bytes: 2048, out_bytes: 1024 },
    { id: 'opt1', descr: '', status: 'down', ipaddr: '', in_bytes: 0, out_bytes: 0 },
  ]),
}));

import { InterfacesSection } from '../InterfacesSection';
import { INTERFACES_DEFAULT_CONFIG, type InterfacesConfig } from '../interfacesConfig';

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

function renderSection(config: Partial<InterfacesConfig> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <InterfacesSection config={{ ...INTERFACES_DEFAULT_CONFIG, ...config }} />
    </QueryClientProvider>,
  );
}

const originalMatchMedia = window.matchMedia;
afterEach(() => {
  window.matchMedia = originalMatchMedia;
});

describe('InterfacesSection', () => {
  it('renders a stacked list on phones instead of the table', async () => {
    emulatePhone(true);
    renderSection();
    const list = await screen.findByRole('list', { name: 'Interfaces' });
    expect(document.querySelector('table')).toBeNull();
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(within(items[0]).getByText('WAN')).toBeTruthy();
    expect(within(items[0]).getByText('Online')).toBeTruthy();
    expect(within(items[0]).getByText('203.0.113.10')).toBeTruthy();
    expect(within(items[0]).getByText('In 2.0 KB · Out 1.0 KB')).toBeTruthy();
    // No description: the interface id; no address: a placeholder
    expect(within(items[1]).getByText('opt1')).toBeTruthy();
    expect(within(items[1]).getByText('No IP assigned')).toBeTruthy();
  });

  it('respects the column toggles in the stacked list', async () => {
    emulatePhone(true);
    renderSection({ showIp: false, showInOut: false, showStatus: false });
    const list = await screen.findByRole('list', { name: 'Interfaces' });
    expect(within(list).queryByText('203.0.113.10')).toBeNull();
    expect(within(list).queryByText(/^In /)).toBeNull();
    expect(within(list).queryByText('Online')).toBeNull();
    expect(within(list).getByText('WAN')).toBeTruthy();
  });

  it('keeps the table on wider screens', async () => {
    emulatePhone(false);
    renderSection();
    expect(await screen.findByRole('table')).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Interfaces' })).toBeNull();
  });

  it('keeps the card layout on phones when cards are chosen', async () => {
    emulatePhone(true);
    renderSection({ layout: 'cards' });
    expect(await screen.findByText('WAN')).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Interfaces' })).toBeNull();
    expect(document.querySelector('table')).toBeNull();
  });
});
