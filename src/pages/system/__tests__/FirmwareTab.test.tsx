import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const get = vi.hoisted(() => vi.fn());
vi.mock('@/api/client', () => ({ get, post: vi.fn(), put: vi.fn(), patch: vi.fn(), del: vi.fn() }));

import { FirmwareTab } from '../FirmwareTab';

const upToDate = /Your system is up to date/;

function renderWith(check: () => Promise<unknown>) {
  get.mockImplementation((path: string) =>
    path === '/system/update' ? check() : Promise.resolve({ data: { version: '2.9.2-RELEASE' } }),
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <FirmwareTab />
    </QueryClientProvider>,
  );
}

beforeEach(() => get.mockReset());

describe('FirmwareTab', () => {
  it.each([404, 405])('does not claim to be up to date when the API has no check (%i)', async (status) => {
    renderWith(() => Promise.reject(Object.assign(new Error('no'), { response: { status } })));
    expect(await screen.findByText(/cannot check for updates/)).toBeTruthy();
    expect(screen.queryByText(upToDate)).toBeNull();
  });

  it('says the check failed and still shows the version', async () => {
    renderWith(() => Promise.reject(Object.assign(new Error('boom'), { response: { status: 500 } })));
    expect(await screen.findByText(/Could not check for updates/)).toBeTruthy();
    expect(screen.getByText('2.9.2-RELEASE')).toBeTruthy();
    expect(screen.queryByText(upToDate)).toBeNull();
  });

  it('is up to date only when the API says so', async () => {
    renderWith(() => Promise.resolve({ data: { update_available: false, current_version: '2.9.2' } }));
    expect(await screen.findByText(upToDate)).toBeTruthy();
  });
});
