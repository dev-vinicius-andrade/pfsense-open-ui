import { beforeEach, describe, expect, it, vi } from 'vitest';

const patch = vi.hoisted(() => vi.fn());
vi.mock('@/api/client', async (original) => ({ ...(await original<typeof import('@/api/client')>()), patch }));

import { normalizeIpsecPhase1, normalizeOpenVpnServer, updateIpsecPhase1, updateOpenVpnServer } from '@/api/modules/vpn';
import { describeMutationError } from '@/components/shared/mutationError';

const refuse = (message: string) =>
  patch.mockRejectedValue(Object.assign(new Error('Request failed with status code 400'), { response: { status: 400, data: { message } } }));
const reasonOf = (request: Promise<unknown>) => request.then(() => undefined, (error: unknown) => describeMutationError(error)?.message);

/** Values the pfSense GUI saves blank and the REST API requires on every edit. */
describe('fields only the pfSense web interface can fill in', () => {
  beforeEach(() => {
    patch.mockReset();
  });

  const phase1 = normalizeIpsecPhase1({ id: 0, ikeid: 1, iketype: 'ikev2', descr: 'site', lifetime: 28800, encryption: [] });
  const server = normalizeOpenVpnServer({ id: 0, vpnid: 1, description: 'bridge', protocol: 'UDP4', data_ciphers: ['AES-256-GCM'] });

  it.each([
    ['myid_data', 'My identifier'],
    ['peerid_data', 'Peer identifier'],
  ])('IPsec phase 1: %s', async (field, label) => {
    refuse(`Field \`${field}\` cannot be empty.`);
    const reason = await reasonOf(updateIpsecPhase1(phase1, { description: 'renamed' }));
    expect(reason).toContain(`"${label}"`);
    expect(reason).toContain('VPN > IPsec');
  });

  it.each(['serverbridge_dhcp_start', 'serverbridge_dhcp_end'])('OpenVPN server: %s', async (field) => {
    refuse(`Field \`${field}\` is required.`);
    const reason = await reasonOf(updateOpenVpnServer(server, { description: 'renamed' }));
    expect(reason).toContain('Server Bridge DHCP Start');
    expect(reason).toContain('VPN > OpenVPN > Servers');
  });

  it('passes every other refusal on as it is', async () => {
    refuse('Field `lifetime` is required.');
    expect(await reasonOf(updateIpsecPhase1(phase1, { description: 'x' }))).toBe('Field `lifetime` is required.');
    refuse('Field `myid_data` must be an FQDN when `myid_type` is set to `fqdn`.');
    expect(await reasonOf(updateIpsecPhase1(phase1, { description: 'x' }))).toBe('Field `myid_data` must be an FQDN when `myid_type` is set to `fqdn`.');
    patch.mockRejectedValue(new Error('Network Error'));
    expect(await reasonOf(updateIpsecPhase1(phase1, { description: 'x' }))).toBe('Network Error');
  });
});
