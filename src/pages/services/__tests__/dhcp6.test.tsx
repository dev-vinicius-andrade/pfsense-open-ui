import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.hoisted(() => vi.fn());
const post = vi.hoisted(() => vi.fn());
vi.mock('@/api/client', () => ({ get, post, patch: vi.fn(), put: vi.fn(), del: vi.fn() }));

import { createRestStore } from '@/mocks/restStore';
import { Dhcp6LeasesSection } from '../dhcp6/Dhcp6LeasesSection';
import { Dhcp6RelayTab } from '../dhcp6/Dhcp6RelayTab';
import { Dhcp6ServerTab } from '../dhcp6/Dhcp6ServerTab';
import { RouterAdvertisementTab } from '../dhcp6/RouterAdvertisementTab';

const show = (node: React.ReactNode) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{node}</QueryClientProvider>);

/** The answers of the demo store, so the pages and the demo stay in step. */
function useDemo() {
  const store = createRestStore({ aliasNames: () => [] });
  const answer = async (method: string, path: string, input?: unknown) => {
    const result = store.handle(method, path, input)!;
    if (result.status >= 400) throw Object.assign(new Error('refused'), { response: { status: result.status, data: result.body } });
    return result.body;
  };
  get.mockReset().mockImplementation((path: string) => answer('GET', path));
  post.mockReset().mockImplementation((path: string, body: unknown) => answer('POST', path, body));
}

const sent = () => post.mock.calls.at(-1)![1];

describe('DHCPv6 pages', { timeout: 30_000 }, () => {
  beforeEach(useDemo);

  it('saves only the changed server settings', async () => {
    show(<Dhcp6ServerTab />);
    fireEvent.change(await screen.findByLabelText('Address Pool Range To'), { target: { value: 'fd00:1::3000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Settings' }));

    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(sent()).toEqual({ action: 'save_server', interface: 'lan', index: -1, target: '', values: { range_to: 'fd00:1::3000' } });
  });

  it('shows why a static mapping was refused, and deletes one by position and DUID', async () => {
    show(<Dhcp6ServerTab />);
    fireEvent.click(await screen.findByRole('button', { name: 'Add Static Mapping' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/DUID/), { target: { value: 'nonsense' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await within(dialog).findByText('A valid DUID must be specified.')).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    fireEvent.click(screen.getByRole('button', { name: /^Delete mapping/ }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(sent()).toMatchObject({ action: 'delete_mapping', index: 0, target: '00:01:00:01:2a:2b:2c:2d:aa:bb:cc:dd:ee:ff' }));
    expect(await screen.findByText('No static mappings.')).toBeTruthy();
  });

  it('saves a router advertisement setting', async () => {
    show(<RouterAdvertisementTab />);
    fireEvent.change(await screen.findByLabelText('Maximum RA Interval'), { target: { value: '900' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Settings' }));
    await waitFor(() => expect(sent()).toMatchObject({ action: 'save_ra', interface: 'lan', values: { ramaxrtradvinterval: '900' } }));
  });

  it('does not let the relay run beside the server', async () => {
    show(<Dhcp6RelayTab />);
    expect((await screen.findByRole<HTMLInputElement>('checkbox', { name: 'Enable DHCPv6 Relay' })).disabled).toBe(true);
    expect(screen.getByText(/cannot be enabled while the DHCPv6 server/)).toBeTruthy();
  });

  it('turns a lease into a static mapping and deletes an offline lease', async () => {
    show(<Dhcp6LeasesSection />);
    fireEvent.click(await screen.findByRole('button', { name: 'Add static mapping for fd00:1::1001' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(sent()).toMatchObject({ action: 'save_mapping', interface: 'lan', index: -1, values: { hostname: 'laptop' } }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    fireEvent.click(screen.getByRole('button', { name: 'Delete lease fd00:1::1001' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(sent()).toMatchObject({ action: 'delete_lease', target: 'fd00:1::1001' }));
  });

  it('says when the endpoints are not installed', async () => {
    get.mockReset().mockRejectedValue(Object.assign(new Error('missing'), { response: { status: 404 } }));
    show(<Dhcp6ServerTab />);
    expect(await screen.findByText(/does not have the DHCPv6 endpoints/)).toBeTruthy();
  });
});
