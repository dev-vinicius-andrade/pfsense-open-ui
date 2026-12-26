import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { SnackbarProvider } from 'notistack';
import { createRestStore } from '@/mocks/restStore';
import { REST_SEED, SEED_INTERFACES } from '@/mocks/restSeed';

type Body = Record<string, unknown>;
const http = vi.hoisted(() => ({
  writes: [] as { method: string; path: string; body?: Record<string, unknown> }[],
  call: (_method: string, _path: string, _body?: unknown): unknown => null,
}));
vi.mock('@/api/client', () => {
  const send = (method: string) => async (path: string, arg?: { params?: unknown }) => {
    const body = (arg && 'params' in arg ? arg.params : arg) as Record<string, unknown> | undefined;
    if (method !== 'GET') http.writes.push({ method, path, body });
    return http.call(method, path, body);
  };
  return { get: send('GET'), post: send('POST'), patch: send('PATCH'), del: send('DELETE'), put: send('PUT') };
});

import { deleteInterface } from '@/api/modules/interfaces';
import { InterfaceConfigPage } from '../InterfaceConfigPage';

// MUI forms render slowly under a loaded full run.
const LOAD = { timeout: 10_000 };
const SLOW = 40_000;

let rest: ReturnType<typeof createRestStore>;
const rows = () => rest.handle('GET', '/interfaces')!.body.data as Body[];

beforeEach(() => {
  rest = createRestStore();
  for (const [path, seed] of Object.entries(REST_SEED)) rest.seed(path, seed);
  http.writes = [];
  http.call = (method, path, body) => {
    const result = rest.handle(method, path, body);
    if (result && result.status >= 400) throw Object.assign(new Error('Request failed'), { response: { status: result.status, data: result.body } });
    return result?.body ?? { data: [] };
  };
});

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SnackbarProvider>
        <MemoryRouter initialEntries={['/interfaces/new']}>
          <Routes>
            <Route path="/interfaces/new" element={<InterfaceConfigPage />} />
            <Route path="*" element={<p>left the form</p>} />
          </Routes>
        </MemoryRouter>
      </SnackbarProvider>
    </QueryClientProvider>,
  );

const portSelect = () => screen.findByRole('combobox', { name: /Network Port/ }, LOAD);
const assign = () => screen.getByRole('button', { name: 'Assign' });
const describeAs = (value: string) => fireEvent.change(screen.getByLabelText(/^Description/), { target: { value } });
const choosePort = async (name: RegExp) => {
  const select = await portSelect();
  await waitFor(() => expect(assign()).toHaveProperty('disabled', false), LOAD);
  fireEvent.mouseDown(select);
  fireEvent.click(await screen.findByRole('option', { name }, LOAD));
};

describe('assigning an interface', () => {
  it('explains a refusal caused by leftover DHCP settings', async () => {
    const serve = http.call;
    http.call = (method, path, body) => {
      if (method !== 'POST' || path !== '/interface') return serve(method, path, body);
      throw Object.assign(new Error('Request failed'), {
        response: {
          status: 400,
          data: {
            response_id: 'NETWORK_INTERFACE_CANNOT_CHANGE_TYPEV4_WHILE_DHCP_SERVER_ENABLED',
            message: 'Field `typev4` cannot be changed from `static`.',
          },
        },
      });
    };
    show();
    await choosePort(/^em4/);
    describeAs('GUESTS');
    fireEvent.click(assign());
    const notice = await screen.findByText(/settings from an interface that was removed/, {}, LOAD);
    expect(notice.textContent).toContain('cannot be changed from `static`');
    expect(screen.getByRole('link', { name: /Assignments/ }).getAttribute('href')).toBe('/interfaces_assign.php');
  }, SLOW);

  it('offers only free ports and creates a switched-off interface', async () => {
    show();
    await choosePort(/^em4/);
    describeAs('GUESTS');
    fireEvent.click(assign());
    await waitFor(() => expect(rows().some((r) => r.descr === 'GUESTS')).toBe(true), LOAD);
    expect(http.writes[0]).toEqual({
      method: 'POST',
      path: '/interface',
      body: { if: 'em4', descr: 'GUESTS', enable: false, blockpriv: false, blockbogons: false, typev4: 'none', typev6: 'none' },
    });
    expect(rows().find((r) => r.descr === 'GUESTS')).toMatchObject({ id: 'opt3', if: 'em4' });
    await screen.findByText('left the form', {}, LOAD);
  }, SLOW);

  it('sends nothing without a port', async () => {
    show();
    await portSelect();
    await waitFor(() => expect(assign()).toHaveProperty('disabled', false), LOAD);
    describeAs('GUESTS');
    fireEvent.click(assign());
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(http.writes).toEqual([]);
  }, SLOW);

  it('on a WAN-only firewall warns, and creates only after the answer', async () => {
    rest.seed('/interfaces', SEED_INTERFACES.slice(0, 1));
    show();
    await choosePort(/^em4/);
    expect(screen.getByText(/WAN is the only interface/)).toBeTruthy();
    describeAs('LOCAL');
    fireEvent.click(assign());
    const confirm = await screen.findByRole('button', { name: 'Assign anyway' }, LOAD);
    expect(http.writes).toEqual([]);
    fireEvent.click(confirm);
    await waitFor(() => expect(rows().find((r) => r.descr === 'LOCAL')).toMatchObject({ id: 'lan' }), LOAD);
  }, SLOW);

  it('deletes through the singular endpoint', async () => {
    await deleteInterface('opt2');
    expect(http.writes).toEqual([{ method: 'DELETE', path: '/interface', body: { id: 'opt2' } }]);
    expect(rows().some((r) => r.id === 'opt2')).toBe(false);
  });
});
