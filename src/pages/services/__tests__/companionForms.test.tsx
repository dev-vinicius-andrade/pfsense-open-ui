import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const get = vi.hoisted(() => vi.fn());
const patch = vi.hoisted(() => vi.fn());
vi.mock('@/api/client', () => ({ get, patch, post: vi.fn(), put: vi.fn(), del: vi.fn() }));

import { SnmpTab } from '../companion/SnmpTab';

beforeEach(() => {
  get.mockReset();
  patch.mockReset().mockResolvedValue({});
});

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })}>
      <SnmpTab />
    </QueryClientProvider>,
  );

describe('companion settings', () => {
  it('says when the firewall lacks the endpoint', async () => {
    get.mockRejectedValue({ response: { status: 404 } });
    show();
    expect(await screen.findByText(/does not have the endpoint for SNMP/)).toBeTruthy();
  });

  it('sends only what changed', async () => {
    get.mockResolvedValue({
      data: {
        enable: false, pollport: '161', syslocation: '', syscontact: '', has_rocommunity: true, trapenable: false,
        ipprotocol: 'inet', bindip: [], bind_choices: [],
      },
    });
    show();
    fireEvent.click(await screen.findByLabelText('Enable SNMP Daemon'));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(patch).toHaveBeenCalled());
    expect(patch.mock.calls[0].slice(0, 2)).toEqual(['/openui/services/snmp', { enable: true }]);
  });
});
