import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.hoisted(() => vi.fn());
const post = vi.hoisted(() => vi.fn());
const patch = vi.hoisted(() => vi.fn());
vi.mock('@/api/client', () => ({ get, post, patch, put: vi.fn(), del: vi.fn() }));

import { DhcpServerTab } from '../DhcpServerTab';

describe('DHCP on an interface without settings', () => {
  beforeEach(() => {
    post.mockReset().mockResolvedValue({ data: {} });
    patch.mockReset();
    get.mockReset().mockImplementation((path: string) =>
      Promise.resolve({
        data:
          path === '/interfaces'
            ? [
                { id: 'wan', if: 'vtnet0', descr: 'WAN', enable: true, typev4: 'dhcp' },
                { id: 'lan', if: 'vtnet1', descr: 'TEST_LAN', enable: true, typev4: 'static', ipaddr: '192.168.1.1', subnet: 24 },
              ]
            : [],
      }),
    );
  });

  it('offers it, creates the settings and only then offers to apply', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <DhcpServerTab />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(screen.getByRole('combobox').textContent).toBe('TEST_LAN'));

    fireEvent.change(screen.getByLabelText('Range From'), { target: { value: '192.168.1.100' } });
    fireEvent.change(screen.getByLabelText('Range To'), { target: { value: '192.168.1.199' } });
    expect(screen.queryByText('Apply Changes')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /save settings/i }));

    expect(await screen.findByText('Apply Changes')).toBeTruthy();
    expect(post).toHaveBeenCalledWith('/services/dhcp_server', {
      interface: 'lan',
      range_from: '192.168.1.100',
      range_to: '192.168.1.199',
    });
    expect(patch).not.toHaveBeenCalled();
  });
});
