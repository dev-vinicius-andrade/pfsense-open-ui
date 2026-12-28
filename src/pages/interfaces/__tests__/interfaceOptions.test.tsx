import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { SnackbarProvider } from 'notistack';
import { createRestStore } from '@/mocks/restStore';
import { REST_SEED } from '@/mocks/restSeed';
import { handleOpenUiMock } from '@/mocks/openuiMock';

const calls = vi.hoisted(() => ({ sent: [] as { method: string; path: string; body: unknown }[], run: (_m: string, _p: string, _b?: unknown): unknown => null }));
vi.mock('@/api/client', () => {
  const send = (method: string) => async (path: string, body?: unknown) => calls.run(method, path, body);
  return { get: send('GET'), post: send('POST'), patch: send('PATCH'), del: send('DELETE'), put: send('PUT') };
});

import { InterfaceConfigPage } from '../InterfaceConfigPage';

beforeEach(() => {
  const rest = createRestStore({ aliasNames: () => [] });
  for (const [path, rows] of Object.entries(REST_SEED)) rest.seed(path, rows);
  calls.sent = [];
  calls.run = (method, path, body) => {
    if (method !== 'GET') calls.sent.push({ method, path, body });
    const stored = rest.handle(method, path, body as Record<string, unknown>);
    if (stored) return stored.body;
    return handleOpenUiMock(method, path, body, rest) ?? { data: [] };
  };
});

describe('interface settings through the companion endpoint', () => {
  it('saves a DHCP client option together with the base settings in one request', async () => {
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <SnackbarProvider>
          <MemoryRouter initialEntries={['/interfaces/wan/edit']}>
            <Routes><Route path="/interfaces/:id/edit" element={<InterfaceConfigPage />} /></Routes>
          </MemoryRouter>
        </SnackbarProvider>
      </QueryClientProvider>,
    );

    fireEvent.change(await screen.findByLabelText('DHCP hostname'), { target: { value: 'edge' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(calls.sent).toHaveLength(1));
    expect(calls.sent[0].path).toBe('/openui/interface/options');
    const input = JSON.parse((calls.sent[0].body as { input: string }).input);
    expect(input).toMatchObject({ id: 'wan', options: { dhcphostname: 'edge' } });
  });
});
