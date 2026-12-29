import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), del: vi.fn() }));
vi.mock('@/api/client', () => api);

import { FirmwareTab } from '../FirmwareTab';

const STATE = {
  installed_version: '2.9.2-RELEASE', branches: [{ name: '2_9_2', description: 'Stable' }], branch: '2_9_2',
  disable_check: false, git: false,
  gitsync: { synconupgrade: false, repositoryurl: '', branch: '', minimal: false, diff: false, show_files: false, show_command: false, dryrun: false },
  check: null,
};
const answer = (check: unknown) => ({ data: { data: JSON.stringify({ ...STATE, check }) } });

function renderTab(state: () => Promise<unknown> = () => Promise.resolve(answer(null))) {
  api.get.mockImplementation((path: string) =>
    path === '/openui/system/update' ? state() : Promise.resolve({ data: { version: '2.9.2-RELEASE' } }),
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <FirmwareTab />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  api.get.mockReset();
  api.patch.mockReset();
  api.post.mockReset();
});

describe('FirmwareTab', () => {
  it('says the endpoint is missing instead of claiming to be up to date', async () => {
    renderTab(() => Promise.reject(Object.assign(new Error('no'), { response: { status: 404 } })));
    expect(await screen.findByText(/does not have this part installed/)).toBeTruthy();
    expect(screen.getByText('2.9.2-RELEASE')).toBeTruthy();
    expect(screen.queryByText(/up to date\./)).toBeNull();
  });

  it('does not say anything about updates before a check, nor after a failed one', async () => {
    renderTab();
    expect(await screen.findByText('Not checked yet.')).toBeTruthy();
    api.patch.mockResolvedValue(answer({ installed_version: '', version: '', update_available: false, busy: false, error: 'DNS servers not available' }));
    fireEvent.click(screen.getByText('Check for Updates'));
    expect(await screen.findByText(/Could not check for updates: DNS/)).toBeTruthy();
    expect(screen.queryByText(/up to date\./)).toBeNull();
  });

  it('starts an upgrade only after the word is typed', async () => {
    renderTab();
    api.patch.mockResolvedValue(answer({ installed_version: '2.9.2', version: '2.9.3', update_available: true, busy: false, error: '' }));
    api.post.mockResolvedValue({ data: {} });
    fireEvent.click(await screen.findByText('Check for Updates'));
    fireEvent.click(await screen.findByRole('button', { name: 'Upgrade' }));
    const start = screen.getByRole('button', { name: 'Start upgrade' }) as HTMLButtonElement;
    expect(start.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Type UPGRADE to confirm'), { target: { value: 'UPGRADE' } });
    expect(api.post).not.toHaveBeenCalled();
    fireEvent.click(start);
    expect(await screen.findByText(/The upgrade has started/)).toBeTruthy();
    expect(api.post).toHaveBeenCalledWith('/system/update');
  });
});
