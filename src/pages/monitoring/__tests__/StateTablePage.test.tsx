import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/api/modules/monitoring', () => ({
  fetchFirewallStates: vi.fn(),
  killFirewallState: vi.fn(),
  canKillFirewallState: (s: { source: string }) => !s.source.includes('::'),
}));

import { fetchFirewallStates, killFirewallState } from '@/api/modules/monitoring';
import { StateTablePage } from '../StateTablePage';

const state = {
  id: 's1',
  protocol: 'tcp',
  source: '10.0.0.1',
  'source-port': '1234',
  destination: '1.1.1.1',
  'dest-port': '443',
  state: 'ESTABLISHED:ESTABLISHED',
  age: 60,
  expiry: 600,
  endpoints: { source: '10.0.0.1:1234', destination: '1.1.1.1:443' },
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <StateTablePage />
    </QueryClientProvider>,
  );
}

describe('StateTablePage', () => {
  beforeEach(() => {
    vi.mocked(fetchFirewallStates).mockReset();
    vi.mocked(killFirewallState).mockReset();
    vi.mocked(fetchFirewallStates).mockResolvedValue({
      status: 'ok',
      data: [state],
      total: 1,
      page: 1,
      perPage: 25,
    } as never);
  });

  it('loads on mount and refetches when the search text changes', async () => {
    renderPage();
    await screen.findByText('10.0.0.1:1234');
    expect(fetchFirewallStates).toHaveBeenLastCalledWith({ page: 1, perPage: 25, search: undefined });

    fireEvent.change(screen.getByPlaceholderText(/search states/i), { target: { value: '1.1.1.1' } });
    await waitFor(() =>
      expect(fetchFirewallStates).toHaveBeenLastCalledWith({ page: 1, perPage: 25, search: '1.1.1.1' }),
    );
  });

  it('says that every state between the two hosts is killed, and passes the row on', async () => {
    vi.mocked(killFirewallState).mockResolvedValue({} as never);
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Kill state s1' }));
    expect(screen.getByText(/all states between 10\.0\.0\.1 and 1\.1\.1\.1/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Kill State' }));
    await waitFor(() => expect(vi.mocked(killFirewallState).mock.calls[0]?.[0]).toMatchObject({ endpoints: state.endpoints }));
  });

  it('shows an error when the fetch fails', async () => {
    vi.mocked(fetchFirewallStates).mockRejectedValue(new Error('boom'));
    renderPage();
    expect(await screen.findByText('boom')).toBeTruthy();
  });
});
