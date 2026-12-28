import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as api from '@/api/modules/bindRadius';
import * as client from '@/api/client';
import { createRestStore } from '@/mocks/restStore';
import { incomplete, toBody, toFormValues } from '../packages/fields';
import { clientGroups, userGroups } from '../freeradius/fields';
import { aclGroups, zoneGroups } from '../bind/fields';
import { FreeRadiusTab } from '../freeradius/FreeRadiusTab';
import { BindTab } from '../bind/BindTab';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

/** Serves the pages from the demo store. */
function serve() {
  const store = createRestStore();
  const call = (method: string) => async (url: string, input?: unknown) => {
    const result = store.handle(method, url, input);
    if (!result) return { status: 'ok', data: [] } as never;
    if (result.status >= 400) throw Object.assign(new Error(result.body.message), { response: { status: result.status, data: result.body } });
    return result.body as never;
  };
  vi.spyOn(client, 'get').mockImplementation(call('GET'));
  vi.spyOn(client, 'post').mockImplementation(call('POST'));
  vi.spyOn(client, 'patch').mockImplementation(call('PATCH'));
  vi.spyOn(client, 'del').mockImplementation((url, config) => call('DELETE')(url, config?.params));
  return store;
}

function show(node: React.ReactNode) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<MemoryRouter><QueryClientProvider client={queryClient}>{node}</QueryClientProvider></MemoryRouter>);
}

describe('package forms', () => {
  it('keeps a stored secret when the field is left empty', () => {
    const values = toFormValues(clientGroups, { addr: '192.0.2.1', ip_version: 'ipaddr', shortname: 'ap', secret: 'leaked', maxconn: 16 });
    expect(values.secret).toBe('');
    expect(toBody(clientGroups, values)).not.toHaveProperty('secret');
    expect(incomplete(clientGroups, values, true)).toBe(false);
    expect(incomplete(clientGroups, values, false)).toBe(true);
  });

  it('sends only the fields that apply', () => {
    const user = { ...toFormValues(userGroups), username: 'bob', password: 'x', reply_items_additional_options: 'A := 1\n\nB := 2', session_timeout: '' };
    const body = toBody(userGroups, user);
    expect(body).not.toHaveProperty('motp_secret');
    expect(body).toMatchObject({ password: 'x', session_timeout: null, reply_items_additional_options: ['A := 1', 'B := 2'] });

    const forward = { ...toFormValues(zoneGroups([], [])), name: 'corp.example', type: 'forward', forwarders: '192.0.2.53' };
    const zone = toBody(zoneGroups([], []), forward);
    expect(zone).not.toHaveProperty('serial');
    expect(zone.forwarders).toEqual(['192.0.2.53']);
  });

  it('writes access list entries one per line', () => {
    const values = toFormValues(aclGroups, { name: 'a', entries: [{ id: 0, value: '192.0.2.0/24', description: 'Office LAN' }] });
    expect(values.entries).toBe('192.0.2.0/24 Office LAN');
    expect(toBody(aclGroups, values).entries).toEqual([{ value: '192.0.2.0/24', description: 'Office LAN' }]);
  });
});

describe('package API', () => {
  it('drops secrets even when the firewall sends them', async () => {
    vi.spyOn(client, 'get').mockResolvedValue({ data: [{ username: 'a', password: 'p', motp_secret: 's', motp_pin: '1234' }] });
    expect(await api.fetchRows('/services/freeradius/users')).toEqual([{ username: 'a' }]);
  });

  it('demo store never returns secrets and keeps them on an edit', () => {
    const store = createRestStore();
    const [user] = store.handle('GET', '/services/freeradius/users')!.body.data as Record<string, unknown>[];
    expect(user).not.toHaveProperty('password');
    expect(store.handle('PATCH', '/services/freeradius/user', { id: 0, description: 'new' })!.body.data).not.toHaveProperty('password');
    expect(store.handle('POST', '/services/freeradius/client', { addr: '192.0.2.9', shortname: 'x' })!.status).toBe(400);
  });
});

describe('FreeRADIUS tab', () => {
  it('edits a user without sending a password, and deletes one', async () => {
    const store = serve();
    const patch = vi.mocked(client.patch);
    show(<FreeRadiusTab />);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit alice' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'VLAN ID' }), { target: { value: '40' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await screen.findByText('40');
    expect(patch.mock.calls[0][1]).not.toHaveProperty('password');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    fireEvent.click(screen.getByRole('button', { name: 'Delete alice' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    await screen.findByText('No users yet.');
    expect(store.handle('GET', '/services/freeradius/users')!.body.data).toEqual([]);
  }, 20_000);

  it('says when the package is not installed', async () => {
    const message = "The requested action requires the 'pfSense-pkg-freeradius3' package but it is not installed.";
    vi.spyOn(client, 'get').mockRejectedValue(Object.assign(new Error(message), { response: { status: 404, data: { message } } }));
    show(<FreeRadiusTab />);
    expect(await screen.findByText('Package not installed')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add User' })).toBeNull();
  });
});

describe('BIND tab', () => {
  it('lists zones and adds a record', async () => {
    const store = serve();
    show(<BindTab />);
    fireEvent.click(await screen.findByRole('button', { name: 'Records of home.arpa' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Add Record' }));
    const dialog = screen.getByRole('dialog', { name: 'Add Record' });
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Name' }), { target: { value: 'printer' } });
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Data' }), { target: { value: '192.168.1.20' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await screen.findByText('192.168.1.20');
    const [zone] = store.handle('GET', '/services/bind/zones')!.body.data as { records: unknown[] }[];
    expect(zone.records).toHaveLength(2);
  }, 20_000);
});
