import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { handleInterfaceTypesMock, resetInterfaceTypesMock } from '@/mocks/interfaceTypesMock';

const http = vi.hoisted(() => ({
  writes: [] as { path: string; input: Record<string, unknown> }[],
  missing: false,
  call: (_method: string, _path: string, _body?: unknown): unknown => null,
}));
vi.mock('@/api/client', () => {
  const send = (method: string) => async (path: string, body?: unknown) => http.call(method, path, body);
  return { get: send('GET'), post: send('POST'), patch: send('PATCH'), del: send('DELETE'), put: send('PUT') };
});

import { GifsPanel } from '../panels/GifsPanel';
import { PppsPanel } from '../panels/PppsPanel';
import { linkKey, PPP_DEF, QINQ_DEF, WIRELESS_DEF } from '../types/typeDefs';

// MUI dialogs render slowly under a loaded full run.
const LOAD = { timeout: 10_000 };
const SLOW = 30_000;

beforeEach(() => {
  resetInterfaceTypesMock();
  http.writes = [];
  http.missing = false;
  http.call = (method, path, body) => {
    if (http.missing) throw Object.assign(new Error('Not found'), { response: { status: 404 } });
    if (method === 'PATCH') http.writes.push({ path, input: JSON.parse((body as { input: string }).input) });
    const state = handleInterfaceTypesMock(method, path.replace('/openui/', ''), body);
    return { data: { data: JSON.stringify(state) } };
  };
});

const show = (panel: React.ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {panel}
    </QueryClientProvider>,
  );

const dialog = () => within(screen.getByRole('dialog'));
const type = (label: string | RegExp, value: string) =>
  fireEvent.change(dialog().getByLabelText(label), { target: { value } });

describe('interface type panels', () => {
  it('says when the endpoints are not installed', async () => {
    http.missing = true;
    show(<GifsPanel panelId="gifs-list" />);
    expect(await screen.findByText(/Run install\.sh again/, {}, LOAD)).toBeTruthy();
  });

  it('warns, edits a GIF tunnel and sends it under its own key', async () => {
    show(<GifsPanel panelId="gifs-list" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit gif0' }, LOAD));
    expect(dialog().getByText(/cuts you off/)).toBeTruthy();
    type('GIF Remote Address', 'not-an-address');
    fireEvent.click(dialog().getByRole('button', { name: 'Save' }));
    expect(dialog().getByText('An IP address without a prefix')).toBeTruthy();
    expect(http.writes).toHaveLength(0);

    type('GIF Remote Address', '203.0.113.50');
    fireEvent.click(dialog().getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), LOAD);
    expect(http.writes[0]).toMatchObject({
      path: '/openui/interfaces/gifs',
      input: { action: 'save', key: 'gif0', item: { remote_addr: '203.0.113.50' } },
    });
  }, SLOW);

  it('deletes a PPP link after confirming', async () => {
    show(<PppsPanel panelId="ppps-list" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Delete pppoe0' }, LOAD));
    fireEvent.click(dialog().getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('No PPP links configured.', {}, LOAD)).toBeTruthy();
    expect(http.writes[0].input).toEqual({ action: 'delete', key: '0' });
  }, SLOW);
});

describe('interface type forms', () => {
  const state = { items: [] };
  const row = {
    key: '0', type: 'pptp', ports: ['wan'], username: 'u', has_password: true,
    links: [{ port: 'wan', localip: '10.0.0.2', subnet: '24', gateway: 'vpn.example.net', bandwidth: '', mtu: '1400', mru: '', mrru: '' }],
  };

  it('keeps the stored password and rebuilds the links of a PPP', () => {
    const values = PPP_DEF.values(row, state);
    expect(values.password).toBe('');
    expect(PPP_DEF.problems(values, row)).toEqual({});
    expect(PPP_DEF.item(values).links).toEqual(row.links);
    expect(PPP_DEF.problems({ ...values, [linkKey('wan', 'gateway')]: '' }, row)).toHaveProperty([linkKey('wan', 'gateway')]);
    expect(PPP_DEF.problems(PPP_DEF.values(null, state), null)).toHaveProperty('password');
  });

  it('checks QinQ tags', () => {
    const values = { ...QINQ_DEF.values(null, state), if: 'igb1', tag: '100', members: '10 20-30' };
    expect(QINQ_DEF.problems(values, null)).toEqual({});
    expect(QINQ_DEF.problems({ ...values, members: '30-20' }, null)).toHaveProperty('members');
  });

  it('refuses an open-ended access point and a short key', () => {
    const values = { ...WIRELESS_DEF.values(null, state), mode: 'hostap', wpa_enable: true, passphrase: 'short' };
    expect(Object.keys(WIRELESS_DEF.problems(values, null)).sort()).toEqual(['channel', 'passphrase', 'ssid']);
  });
});
