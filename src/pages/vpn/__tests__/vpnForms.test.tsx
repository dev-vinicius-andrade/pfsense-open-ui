import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const api = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn() }));
vi.mock('@/api/client', () => ({ get: api.get, patch: api.patch, post: vi.fn(), put: vi.fn(), del: vi.fn() }));

import { normalizeIpsecPhase1, normalizeOpenVpnClient, normalizeOpenVpnServer, updateIpsecPhase1, updateOpenVpnClient, type WireGuardTunnel } from '@/api/modules/vpn';
import { IpsecPhase1Form } from '../IpsecPhase1Form';
import { OpenVpnClientForm } from '../OpenVpnClientForm';
import { OpenVpnServerForm } from '../OpenVpnServerForm';
import { WireGuardTunnelForm } from '../WireGuardTunnelForm';

const phase1 = normalizeIpsecPhase1({
  id: 0, ikeid: 1, disabled: false, iketype: 'ikev2', mode: null, protocol: 'inet', interface: 'wan', remote_gateway: '203.0.113.9',
  authentication_method: 'pre_shared_key', lifetime: 28800, nat_traversal: 'on', descr: 'site', certref: null, caref: null,
  encryption: [{ encryption_algorithm_name: 'aes', encryption_algorithm_keylen: 256, hash_algorithm: 'sha256', dhgroup: 14 }],
});
const server = normalizeOpenVpnServer({
  id: 0, vpnid: 1, disable: false, mode: 'server_tls', protocol: 'UDP4', dev_mode: 'tun', interface: 'wan', local_port: '1194',
  description: 'ra', caref: 'ca1', certref: 'crt1', data_ciphers: ['AES-256-GCM'], data_ciphers_fallback: 'AES-256-CBC', digest: 'SHA256',
  tunnel_network: '10.8.0.0/24', maxclients: 10, topology: 'subnet', use_tls: false,
});
const staticKey = '-----BEGIN OpenVPN Static key V1-----\n0123456789abcdef0123456789abcdef\n-----END OpenVPN Static key V1-----';
const client = normalizeOpenVpnClient({
  id: 0, vpnid: 1, disable: true, mode: 'p2p_tls', protocol: 'UDP4', dev_mode: 'tun', interface: 'wan', server_addr: '192.0.2.10', server_port: '1194',
  description: 'site', caref: 'ca1', certref: null, data_ciphers: ['AES-256-GCM'], data_ciphers_fallback: 'AES-256-CBC', digest: 'SHA256',
  tunnel_network: '', auth_user: 'me', tls: staticKey, tls_type: 'crypt',
});
const tunnel = {
  id: 0, name: 'tun_wg0', enabled: true, listen_port: 51820, private_key: '', public_key: '', addresses: ['10.0.0.1/24'], mtu: 1420, description: '',
} as unknown as WireGuardTunnel;

const show = (form: ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{form}</QueryClientProvider>,
  );
const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const save = () => fireEvent.click(screen.getByRole('button', { name: /^Save/ }));

beforeEach(() => {
  api.patch.mockReset().mockResolvedValue({ data: {} });
  api.get.mockImplementation(async (path: string) => ({
    data: path.includes('certificate_authorities')
      ? [{ id: 0, refid: 'ca1', descr: 'CA' }]
      : path.includes('certificates')
        ? [{ id: 0, refid: 'crt1', descr: 'Cert' }]
        : [],
  }));
});

describe('typed numbers', () => {
  it.each([
    ['IPsec lifetime', IpsecPhase1Form, phase1, 'Lifetime (seconds)', '3600', { lifetime: 3600 }],
    ['OpenVPN port', OpenVpnServerForm, server, 'Local Port', '1195', { local_port: 1195 }],
    ['OpenVPN client server port', OpenVpnClientForm, client, 'Server Port', '1196', { remote_port: 1196 }],
    ['OpenVPN max clients', OpenVpnServerForm, server, 'Max Clients', '25', { maxclients: 25 }],
    ['WireGuard port', WireGuardTunnelForm, tunnel, 'Listen Port', '51999', { listen_port: 51999 }],
    ['WireGuard MTU', WireGuardTunnelForm, tunnel, 'MTU', '1400', { mtu: 1400 }],
    ['WireGuard MTU left blank', WireGuardTunnelForm, tunnel, 'MTU', '', { mtu: 1420 }],
  ])('%s is saved as a number', async (_name, Form, initialData, label, value, expected) => {
    const onSubmit = vi.fn();
    const AnyForm = Form as unknown as React.ComponentType<Record<string, unknown>>;
    show(<AnyForm initialData={initialData} onSubmit={onSubmit} onCancel={vi.fn()} isSubmitting={false} />);
    type(label, value);
    save();
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toMatchObject(expected);
  });

  it('an empty required number is an error, not 0', async () => {
    const onSubmit = vi.fn();
    show(<WireGuardTunnelForm initialData={tunnel} onSubmit={onSubmit} onCancel={vi.fn()} isSubmitting={false} />);
    type('Listen Port', '');
    save();
    expect(await screen.findByText('Enter a number')).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe('OpenVPN client', () => {
  it('does not show stored secrets and sends them only when typed', async () => {
    show(<OpenVpnClientForm initialData={client} onSubmit={(data) => void updateOpenVpnClient(client, data)} onCancel={vi.fn()} isSubmitting={false} />);
    expect((screen.getByLabelText('TLS Key') as HTMLTextAreaElement).value).toBe('');
    expect((screen.getByLabelText('Password') as HTMLInputElement).value).toBe('');
    expect(document.body.innerHTML).not.toContain('0123456789abcdef');
    type('Description', 'renamed');
    save();
    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(1));
    expect(api.patch).toHaveBeenLastCalledWith('/vpn/openvpn/client', { id: 0, description: 'renamed' });
    type('Password', 'new-one');
    fireEvent.click(screen.getByLabelText('TLS Authentication'));
    save();
    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(2));
    expect(api.patch).toHaveBeenLastCalledWith('/vpn/openvpn/client', { id: 0, description: 'renamed', auth_pass: 'new-one', tls: null });
  });

  it('asks for what the API requires', async () => {
    const onSubmit = vi.fn();
    show(<OpenVpnClientForm onSubmit={onSubmit} onCancel={vi.fn()} isSubmitting={false} />);
    type('Server Port', '');
    save();
    for (const message of ['Server host or address is required', 'Enter a number', 'Certificate authority is required']) {
      expect(await screen.findByText(message)).toBeTruthy();
    }
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('needs an interface unless it uses all of them', async () => {
    const onSubmit = vi.fn();
    show(<OpenVpnClientForm initialData={{ ...client, interface: '' }} onSubmit={onSubmit} onCancel={vi.fn()} isSubmitting={false} />);
    save();
    expect(await screen.findByText('Interface is required')).toBeTruthy();
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Protocol' }));
    fireEvent.click(await screen.findByRole('option', { name: 'UDP on IPv4 and IPv6, all interfaces' }));
    save();
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ protocol: 'udp', interface: '' });
  });

  it('needs the key of the server for TLS, and a username for a password', async () => {
    const onSubmit = vi.fn();
    const plain = { ...client, tlsauth_enable: false, tls_type: undefined, auth_user: undefined };
    show(<OpenVpnClientForm initialData={plain} onSubmit={onSubmit} onCancel={vi.fn()} isSubmitting={false} />);
    fireEvent.click(screen.getByLabelText('TLS Authentication'));
    save();
    expect(await screen.findByText('TLS key is required; copy it from the server')).toBeTruthy();
    type('TLS Key', 'nonsense');
    type('Password', 'x');
    save();
    expect(await screen.findByText('Paste the whole OpenVPN static key, with its BEGIN and END lines')).toBeTruthy();
    expect(await screen.findByText('A password needs a username')).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
    type('TLS Key', `${staticKey}\n`);
    type('Username', 'me');
    save();
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ tls_key: staticKey, tls_type: 'auth', auth_user: 'me', auth_pass: 'x', certref: '' });
  });
});

describe('IPsec pre-shared key', () => {
  it('is not part of an edit that leaves it blank, and is sent when typed', async () => {
    show(<IpsecPhase1Form initialData={phase1} onSubmit={(data) => void updateIpsecPhase1(phase1, data)} onCancel={vi.fn()} isSubmitting={false} />);
    type('Description', 'renamed');
    save();
    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(1));
    expect(api.patch).toHaveBeenLastCalledWith('/vpn/ipsec/phase1', { id: 0, descr: 'renamed' });
    type('Pre-Shared Key', 'new-key');
    save();
    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(2));
    expect(api.patch).toHaveBeenLastCalledWith('/vpn/ipsec/phase1', { id: 0, descr: 'renamed', pre_shared_key: 'new-key' });
  });

  it('is required for a new tunnel', async () => {
    const onSubmit = vi.fn();
    show(<IpsecPhase1Form onSubmit={onSubmit} onCancel={vi.fn()} isSubmitting={false} />);
    save();
    expect(await screen.findByText('Pre-shared key is required')).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
