import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const vpn = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn(), clients: vi.fn() }));

vi.mock('@/api/modules/vpn', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/modules/vpn')>()),
  fetchOpenVpnServers: async () => ({ data: [] }),
  fetchOpenVpnClients: () => vpn.clients(),
  fetchOpenVpnServerStatus: async () => ({ data: [] }),
  fetchCertificates: async () => ({ data: [{ refid: 'crt1', descr: 'Cert' }] }),
  fetchCertificateAuthorities: async () => ({ data: [{ refid: 'ca1', descr: 'CA' }] }),
  createOpenVpnClient: (input: unknown) => vpn.create(input),
  updateOpenVpnClient: (...args: unknown[]) => vpn.update(...args),
}));

import { normalizeOpenVpnClient } from '@/api/modules/vpn';
import { OpenVpnTab } from '../OpenVpnTab';

const client = normalizeOpenVpnClient({
  id: 0, vpnid: 1, disable: true, mode: 'p2p_tls', protocol: 'UDP4', dev_mode: 'tun', interface: 'wan', server_addr: '192.0.2.10', server_port: '1194',
  description: 'site', caref: 'ca1', certref: null, data_ciphers: ['AES-256-GCM'], data_ciphers_fallback: 'AES-256-GCM', digest: 'SHA256', tls: '',
});
const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <OpenVpnTab />
    </QueryClientProvider>,
  );
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  vpn.create.mockReset().mockResolvedValue({ data: client });
  vpn.update.mockReset().mockResolvedValue({ data: client });
  vpn.clients.mockReset().mockResolvedValue({ data: [client] });
});

describe('OpenVPN client dialog', { timeout: 30000 }, () => {
  it('creates a client and reloads the list', async () => {
    vpn.clients.mockResolvedValueOnce({ data: [] });
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Add Client' }));
    type('Interface', 'wan');
    type('Server Host or Address', ' 192.0.2.10 ');
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: 'Peer Certificate Authority' }));
    fireEvent.click(await screen.findByRole('option', { name: 'CA' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save Client' }));
    await waitFor(() => expect(vpn.create).toHaveBeenCalledTimes(1));
    expect(vpn.create.mock.calls[0][0]).toMatchObject({ interface: 'wan', remote_addr: '192.0.2.10', remote_port: 1194, caref: 'ca1', certref: '' });
    expect(await screen.findByText('192.0.2.10:1194')).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it("edits the client of the row, and shows the API's reason when it is refused", async () => {
    vpn.update.mockRejectedValue(
      Object.assign(new Error('Request failed with status code 409'), {
        response: { status: 409, data: { code: 409, message: 'Field `disable` cannot be set to `true` while this OpenVPNClient is in use.' } },
      }),
    );
    show();
    const row = (await screen.findByText('192.0.2.10:1194')).closest('tr')!;
    fireEvent.click(within(row).getByRole('button', { name: 'Edit' }));
    expect(screen.getByText('Edit OpenVPN Client')).toBeTruthy();
    type('Description', 'renamed');
    fireEvent.click(screen.getByRole('button', { name: 'Save Client' }));
    const alert = await within(screen.getByRole('dialog')).findByRole('alert');
    expect(alert.textContent).toContain('while this OpenVPNClient is in use');
    expect(vpn.update).toHaveBeenCalledWith(client, expect.objectContaining({ description: 'renamed' }));
  });
});
