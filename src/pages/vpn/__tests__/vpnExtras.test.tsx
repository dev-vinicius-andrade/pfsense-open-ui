import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as client from '@/api/client';
import { normalizeIpsecSas } from '@/api/modules/vpn';
import { exportFilename, exportRequest, fetchWireGuardPeerStatus } from '@/api/modules/vpnStatus';
import { handleOpenUiMock } from '@/mocks/openuiMock';
import { IpsecKeysSection } from '../extras/IpsecKeysSection';

vi.mock('@/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof client>()),
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
}));

const get = vi.mocked(client.get);
const patch = vi.mocked(client.patch);
const wrap = (value: unknown) => ({ status: 'ok', data: { data: JSON.stringify(value) } });

function renderKeys() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={queryClient}><IpsecKeysSection /></QueryClientProvider>);
}

beforeEach(() => vi.resetAllMocks());

describe('IPsec status from the real API shape', () => {
  it('maps con<ikeid> and installed child SAs to phase rows', () => {
    expect(normalizeIpsecSas([
      { con_id: 'con2', state: 'ESTABLISHED', child_sas: [{ state: 'INSTALLED' }, { state: 'REKEYED' }] },
      { con_id: 'con3', state: 'CONNECTING', child_sas: null },
      { con_id: 'bypass', state: 'ESTABLISHED' },
    ])).toEqual([
      { ikeid: 2, phase: 1, status: 'established' },
      { ikeid: 2, phase: 2, status: 'established' },
      { ikeid: 3, phase: 1, status: 'connecting' },
    ]);
  });
});

describe('WireGuard peer status', () => {
  it('drops the pre-shared key the API answers', async () => {
    get.mockResolvedValue({ status: 'ok', data: [{ public_key: 'pub', preshared_key: 'secret' }] });
    expect(await fetchWireGuardPeerStatus()).toEqual([{ public_key: 'pub' }]);
  });
});

describe('client export request', () => {
  const base = {
    server: '1', type: 'confinline', username: '', certref: 'abc', useaddr: 'serveraddr', useaddr_hostname: 'x',
    usepass: false, pass: 'p', useproxy: false, useproxytype: 'http', proxyaddr: '', proxyport: '', useproxypass: 'none',
    proxyuser: '', proxypass: '', advancedoptions: 'mute 10',
  };

  it('leaves out what does not apply and encodes the options', () => {
    expect(exportRequest(base)).toEqual({
      server: 1, type: 'confinline', certref: 'abc', useaddr: 'serveraddr', usepass: false, useproxy: false,
      advancedoptions: btoa('mute 10'),
    });
  });

  it('names the file by its type', () => {
    expect(exportFilename('confinline', 1)).toBe('openvpn-server1-confinline.ovpn');
    expect(exportFilename('inst-x64-current', 2)).toBe('openvpn-server2-inst-x64-current.exe');
  });
});

describe('IPsec pre-shared keys', () => {
  const key = { id: 0, ident: 'road', type: 'PSK', ident_type: 'none', pool_address: '', pool_netbits: '', dns_address: '' };

  it('says the endpoint is not installed on a 404', async () => {
    get.mockRejectedValue({ response: { status: 404 } });
    renderKeys();
    expect(await screen.findByText(/does not have this part installed/)).toBeTruthy();
  });

  it('adds a key and offers to apply', async () => {
    get.mockResolvedValue(wrap({ keys: [key] }));
    patch.mockResolvedValue(wrap({ keys: [key] }));
    renderKeys();
    await screen.findByText('road');
    fireEvent.click(screen.getByRole('button', { name: 'Add key' }));
    fireEvent.change(screen.getByLabelText(/^Identifier\s*\*?$/), { target: { value: 'site' } });
    fireEvent.change(screen.getByLabelText(/^Pre-shared key/), { target: { value: 's3cret' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(patch).toHaveBeenCalled());
    const [url, body] = patch.mock.calls[0];
    expect(url).toBe('/openui/ipsec/keys');
    expect(JSON.parse((body as { input: string }).input)).toMatchObject({ action: 'save', ident: 'site', psk: 's3cret', type: 'PSK' });
    expect(await screen.findByText('Pending Changes')).toBeTruthy();
  });
});

describe('demo mock of our endpoints', () => {
  const read = (path: string) => JSON.parse((handleOpenUiMock('GET', `/openui/${path}`, undefined)!.data as { data: string }).data);

  it('saves and deletes L2TP users without keeping the password', () => {
    const write = (input: object) => handleOpenUiMock('PATCH', '/openui/l2tp', { input: JSON.stringify(input) });
    write({ action: 'user_save', name: 'bob', password: 'pw', ip: '' });
    expect(read('l2tp').users).toEqual([{ id: 0, name: 'bob', ip: '' }]);
    write({ action: 'user_delete', id: 0, previous_name: 'bob' });
    expect(read('l2tp').users).toEqual([]);
  });

  it('leaves other paths to the rest of the mock', () => {
    expect(handleOpenUiMock('GET', '/openui/config/backup', undefined)).toBeNull();
    expect(handleOpenUiMock('GET', '/firewall/rules', undefined)).toBeNull();
  });
});
