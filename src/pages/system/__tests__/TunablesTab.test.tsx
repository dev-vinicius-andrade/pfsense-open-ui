import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const api = vi.hoisted(() => ({ createTunable: vi.fn(), updateTunable: vi.fn() }));

vi.mock('@/api/modules/system', async (original) => ({
  ...(await original<typeof import('@/api/modules/system')>()),
  ...api,
  fetchTunables: vi.fn().mockResolvedValue({
    data: [{ name: 'kern.ipc.nmbclusters', value: '1000', description: '', type: 'loader' }],
  }),
  deleteTunable: vi.fn(),
}));

import { TunablesTab } from '../TunablesTab';

function renderTab() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <TunablesTab />
    </QueryClientProvider>,
  );
}

describe('TunablesTab form', () => {
  let consoleError: MockInstance<typeof console.error>;

  beforeEach(() => {
    vi.clearAllMocks();
    api.createTunable.mockResolvedValue({ data: {} });
    api.updateTunable.mockResolvedValue({ data: {} });
    consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleError.mockRestore();
  });

  it('creates a tunable with the chosen type and logs no console error', async () => {
    renderTab();
    fireEvent.click(await screen.findByRole('button', { name: 'Add Tunable' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(consoleError.mock.calls).toEqual([]);

    fireEvent.change(dialog.getByLabelText(/Tunable Name/), { target: { value: 'kern.test' } });
    fireEvent.change(dialog.getByLabelText(/^Value/), { target: { value: '1' } });
    fireEvent.mouseDown(dialog.getByRole('combobox', { name: 'Type' }));
    fireEvent.click(screen.getByRole('option', { name: 'loader' }));
    fireEvent.submit(dialog.getByLabelText('Type').closest('form')!);

    await waitFor(() => expect(api.createTunable).toHaveBeenCalled());
    expect(api.createTunable.mock.calls[0][0]).toEqual({
      name: 'kern.test', value: '1', description: '', type: 'loader',
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(consoleError.mock.calls).toEqual([]);
  });

  it('opens an existing tunable with its type selected and logs no console error', async () => {
    renderTab();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    const dialog = within(screen.getByRole('dialog'));

    expect(consoleError.mock.calls).toEqual([]);
    expect(dialog.getByRole('combobox', { name: 'Type' }).textContent).toBe('loader');
  });
});
