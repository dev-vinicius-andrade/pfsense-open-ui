import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SnackbarProvider } from 'notistack';

const get = vi.hoisted(() => vi.fn());
vi.mock('@/api/client', () => ({ get, patch: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() }));

import { DhcpServerTab } from '../DhcpServerTab';
import { DnsResolverTab } from '../DnsResolverTab';
import { NtpTab } from '../NtpTab';
import { SshTab } from '../SshTab';

/** What a box answers; `pending` paths never answer, like a slow box. */
const ANSWERS: Record<string, unknown> = {
  '/services/dhcp_servers': [{ id: 'lan', enable: true, range_from: '192.168.1.100', range_to: '192.168.1.199' }],
  '/services/dhcp_server/static_mappings': [],
  '/status/dhcp_server/leases': [],
  '/services/dns_resolver/settings': { enable: true, port: '53' },
  '/services/dns_resolver/host_overrides': [],
  '/services/ntp/settings': { enable: true, statsgraph: false },
  '/openui/services/ntp/time_servers': { servers: [] },
  '/services/ssh': { enable: true, port: '22' },
};

let pending: string[] = [];

beforeEach(() => {
  pending = [];
  get.mockReset().mockImplementation((path: string) =>
    pending.includes(path) ? new Promise(() => undefined) : Promise.resolve({ data: ANSWERS[path] }),
  );
});

const renderTab = (tab: React.ReactNode) =>
  render(
    // retryDelay 0: the tabs' own retry policy is under test, not the wait between tries.
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })}>
      <SnackbarProvider>{tab}</SnackbarProvider>
    </QueryClientProvider>,
  );

const requested = () => get.mock.calls.map(([path]) => path as string);
const saveButton = () => screen.getByRole('button', { name: 'Save Settings' }) as HTMLButtonElement;

describe('services settings forms', () => {
  it('shows the NTP form and reacts while the time servers are still loading', async () => {
    pending = ['/openui/services/ntp/time_servers'];
    renderTab(<NtpTab />);
    expect(await screen.findByText('NTP Settings')).toBeTruthy();
    expect(saveButton().disabled).toBe(true);
    fireEvent.click(screen.getByLabelText('Stats Graph'));
    expect(saveButton().disabled).toBe(false);
    expect(requested()).toContain('/openui/services/ntp/time_servers');
  });

  it('asks for no time servers when their table is hidden', async () => {
    renderTab(<NtpTab config={{ showTimeServers: false }} />);
    expect(await screen.findByText('NTP Settings')).toBeTruthy();
    expect(requested()).toEqual(['/services/ntp/settings']);
  });

  it('shows the DHCP form while mappings and leases are still loading', async () => {
    pending = ['/services/dhcp_server/static_mappings', '/status/dhcp_server/leases'];
    renderTab(<DhcpServerTab />);
    expect(await screen.findByDisplayValue('192.168.1.199')).toBeTruthy();
    expect(saveButton().disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Range To'), { target: { value: '192.168.1.150' } });
    expect(saveButton().disabled).toBe(false);
    expect(requested()).toEqual(
      expect.arrayContaining(['/services/dhcp_servers', '/services/dhcp_server/static_mappings', '/status/dhcp_server/leases']),
    );
  });

  it('asks for no mappings or leases when their tables are hidden', async () => {
    renderTab(<DhcpServerTab config={{ showLeases: false, showStaticMappings: false }} />);
    expect(await screen.findByDisplayValue('192.168.1.199')).toBeTruthy();
    expect(requested()).not.toContain('/services/dhcp_server/static_mappings');
    expect(requested()).not.toContain('/status/dhcp_server/leases');
  });

  it('asks for no host overrides when their table is hidden', async () => {
    renderTab(<DnsResolverTab config={{ showHostOverrides: false, showDomainOverrides: false, showAccessLists: false }} />);
    expect(await screen.findByText('DNS Resolver Settings')).toBeTruthy();
    expect(requested()).toContain('/services/dns_resolver/settings');
    expect(requested()).not.toContain('/services/dns_resolver/host_overrides');
  });

  it('shows a 4xx at once instead of asking again', async () => {
    get.mockRejectedValue({ response: { status: 403 } });
    renderTab(<SshTab />);
    expect(await screen.findByText('Failed to load SSH settings.')).toBeTruthy();
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('still tries once more after a server error', async () => {
    get.mockRejectedValueOnce({ response: { status: 502 } });
    renderTab(<SshTab />);
    expect(await screen.findByText('SSH Settings')).toBeTruthy();
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
  });
});
