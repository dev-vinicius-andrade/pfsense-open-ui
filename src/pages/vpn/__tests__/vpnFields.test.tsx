import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const api = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn() }));
vi.mock('@/api/client', () => ({ get: api.get, patch: api.patch, post: vi.fn(), put: vi.fn(), del: vi.fn() }));

import { normalizeIpsecPhase1, normalizeOpenVpnServer, updateIpsecPhase1, updateOpenVpnServer } from '@/api/modules/vpn';
import { OPENVPN_SERVER_SPECS, readSettings, settingsProblem, writeSettings } from '@/api/modules/vpnFields';
import { IpsecPhase1Form } from '../IpsecPhase1Form';
import { OpenVpnServerForm } from '../OpenVpnServerForm';
import { IpsecMobileTunnelSection } from '../extras/IpsecMobileTunnelSection';

const server = normalizeOpenVpnServer({
  id: 0, vpnid: 1, disable: false, mode: 'p2p_tls', protocol: 'UDP4', dev_mode: 'tun', interface: 'wan', local_port: '1194',
  description: 'site', caref: 'ca1', certref: 'crt1', data_ciphers: ['AES-256-GCM', 'AES-128-GCM'], data_ciphers_fallback: 'AES-256-CBC', digest: 'SHA256',
  tunnel_network: '10.8.0.0/24', use_tls: false, remote_network: ['10.1.0.0/24'], dh_length: '2048', ecdh_curve: 'prime256v1',
});
const phase1 = normalizeIpsecPhase1({
  id: 0, ikeid: 1, disabled: false, iketype: 'ikev2', protocol: 'inet', interface: 'wan', remote_gateway: '203.0.113.9',
  authentication_method: 'pre_shared_key', lifetime: 28800, nat_traversal: 'on', descr: 'site', myid_type: 'myaddress', peerid_type: 'peeraddress',
  dpd_delay: 10, dpd_maxfail: 5,
  encryption: [{ encryption_algorithm_name: 'aes', encryption_algorithm_keylen: 256, hash_algorithm: 'sha256', dhgroup: 14, prf_algorithm: 'sha256' }],
});

const show = (node: ReactNode) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{node}</QueryClientProvider>);
const open = (group: string) => fireEvent.click(screen.getByRole('button', { name: group }));
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  api.patch.mockReset().mockResolvedValue({ data: { data: '{}' } });
  api.get.mockReset().mockResolvedValue({ data: [] });
});

describe('VPN settings', () => {
  it('reads and writes lists, numbers and write-only values by their type', () => {
    const values = readSettings(OPENVPN_SERVER_SPECS, { local_network: ['a/24', 'b/24'], tls: 'secret', connlimit: null });
    expect(values).toMatchObject({ local_network: 'a/24\nb/24', tls: '' });
    const wire = writeSettings(OPENVPN_SERVER_SPECS, { ...values, duplicate_cn: true, inactive_seconds: '' }, { mode: 'server_tls' });
    expect(wire).toMatchObject({ local_network: ['a/24', 'b/24'], connlimit: null });
    expect(wire).not.toHaveProperty('tls');
    expect(wire).not.toHaveProperty('inactive_seconds');
    expect(wire).not.toHaveProperty('dns_server1');
    expect(settingsProblem(OPENVPN_SERVER_SPECS, { ...values, inactive_seconds: 'x' }, { mode: 'p2p_tls' })).toMatch(/whole number/);
  });

  it('saves only the changed site-to-site networks of an OpenVPN server', async () => {
    show(<OpenVpnServerForm initialData={server} onSubmit={(data) => void updateOpenVpnServer(server, data)} onCancel={vi.fn()} isSubmitting={false} />);
    open('Tunnel');
    type('IPv4 Remote Networks', '10.1.0.0/24\n10.2.0.0/24');
    fireEvent.click(screen.getByRole('button', { name: /^Save/ }));
    await waitFor(() => expect(api.patch).toHaveBeenCalled());
    expect(api.patch.mock.calls[0][1]).toEqual({ id: 0, remote_network: ['10.1.0.0/24', '10.2.0.0/24'] });
  });

  it('adds a second phase 1 proposal and identifiers', async () => {
    show(<IpsecPhase1Form initialData={phase1} onSubmit={(data) => void updateIpsecPhase1(phase1, data)} onCancel={vi.fn()} isSubmitting={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add proposal' }));
    open('Dead peer detection');
    type('DPD Delay (seconds)', '30');
    fireEvent.click(screen.getByRole('button', { name: /^Save/ }));
    await waitFor(() => expect(api.patch).toHaveBeenCalled());
    const proposal = { encryption_algorithm_name: 'aes', encryption_algorithm_keylen: 256, hash_algorithm: 'sha256', dhgroup: 14, prf_algorithm: 'sha256' };
    expect(api.patch.mock.calls[0][1]).toEqual({ id: 0, dpd_delay: 30, encryption: [proposal, proposal] });
  });

  it('creates the mobile phase 1 through the companion endpoint', async () => {
    const state = {
      phase1: null, has_psk: false, phase2s: [], interfaces: [{ value: 'wan', label: 'WAN' }],
      certificates: [{ value: 'crt1', label: 'Cert' }], authorities: [],
    };
    api.get.mockResolvedValue({ data: { data: JSON.stringify(state) } });
    show(<IpsecMobileTunnelSection onSaved={vi.fn()} />);
    const create = await screen.findByRole('button', { name: 'Create mobile phase 1' });
    fireEvent.click(create);
    expect(await screen.findByText('Server Certificate is required')).toBeTruthy();
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /Server Certificate/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'Cert' }));
    fireEvent.click(create);
    await waitFor(() => expect(api.patch).toHaveBeenCalled());
    const [url, body] = api.patch.mock.calls[0];
    expect(url).toBe('/openui/ipsec/mobile-tunnel');
    expect(JSON.parse(body.input)).toMatchObject({ action: 'save_phase1', authentication_method: 'eap-mschapv2', certref: 'crt1', peerid_type: 'any' });
  });
});
