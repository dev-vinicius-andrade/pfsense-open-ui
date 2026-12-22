import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ConfigWidgetRenderer } from '../ConfigWidgetRenderer';
import type { ConfigWidget } from '@/config/schema';

const get = vi.fn();
vi.mock('@/api/client', () => ({ get: (...args: unknown[]) => get(...args) }));

const widget = (over: Partial<ConfigWidget>): ConfigWidget => ({
  id: 'w1',
  type: 'config',
  title: 'Devices',
  refreshInterval: 30,
  dataSource: 'dhcp-leases',
  displayType: 'stat-card',
  ...over,
});

function renderWidget(w: ConfigWidget) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ConfigWidgetRenderer widget={w} />
    </QueryClientProvider>,
  );
}

describe('ConfigWidgetRenderer', () => {
  beforeEach(() => get.mockReset());

  it('shows the number of rows when the endpoint returns a bare array', async () => {
    get.mockResolvedValue({ data: [{ ip: '1' }, { ip: '2' }, { ip: '3' }] });
    renderWidget(widget({}));
    expect(await screen.findByText('3')).toBeTruthy();
  });

  it('uses a field mapping on an object response', async () => {
    get.mockResolvedValue({ data: { count: 247, max: 1000, usage_percent: 0.2 } });
    renderWidget(widget({ dataSource: 'state-table-size', fieldMapping: { value: 'count' } }));
    expect(await screen.findByText('247')).toBeTruthy();
  });
});
