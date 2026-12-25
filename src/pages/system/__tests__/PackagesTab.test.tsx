import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createRestStore } from '@/mocks/restStore';
import { REST_SEED } from '@/mocks/restSeed';

type Handler = (method: string, path: string, body?: unknown) => unknown;
const http = vi.hoisted(() => ({
  writes: [] as { method: string; path: string; body?: unknown }[],
  call: ((): unknown => null) as (method: string, path: string, body?: unknown) => unknown,
}));
vi.mock('@/api/client', () => {
  const send = (method: string) => async (path: string, arg?: { params?: unknown }) => {
    const body = arg?.params ?? arg;
    if (method !== 'GET') http.writes.push({ method, path, body });
    return http.call(method, path, body);
  };
  return { get: send('GET'), post: send('POST'), patch: send('PATCH'), del: send('DELETE') };
});

import { isRestApiPackage, removePackage } from '@/api/modules/system';
import { PackagesTab } from '../PackagesTab';

const LOAD = { timeout: 10_000 };
const SLOW = 30_000;
let answer: Handler;

beforeEach(() => {
  const rest = createRestStore();
  for (const [path, seed] of Object.entries(REST_SEED)) rest.seed(path, seed);
  http.writes = [];
  answer = (method, path, body) => {
    const result = rest.handle(method, path, body)!;
    if (result.status >= 400) throw Object.assign(new Error('Request failed'), { response: { status: result.status, data: result.body } });
    return result.body;
  };
  http.call = answer;
});

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PackagesTab />
    </QueryClientProvider>,
  );
const rowOf = async (name: string) => within((await screen.findByText(name, {}, LOAD)).closest('tr')!);
const dialog = () => within(screen.getByRole('dialog'));
const press = (name: string) => fireEvent.click(dialog().getByRole('button', { name }));
const closed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), LOAD);
const askToInstall = async (name: string) => {
  fireEvent.click(await screen.findByRole('tab', { name: 'Available' }, LOAD));
  fireEvent.click((await rowOf(name)).getByRole('button', { name: 'Install' }));
};

describe('packages', () => {
  it('lists what is installed with the version the API gives, and loads the available ones on demand', async () => {
    const paths: string[] = [];
    http.call = (method, path, body) => { paths.push(path); return answer(method, path, body); };
    show();
    expect((await rowOf('pfSense-pkg-Cron')).getByText('0.3.8_6')).toBeTruthy();
    expect(paths).toEqual(['/system/packages']);
    fireEvent.click(screen.getByRole('tab', { name: 'Available' }));
    expect((await rowOf('pfSense-pkg-sudo')).getByText('0.3_8')).toBeTruthy();
    expect(screen.queryByText('pfSense-pkg-Cron')).toBeNull();
  }, SLOW);

  it('installs only after the question, which names the package and what comes with it', async () => {
    show();
    await askToInstall('pfSense-pkg-sudo');
    expect(dialog().getByText(/Install "pfSense-pkg-sudo" 0\.3_8/)).toBeTruthy();
    expect(dialog().getByText(/Also installs: sudo-1/)).toBeTruthy();
    press('Cancel');
    await closed();
    expect(http.writes).toEqual([]);

    await askToInstall('pfSense-pkg-sudo');
    press('Install');
    await closed();
    expect(http.writes).toEqual([{ method: 'POST', path: '/system/package', body: { name: 'pfSense-pkg-sudo' } }]);
    expect(screen.getByText('pfSense-pkg-sudo was installed.')).toBeTruthy();
    await waitFor(() => expect(screen.queryByText('pfSense-pkg-sudo')).toBeNull(), LOAD);
    fireEvent.click(screen.getByRole('tab', { name: 'Installed' }));
    expect(await rowOf('pfSense-pkg-sudo')).toBeTruthy();
  }, SLOW);

  it('shows that it is working, and cannot be closed or sent twice meanwhile', async () => {
    let finish = () => {};
    http.call = (method, path, body) =>
      method === 'POST' ? new Promise((resolve) => { finish = () => resolve(answer(method, path, body)); }) : answer(method, path, body);
    show();
    await askToInstall('pfSense-pkg-sudo');
    press('Install');
    expect(await dialog().findByRole('progressbar', {}, LOAD)).toBeTruthy();
    expect(dialog().getByText(/can take several minutes/)).toBeTruthy();
    for (const name of ['Cancel', 'Installing...']) expect(dialog().getByRole<HTMLButtonElement>('button', { name }).disabled).toBe(true);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.getByRole('dialog')).toBeTruthy();
    finish();
    await closed();
    expect(http.writes).toHaveLength(1);
  }, SLOW);

  it('removes by name', async () => {
    show();
    fireEvent.click((await rowOf('pfSense-pkg-Cron')).getByRole('button', { name: 'Remove' }));
    expect(dialog().getByText(/Remove "pfSense-pkg-Cron"/)).toBeTruthy();
    press('Remove');
    await closed();
    expect(http.writes).toEqual([{ method: 'DELETE', path: '/system/packages', body: { name: 'pfSense-pkg-Cron' } }]);
    await waitFor(() => expect(screen.queryByText('pfSense-pkg-Cron')).toBeNull(), LOAD);
  }, SLOW);

  it.each([
    ['the API refuses', { response: { status: 404, data: { message: 'could not locate it' } } }, /could not locate it/],
    ['a proxy gives up', { response: { status: 504, data: '<html>' } }, /It may still be running/],
    ['the connection breaks', { isAxiosError: true }, /It may still be running/],
  ])('says so when %s', async (_name, failure, message) => {
    http.call = (method, path, body) => {
      if (method === 'POST') throw Object.assign(new Error('Request failed'), failure);
      return answer(method, path, body);
    };
    show();
    await askToInstall('pfSense-pkg-sudo');
    press('Install');
    expect(await dialog().findByText(message, {}, LOAD)).toBeTruthy();
  }, SLOW);

  it.each(['Install', 'Remove'])('does not believe an answer that changed nothing (%s)', async (kind) => {
    http.call = (method, path, body) => (method === 'GET' ? answer(method, path, body) : { status: 'ok', data: {} });
    show();
    if (kind === 'Install') await askToInstall('pfSense-pkg-sudo');
    else fireEvent.click((await rowOf('pfSense-pkg-Cron')).getByRole('button', { name: 'Remove' }));
    press(kind);
    expect(await dialog().findByText(kind === 'Install' ? /does not list it as installed/ : /still lists it as installed/, {}, LOAD)).toBeTruthy();
  }, SLOW);

  it('does not remove the REST API package', async () => {
    show();
    const row = await rowOf('pfSense-pkg-RESTAPI');
    expect(row.getByRole<HTMLButtonElement>('button', { name: 'Remove' }).disabled).toBe(true);
    await expect(removePackage('pfSense-pkg-RESTAPI')).rejects.toThrow(/cannot remove it/);
    await expect(removePackage('')).rejects.toThrow();
    expect(http.writes).toEqual([]);
    expect(['RESTAPI', 'pfsense-pkg-restapi', 'pfSense-pkg-RESTAPI'].every(isRestApiPackage)).toBe(true);
    expect(['pfSense-pkg-Cron', 'pfSense-pkg-restapiary'].some(isRestApiPackage)).toBe(false);
  }, SLOW);
});
