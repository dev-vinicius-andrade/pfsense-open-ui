import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IpsecPhase1CreateInput, IpsecPhase2CreateInput, OpenVpnServerCreateInput } from '../modules/vpn';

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

describe('IPsec phase 2', () => {
  const input: IpsecPhase2CreateInput = {
    ikeid: 2, mode: 'tunnel', protocol: 'esp', encryption_algorithm: 'aes', hash_algorithm: 'sha256', dhgroup: '14', lifetime: 3600,
    localid_type: 'network', localid_address: '192.0.2.0/25', remoteid_type: 'network', remoteid_address: '198.51.100.0/24',
    description: 'lan to lan', enabled: false,
  };
  const phase2Row = (over: Record<string, unknown> = {}) => ({
    ikeid: 2, uniqid: 'abc', descr: 'stored', disabled: false, mode: 'tunnel', protocol: 'esp',
    encryption_algorithm_option: [{ name: 'aes', keylen: 128 }, { name: 'aes256gcm', keylen: 128 }, { name: 'aes128gcm', keylen: 96 }],
    hash_algorithm_option: ['hmac_sha256', 'hmac_sha512'],
    localid_type: 'network', localid_address: '192.0.2.0', localid_netbits: 25,
    natlocalid_type: 'network', natlocalid_address: '203.0.113.0', natlocalid_netbits: 25,
    remoteid_type: 'network', remoteid_address: '198.51.100.0', remoteid_netbits: 24,
    pfsgroup: 0, lifetime: 3600, rekey_time: 3240, rand_time: 360, pinghost: '198.51.100.1', keepalive: true, ...over,
  });
  /** The box with two phase 1 entries and the given phase 2 entries, plus the first one as the form gets it. */
  async function box(...phase2s: Record<string, unknown>[]) {
    const loaded = await load();
    loaded.demoStore.seed('/vpn/ipsec/phase1s', [phase1Row(1), phase1Row(2)]);
    loaded.demoStore.seed('/vpn/ipsec/phase2s', phase2s);
    const [first] = (await loaded.vpn.fetchIpsecPhase2s()).data;
    return { ...loaded, first, stored: () => loaded.rows('/vpn/ipsec/phase2s') };
  }
  const refused = (status = 400) => ({ response: { status } });

  it('creates a tunnel under the chosen phase 1 and marks IPsec for apply', async () => {
    const { vpn, demoStore, stored } = await box();
    await vpn.createIpsecPhase2(input);
    expect(stored()[0]).toMatchObject({
      id: 0, ikeid: 2, descr: 'lan to lan', disabled: true, mode: 'tunnel', localid_type: 'network', localid_address: '192.0.2.0', localid_netbits: 25,
      remoteid_address: '198.51.100.0', remoteid_netbits: 24, encryption_algorithm_option: [{ name: 'aes', keylen: 256 }],
      hash_algorithm_option: ['hmac_sha256'], pfsgroup: 14, lifetime: 3600, rekey_time: 3240,
    });
    const applied = () => demoStore.handle('GET', '/vpn/ipsec/apply')!.body.data;
    expect(applied()).toEqual({ applied: false });
    await vpn.applyIpsecChanges();
    expect(applied()).toEqual({ applied: true });
  });

  it.each<[string, Partial<IpsecPhase2CreateInput>, Record<string, unknown>]>([
    ['an interface as local side', { localid_type: 'lan', localid_address: '' }, { localid_type: 'lan', localid_address: null, localid_netbits: null }],
    ['single addresses', { localid_type: 'address', localid_address: '192.0.2.1', remoteid_type: 'address', remoteid_address: '198.51.100.1' }, { localid_address: '192.0.2.1', localid_netbits: null, remoteid_netbits: null }],
    ['IPv6', { mode: 'tunnel_ipv6', localid_address: '2001:db8:1::/64', remoteid_address: '2001:db8:2::/64' }, { mode: 'tunnel6', localid_address: '2001:db8:1::', localid_netbits: 64 }],
    ['transport, without networks', { mode: 'transport', localid_address: '', remoteid_address: '' }, { mode: 'transport', localid_type: null, remoteid_type: null }],
    ['routed (VTI)', { mode: 'vti' }, { mode: 'vti', natlocalid_type: null }],
    ['AH, without a cipher', { protocol: 'ah' }, { protocol: 'ah', encryption_algorithm_option: null }],
    ['AES-XCBC, which has no hmac_ prefix', { hash_algorithm: 'aesxcbc' }, { hash_algorithm_option: ['aesxcbc'] }],
    ['ChaCha20, which has no key length', { encryption_algorithm: 'chacha20poly1305' }, { encryption_algorithm_option: [{ name: 'chacha20poly1305' }] }],
    ['PFS off', { dhgroup: '0' }, { pfsgroup: 0 }],
    ['a short lifetime', { lifetime: 1200 }, { lifetime: 1200, rekey_time: 1080, rand_time: 120 }],
  ])('creates with %s', async (_name, over, expected) => {
    const { vpn, stored } = await box();
    await vpn.createIpsecPhase2({ ...input, ...over });
    expect(stored()[0]).toMatchObject(expected);
  });

  it('is refused for what the REST API refuses', async () => {
    const { vpn, demoStore, stored } = await box();
    await expect(vpn.createIpsecPhase2({ ...input, ikeid: 7 })).rejects.toMatchObject(refused(404));
    await expect(vpn.createIpsecPhase2({ ...input, mode: 'tunnel_ipv6' })).rejects.toMatchObject(refused());
    await expect(vpn.createIpsecPhase2({ ...input, localid_address: '192.0.2.0/33' })).rejects.toMatchObject(refused());
    await expect(vpn.createIpsecPhase2({ ...input, localid_address: '192.0.2.0' })).rejects.toMatchObject(refused());
    await expect(vpn.createIpsecPhase2({ ...input, mode: 'vti', localid_type: 'lan' })).rejects.toMatchObject(refused());
    const { id: _id, uniqid: _uniqid, ...good } = phase2Row() as Record<string, unknown>;
    const post = (over: Record<string, unknown>) => demoStore.handle('POST', '/vpn/ipsec/phase2', { ...good, ...over })!.status;
    expect(post({ rekey_time: 3600 })).toBe(400);
    expect(post({ hash_algorithm_option: ['sha256'] })).toBe(400);
    expect(post({ hash_algorithm_option: [] })).toBe(400);
    expect(post({ encryption_algorithm_option: [{ name: 'aes256', keylen: 256 }] })).toBe(400);
    expect(post({ encryption_algorithm_option: [{ name: 'aes256gcm', keylen: 256 }] })).toBe(400);
    expect(post({ encryption_algorithm_option: [{ name: 'aes' }] })).toBe(400);
    expect(post({ pfsgroup: 3 })).toBe(400);
    expect(post({ remoteid_type: 'lan' })).toBe(400);
    expect(post({ natlocalid_type: 'address' })).toBe(400);
    expect(stored()).toEqual([]);
    expect(post({})).toBe(200);
  });

  it('edits the chosen entry and leaves everything the form does not show alone', async () => {
    const { vpn, first, stored } = await box(phase2Row(), phase2Row({ descr: 'neighbour' }));
    const before = stored();
    await vpn.updateIpsecPhase2(first, { ...first, description: 'renamed' });
    expect(stored()).toEqual([{ ...before[0], descr: 'renamed' }, before[1]]);
  });

  it('a new first algorithm keeps the others, without listing one twice', async () => {
    const { vpn, first, stored } = await box(phase2Row());
    await vpn.updateIpsecPhase2(first, { ...first, encryption_algorithm: 'aes256gcm', hash_algorithm: 'sha384' });
    expect(stored()[0]).toMatchObject({
      encryption_algorithm_option: [{ name: 'aes256gcm', keylen: 128 }, { name: 'aes128gcm', keylen: 96 }],
      hash_algorithm_option: ['hmac_sha384', 'hmac_sha512'],
    });
  });

  it('switches from transport and AH to a tunnel with ESP, which needs fields that were not there', async () => {
    const { vpn, first, stored } = await box(phase2Row({
      mode: 'transport', protocol: 'ah', encryption_algorithm_option: null, localid_type: null, localid_address: null, localid_netbits: null,
      natlocalid_type: null, natlocalid_address: null, natlocalid_netbits: null, remoteid_type: null, remoteid_address: null, remoteid_netbits: null,
    }));
    await vpn.updateIpsecPhase2(first, { ...first, mode: 'tunnel', protocol: 'esp', localid_address: '192.0.2.0/25', remoteid_address: '198.51.100.0/24' });
    expect(stored()[0]).toMatchObject({
      mode: 'tunnel', localid_type: 'network', localid_address: '192.0.2.0', remoteid_netbits: 24, encryption_algorithm_option: [{ name: 'aes', keylen: 256 }],
    });
  });

  it('switches a network to an address and back', async () => {
    const { vpn, first, stored } = await box(phase2Row());
    await vpn.updateIpsecPhase2(first, { ...first, remoteid_type: 'address', remoteid_address: '198.51.100.0' });
    expect(stored()[0]).toMatchObject({ remoteid_type: 'address', remoteid_address: '198.51.100.0', remoteid_netbits: null });
    const [again] = (await vpn.fetchIpsecPhase2s()).data;
    await vpn.updateIpsecPhase2(again, { ...again, remoteid_type: 'network', remoteid_address: '198.51.100.0/26' });
    expect(stored()[0]).toMatchObject({ remoteid_type: 'network', remoteid_netbits: 26 });
  });

  it('saves an entry the stock GUI stored without a hash (GCM only), which the API wants', async () => {
    const { vpn, first, stored } = await box(phase2Row({ hash_algorithm_option: null }));
    await vpn.updateIpsecPhase2(first, { ...first, description: 'renamed' });
    expect(stored()[0]).toMatchObject({ descr: 'renamed', hash_algorithm_option: ['hmac_sha256'] });
  });

  it('keeps a VTI entry a VTI entry', async () => {
    const { vpn, first, stored } = await box(phase2Row({ mode: 'vti', natlocalid_type: null, natlocalid_address: null, natlocalid_netbits: null }));
    expect(first.mode).toBe('vti');
    await vpn.updateIpsecPhase2(first, { ...first, description: 'renamed' });
    expect(stored()[0]).toMatchObject({ mode: 'vti', descr: 'renamed' });
  });
});
