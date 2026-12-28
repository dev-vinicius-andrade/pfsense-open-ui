import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.hoisted(() => vi.fn());
const post = vi.hoisted(() => vi.fn());
const patch = vi.hoisted(() => vi.fn());
vi.mock('@/api/client', () => ({ get, post, patch, put: vi.fn(), del: vi.fn() }));

import { DhcpServerExtras } from '../DhcpServerExtras';

describe('DHCP pools', () => {
  const onChanged = vi.fn();

  beforeEach(() => {
    onChanged.mockReset();
    post.mockReset().mockResolvedValue({ data: {} });
    patch.mockReset().mockResolvedValue({ data: {} });
    get.mockReset().mockImplementation((path: string) =>
      Promise.resolve({
        data: path.endsWith('address_pools')
          ? [{ id: 0, parent_id: 'lan', range_from: '10.0.0.10', range_to: '10.0.0.20', gateway: '10.0.0.1' }]
          : [],
      }),
    );
  });

  const show = () =>
    render(
      <QueryClientProvider client={new QueryClient()}>
        <DhcpServerExtras iface="lan" onChanged={onChanged} />
      </QueryClientProvider>,
    );

  it('changes only what was edited', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Pool' }));
    fireEvent.change(screen.getByLabelText(/Pool Range To/), { target: { value: '10.0.0.30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(patch).toHaveBeenCalledWith('/services/dhcp_server/address_pool', { parent_id: 'lan', id: 0, range_to: '10.0.0.30' });
  });

  it('adds a custom option to the interface', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Add Option' }));
    fireEvent.change(screen.getByLabelText(/^Value/), { target: { value: 'boot.example' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith('/services/dhcp_server/custom_option', {
      parent_id: 'lan', number: 66, type: 'text', value: 'boot.example',
    });
  });
});
