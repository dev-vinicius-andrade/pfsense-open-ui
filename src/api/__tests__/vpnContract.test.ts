import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IpsecPhase1CreateInput, OpenVpnServerCreateInput } from '../modules/vpn';

/** Runs the API module against the demo store, which validates like the real REST API (see `src/mocks/restStore.ts`). */
async function load() {
  vi.stubEnv('VITE_DEMO_MODE', 'true');
  vi.resetModules();
  const vpn = await import('../modules/vpn');
  const { demoStore } = await import('@/mocks/mockClient');
  const rows = (path: string) => demoStore.handle('GET', path)!.body.data as Record<string, unknown>[];
  return { vpn, demoStore, rows };
}

const serverRow = (vpnid: number, over: Record<string, unknown> = {}) => ({
  vpnid, description: `server ${vpnid}`, disable: false, dev_mode: 'tun', mode: 'server_tls', protocol: 'UDP4', interface: 'wan',
  local_port: String(1193 + vpnid), caref: 'ca', certref: 'crt', dh_length: '2048', ecdh_curve: 'prime256v1',
  data_ciphers: ['AES-256-GCM', 'AES-128-GCM', 'CHACHA20-POLY1305'], data_ciphers_fallback: 'AES-256-CBC', digest: 'SHA256',
  tunnel_network: '10.8.0.0/24', remote_network: [], maxclients: 10, topology: 'subnet', use_tls: true, tls_type: 'crypt', tls: 'KEY', ...over,
});

const phase1Row = (ikeid: number, over: Record<string, unknown> = {}) => ({
  ikeid, descr: `tunnel ${ikeid}`, disabled: false, iketype: 'ikev2', mode: null, protocol: 'both', interface: 'wan',
  remote_gateway: `203.0.113.${ikeid}`, authentication_method: 'pre_shared_key', pre_shared_key: 'stored', certref: null, caref: null,
  myid_type: 'myaddress', peerid_type: 'peeraddress', lifetime: 28800, nat_traversal: 'force', nattport: null,
  encryption: [
    { encryption_algorithm_name: 'aes', encryption_algorithm_keylen: 128, hash_algorithm: 'sha256', dhgroup: 14, prf_algorithm: 'sha384' },
    { encryption_algorithm_name: 'aes256gcm', encryption_algorithm_keylen: 128, hash_algorithm: 'sha256', dhgroup: 19, prf_algorithm: 'sha256' },
  ],
  ...over,
});

beforeEach(() => vi.unstubAllEnvs());

describe('OpenVPN', () => {
  const input: OpenVpnServerCreateInput = {
    mode: 'server_tls', protocol: 'udp4', interface: 'wan', local_port: 1194, description: 'rw', enabled: true,
    cipher: 'AES-256-GCM', auth_digest: 'SHA256', tlsauth_enable: false, certref: 'crt', caref: 'ca', maxclients: 10, server: '10.8.0.0/24',
  };

  it('creates a server the API accepts, and is refused without a CA', async () => {
    const { vpn, rows } = await load();
    await vpn.createOpenVpnServer(input);
    expect(rows('/vpn/openvpn/servers')[0]).toMatchObject({ id: 0, vpnid: 1, caref: 'ca', tunnel_network: '10.8.0.0/24' });
    await expect(vpn.createOpenVpnServer({ ...input, caref: '' })).rejects.toMatchObject({ response: { status: 400 } });
  });

  it('deletes the chosen server, not its neighbour', async () => {
    const { vpn, demoStore, rows } = await load();
    demoStore.seed('/vpn/openvpn/servers', [serverRow(1), serverRow(2)]);
    const [first] = (await vpn.fetchOpenVpnServers()).data;
    await vpn.deleteOpenVpnServer(first.id);
    expect(rows('/vpn/openvpn/servers').map((r) => r.vpnid)).toEqual([2]);
  });

  it('deletes the chosen client, not its neighbour', async () => {
    const { vpn, demoStore, rows } = await load();
    demoStore.seed('/vpn/openvpn/clients', [{ vpnid: 1 }, { vpnid: 2 }]);
    const [first] = (await vpn.fetchOpenVpnClients()).data;
    await vpn.deleteOpenVpnClient(first.id);
    expect(rows('/vpn/openvpn/clients').map((r) => r.vpnid)).toEqual([2]);
  });

  it('edits the chosen server and leaves everything else as it was', async () => {
    const { vpn, demoStore, rows } = await load();
    demoStore.seed('/vpn/openvpn/servers', [serverRow(1, { protocol: 'UDP', interface: null }), serverRow(2)]);
    const before = rows('/vpn/openvpn/servers');
    const [first] = (await vpn.fetchOpenVpnServers()).data;
    await vpn.updateOpenVpnServer(first, { ...first, description: 'renamed' });
    expect(rows('/vpn/openvpn/servers')).toEqual([{ ...before[0], description: 'renamed' }, before[1]]);
  });

  it('changing the cipher keeps the other offered ciphers and the fallback', async () => {
    const { vpn, demoStore, rows } = await load();
    demoStore.seed('/vpn/openvpn/servers', [serverRow(1)]);
    const [first] = (await vpn.fetchOpenVpnServers()).data;
    await vpn.updateOpenVpnServer(first, { ...first, cipher: 'AES-128-GCM' });
    expect(rows('/vpn/openvpn/servers')[0]).toMatchObject({
      data_ciphers: ['AES-128-GCM', 'CHACHA20-POLY1305'], data_ciphers_fallback: 'AES-256-CBC',
    });
  });

  it('reads the TLS key switch from use_tls and clears the client limit', async () => {
    const { vpn, demoStore, rows } = await load();
    demoStore.seed('/vpn/openvpn/servers', [serverRow(1)]);
    const [first] = (await vpn.fetchOpenVpnServers()).data;
    expect(first.tlsauth_enable).toBe(true);
    await vpn.updateOpenVpnServer(first, { ...first, tlsauth_enable: false, maxclients: null });
    expect(rows('/vpn/openvpn/servers')[0]).toMatchObject({ use_tls: false, maxclients: null });
  });
});

describe('IPsec phase 1', () => {
  const input: IpsecPhase1CreateInput = {
    iketype: 'auto', protocol: 'inet', interface: 'wan', remotegw: '203.0.113.9', authentication_method: 'pre_shared_key',
    encryption_algorithm: 'aes', hash_algorithm: 'sha256', dhgroup: '14', lifetime: 28800, pre_shared_key: 'k', certref: '', caref: '',
    description: 'site', enabled: true, nat_traversal: false,
  };

  it('creates with the default IKE type, which needs a negotiation mode', async () => {
    const { vpn, rows } = await load();
    await vpn.createIpsecPhase1(input);
    await vpn.createIpsecPhase1({ ...input, iketype: 'ikev1', mode: 'aggressive' });
    await vpn.createIpsecPhase1({ ...input, iketype: 'ikev2' });
    expect(rows('/vpn/ipsec/phase1s').map((r) => [r.iketype, r.mode])).toEqual([['auto', 'main'], ['ikev1', 'aggressive'], ['ikev2', null]]);
  });

  it('creates a certificate tunnel with its CA', async () => {
    const { vpn, rows } = await load();
    await vpn.createIpsecPhase1({ ...input, authentication_method: 'rsa_signature', pre_shared_key: '', certref: 'crt', caref: 'ca' });
    expect(rows('/vpn/ipsec/phase1s')[0]).toMatchObject({ authentication_method: 'cert', certref: 'crt', caref: 'ca' });
  });

  it('deletes the chosen tunnel, not its neighbour', async () => {
    const { vpn, demoStore, rows } = await load();
    demoStore.seed('/vpn/ipsec/phase1s', [phase1Row(1), phase1Row(2)]);
    const [first] = (await vpn.fetchIpsecPhase1s()).data;
    await vpn.deleteIpsecPhase1(first.id);
    expect(rows('/vpn/ipsec/phase1s').map((r) => r.ikeid)).toEqual([2]);
  });

  it('edits without retyping the key and leaves proposals, address family and NAT-T alone', async () => {
    const { vpn, demoStore, rows } = await load();
    demoStore.seed('/vpn/ipsec/phase1s', [phase1Row(1), phase1Row(2)]);
    const before = rows('/vpn/ipsec/phase1s');
    const [first] = (await vpn.fetchIpsecPhase1s()).data;
    await vpn.updateIpsecPhase1(first, { ...first, pre_shared_key: '', certref: '', caref: '', description: 'renamed' });
    expect(rows('/vpn/ipsec/phase1s')).toEqual([{ ...before[0], descr: 'renamed' }, before[1]]);
  });

  it('changing the first proposal keeps the others and its key length', async () => {
    const { vpn, demoStore, rows } = await load();
    demoStore.seed('/vpn/ipsec/phase1s', [phase1Row(1)]);
    const [first] = (await vpn.fetchIpsecPhase1s()).data;
    await vpn.updateIpsecPhase1(first, { ...first, dhgroup: '20' });
    expect(rows('/vpn/ipsec/phase1s')[0].encryption).toEqual([
      { encryption_algorithm_name: 'aes', encryption_algorithm_keylen: 128, hash_algorithm: 'sha256', dhgroup: 20, prf_algorithm: 'sha384' },
      phase1Row(1).encryption[1],
    ]);
  });
});
