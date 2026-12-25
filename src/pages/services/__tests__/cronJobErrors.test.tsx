import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const createCronJob = vi.hoisted(() => vi.fn());

vi.mock('@/api/modules/services', async (original) => ({
  ...(await original<typeof import('@/api/modules/services')>()),
  fetchCronJobs: vi.fn().mockResolvedValue({ data: [] }),
  createCronJob,
  updateCronJob: vi.fn(),
  deleteCronJob: vi.fn(),
}));

import { CronJobsTab } from '../CronJobsTab';

describe('CronJobsTab save errors', () => {
  it('keeps the dialog open and says the Cron package is not installed', async () => {
    createCronJob.mockRejectedValue(
      Object.assign(new Error('Request failed with status code 404'), {
        response: {
          status: 404,
          data: { code: 404, status: 'not found', message: "The requested action requires the 'pfSense-pkg-Cron' package but it is not installed." },
        },
      }),
    );
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <CronJobsTab />
      </QueryClientProvider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: /add/i }));
    fireEvent.change(screen.getByRole('textbox', { name: /command/i }), { target: { value: '/usr/bin/true' } });
    fireEvent.submit(screen.getByRole('textbox', { name: /command/i }).closest('form')!);

    const dialog = screen.getByRole('dialog');
    const alert = await within(dialog).findByRole('alert');
    expect(alert.textContent).toContain('Package not installed');
    expect(alert.textContent).toContain('pfSense-pkg-Cron');
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
});
