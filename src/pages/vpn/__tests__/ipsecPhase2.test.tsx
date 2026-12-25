import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn() }));
vi.mock('@/api/client', () => ({ get: api.get, post: api.post, patch: api.patch, put: vi.fn(), del: vi.fn() }));

import { IpsecTab } from '../IpsecTab';

const phase1s = [
  { id: 0, ikeid: 3, descr: 'branch', iketype: 'ikev2', remote_gateway: '203.0.113.9', authentication_method: 'pre_shared_key' },
  { id: 1, ikeid: 5, descr: 'office', iketype: 'ikev2', remote_gateway: '203.0.113.10', authentication_method: 'pre_shared_key' },
];
const phase2 = {
  id: 0, ikeid: 3, uniqid: 'abc', descr: 'servers', disabled: false, mode: 'tunnel', protocol: 'esp',
  encryption_algorithm_option: [{ id: 0, parent_id: 0, name: 'aes', keylen: 128 }], hash_algorithm_option: ['hmac_sha256'],
  localid_type: 'lan', localid_address: null, localid_netbits: null, remoteid_type: 'network', remoteid_address: '198.51.100.0', remoteid_netbits: 24,
  pfsgroup: 14, lifetime: 3600, rekey_time: 3240,
};
let lists: Record<string, unknown[]>;

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <IpsecTab />
    </QueryClientProvider>,
  );
const dialog = () => within(screen.getByRole('dialog'));
const type = (label: string, value: string) => fireEvent.change(dialog().getByLabelText(label), { target: { value } });
const choose = (label: string, option: string) => {
  fireEvent.mouseDown(dialog().getByRole('combobox', { name: new RegExp(`^${label}`) }));
  fireEvent.click(screen.getByRole('option', { name: option }));
};
const save = () => fireEvent.click(dialog().getByRole('button', { name: 'Save Phase 2' }));
const openNew = async () => {
  const add = await screen.findByRole('button', { name: 'Add Phase 2' });
  await waitFor(() => expect((add as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(add);
};
const openEdit = async () => {
  const row = (await screen.findByText('servers')).closest('tr')!;
  fireEvent.click(within(row).getByRole('button', { name: 'Edit' }));
};

beforeEach(() => {
  vi.clearAllMocks();
  lists = {
    '/vpn/ipsec/phase1s': phase1s, '/vpn/ipsec/phase2s': [phase2], '/interfaces': [{ id: 'lan', if: 'em1', descr: 'LAN', enable: true }],
  };
  api.get.mockImplementation(async (path: string) => ({ data: lists[path] ?? [] }));
  api.post.mockResolvedValue({ data: {} });
  api.patch.mockResolvedValue({ data: {} });
});

describe('IPsec phase 2 dialog', { timeout: 30000 }, () => {
  it('creates an entry under the chosen phase 1, then applies it', async () => {
    show();
    await openNew();
    type('Description', 'uplink');
    choose('Phase 1', 'office');
    type('Local Network', '192.0.2.0/25');
    type('Remote Network', '198.51.100.0/24');
    save();
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith('/vpn/ipsec/phase2', {
      ikeid: 5, descr: 'uplink', disabled: false, mode: 'tunnel', protocol: 'esp', lifetime: 3600, pfsgroup: 14,
      encryption_algorithm_option: [{ name: 'aes', keylen: 256 }], hash_algorithm_option: ['hmac_sha256'],
      localid_type: 'network', localid_address: '192.0.2.0', localid_netbits: 25,
      remoteid_type: 'network', remoteid_address: '198.51.100.0', remoteid_netbits: 24,
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(await screen.findByRole('button', { name: /apply changes/i }));
    await waitFor(() => expect(api.post).toHaveBeenLastCalledWith('/vpn/ipsec/apply'));
  });

  it('needs a phase 1', async () => {
    lists = {};
    show();
    await screen.findByText('No IPsec Phase 1 entries configured.');
    expect((screen.getByRole('button', { name: 'Add Phase 2' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('asks for addresses of the right kind before anything is sent', async () => {
    show();
    await openNew();
    type('Local Network', '192.0.2.1');
    type('Remote Network', '2001:db8::/64');
    save();
    expect(await dialog().findAllByText('Enter an IPv4 network with its prefix length')).toHaveLength(2);
    choose('Mode', 'Tunnel IPv6');
    choose('Remote Type', 'Address');
    save();
    expect(await dialog().findByText('Enter an IPv6 network with its prefix length')).toBeTruthy();
    expect(await dialog().findByText('Enter an IPv6 address')).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('hides what transport mode and AH do not have', async () => {
    show();
    await openNew();
    choose('Mode', 'Transport');
    choose('Protocol', 'AH');
    expect(dialog().queryByLabelText('Local Network')).toBeNull();
    expect(dialog().queryByLabelText('Encryption Algorithm')).toBeNull();
    save();
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const sent = api.post.mock.calls[0][1];
    expect(sent).toMatchObject({ mode: 'transport', protocol: 'ah' });
    expect(Object.keys(sent).filter((key) => /localid|remoteid|encryption/.test(key))).toEqual([]);
  });

  it('refuses an interface as local side of a routed tunnel', async () => {
    show();
    await openEdit();
    expect(dialog().queryByLabelText('Local Network')).toBeNull();
    choose('Mode', 'Routed (VTI)');
    save();
    expect(await dialog().findByText('Routed mode needs a network or an address')).toBeTruthy();
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('sends only what was edited, with a rekey time that fits the new lifetime', async () => {
    show();
    await openEdit();
    type('Lifetime (seconds)', '1800');
    save();
    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(1));
    expect(api.patch).toHaveBeenCalledWith('/vpn/ipsec/phase2', { id: 0, lifetime: 1800, rekey_time: 1620, rand_time: 180 });
  });

  it('saves a transport entry whose hidden network types the API stored as blanks', async () => {
    lists['/vpn/ipsec/phase2s'] = [{
      ...phase2, mode: 'transport', localid_type: '', natlocalid_type: '', remoteid_type: '', remoteid_address: null, remoteid_netbits: null,
    }];
    show();
    await openEdit();
    type('Description', 'renamed');
    save();
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/vpn/ipsec/phase2', { id: 0, descr: 'renamed' }));
  });

  it("stays open with the API's reason when a save is refused, and starts clean the next time", async () => {
    const message = 'Field `natlocalid_type` value must match the `localid_type` value if either value is not an interface.';
    api.patch.mockRejectedValue(Object.assign(new Error('Request failed with status code 400'), { response: { status: 400, data: { message } } }));
    show();
    await openEdit();
    type('Description', 'renamed');
    save();
    expect((await dialog().findByRole('alert')).textContent).toContain(message);
    fireEvent.click(dialog().getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await openEdit();
    await waitFor(() => expect(dialog().queryByRole('alert')).toBeNull());
  });
});
