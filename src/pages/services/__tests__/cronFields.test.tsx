import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const createCronJob = vi.hoisted(() => vi.fn().mockResolvedValue({ data: {} }));

const fetchPackages = vi.hoisted(() => vi.fn().mockResolvedValue({ data: [] }));

vi.mock('@/api/modules/system', async (original) => ({
  ...(await original<typeof import('@/api/modules/system')>()),
  fetchPackages,
}));

vi.mock('@/api/modules/services', async (original) => ({
  ...(await original<typeof import('@/api/modules/services')>()),
  fetchCronJobs: vi.fn().mockResolvedValue({ data: [] }),
  createCronJob,
  updateCronJob: vi.fn(),
  deleteCronJob: vi.fn(),
}));

import { CronJobsTab } from '../CronJobsTab';

function renderTab() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <CronJobsTab />
    </QueryClientProvider>,
  );
}

describe('CronJobsTab', () => {
  it('says the Cron package is missing instead of letting the save fail', async () => {
    fetchPackages.mockResolvedValueOnce({ data: [{ name: 'RESTAPI' }] });
    renderTab();

    expect(await screen.findByText(/cron package is not installed/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /add/i })).toHaveProperty('disabled', true);
  });

  it('creates a job with the field names the REST API requires', async () => {
    renderTab();

    fireEvent.click(await screen.findByRole('button', { name: /add/i }));
    fireEvent.change(screen.getByRole('textbox', { name: /command/i }), { target: { value: '/usr/bin/true' } });
    fireEvent.submit(screen.getByRole('textbox', { name: /command/i }).closest('form')!);

    await waitFor(() => expect(createCronJob).toHaveBeenCalled());
    const input = createCronJob.mock.calls[0][0];
    expect(input).toMatchObject({ mday: '*', wday: '*', who: 'root', command: '/usr/bin/true' });
    expect(input).not.toHaveProperty('day_of_month');
    expect(input).not.toHaveProperty('user');
  });
});
