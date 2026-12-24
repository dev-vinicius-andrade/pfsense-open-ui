import { describe, it, expect } from 'vitest';
import {
  normalizeIpsecPhase1, toWireIpsecPhase1, normalizeIpsecPhase2, toWireIpsecPhase2,
  normalizeOpenVpnServer, toWireOpenVpnServer, normalizeOpenVpnClient, toWireOpenVpnClient,
  normalizeWireGuardTunnel, toWireWireGuardTunnel, normalizeWireGuardPeer, toWireWireGuardPeer,
} from '../modules/vpn';

describe('IPsec', () => {
  it('phase 1 round trip', () => {
    const ui = normalizeIpsecPhase1({
      id: 0, ikeid: 1, descr: 'site', disabled: false, iketype: 'ikev2', protocol: 'inet', interface: 'wan',
      remote_gateway: '203.0.113.9', authentication_method: 'pre_shared_key', lifetime: 28800, nat_traversal: 'on', nattport: '4500',
      encryption: [{ encryption_algorithm_name: 'aes', encryption_algorithm_keylen: 256, hash_algorithm: 'sha256', dhgroup: 14 }],
    });
    expect(ui).toMatchObject({ ikeid: 1, remotegw: '203.0.113.9', description: 'site', enabled: true, encryption_algorithm: 'aes', hash_algorithm: 'sha256', dhgroup: '14', nat_traversal: true, nattport: 4500 });
    const wire = toWireIpsecPhase1({ remotegw: '1.2.3.4', description: 'x', enabled: false, authentication_method: 'rsa_signature', encryption_algorithm: 'aes256gcm', hash_algorithm: 'sha384', dhgroup: '20', nat_traversal: false });
    expect(wire).toMatchObject({ remote_gateway: '1.2.3.4', descr: 'x', disabled: true, authentication_method: 'cert' });
    expect(wire.encryption).toEqual([{ encryption_algorithm_name: 'aes256gcm', encryption_algorithm_keylen: 128, hash_algorithm: 'sha384', dhgroup: 20, prf_algorithm: 'sha384' }]);
    expect(wire.nat_traversal).toBeUndefined();
  });
  it('phase 2 round trip', () => {
    const ui = normalizeIpsecPhase2({
      id: 0, uniqid: 'abc', ikeid: 1, descr: 'p2', mode: 'tunnel6', localid_type: 'network', localid_address: '192.168.1.0', localid_netbits: 24,
      remoteid_type: 'address', remoteid_address: '10.0.0.1', protocol: 'esp', encryption_algorithm_option: [{ name: 'aes', keylen: 256 }],
      hash_algorithm_option: ['hmac_sha256'], pfsgroup: 14, lifetime: 3600, disabled: true,
    });
    expect(ui).toMatchObject({ ikeid: 1, mode: 'tunnel_ipv6', encryption_algorithm: 'aes', hash_algorithm: 'sha256', dhgroup: '14', localid_address: '192.168.1.0/24', remoteid_address: '10.0.0.1', enabled: false });
    const wire = toWireIpsecPhase2({ localid_address: '192.168.1.0/24', remoteid_address: '10.0.0.1', hash_algorithm: 'sha512', encryption_algorithm: 'aes', mode: 'tunnel_ipv6', enabled: true });
    expect(wire).toMatchObject({ localid_address: '192.168.1.0', localid_netbits: 24, remoteid_address: '10.0.0.1', hash_algorithm_option: ['hmac_sha512'], mode: 'tunnel6', disabled: false });
    expect(wire.remoteid_netbits).toBeUndefined();
    expect(wire.encryption_algorithm_option).toEqual([{ name: 'aes', keylen: 256 }]);
  });
  it('phase 1 keeps the API id apart from the 1-based ikeid', () => {
    expect(normalizeIpsecPhase1({ id: 0, ikeid: 1 })).toMatchObject({ id: 0, ikeid: 1 });
  });
});

describe('OpenVPN', () => {
  it('server round trip', () => {
    const ui = normalizeOpenVpnServer({
      id: 0, vpnid: 1, description: 'rw', disable: true, mode: 'server_tls', protocol: 'UDP4', interface: 'wan', local_port: '1194',
      data_ciphers: ['AES-256-GCM'], digest: 'SHA256', use_tls: true, certref: 'c', caref: 'a', maxclients: 5, topology: 'subnet',
      tunnel_network: '10.8.0.0/24', remote_network: ['192.168.1.0/24', '192.168.2.0/24'],
    });
    expect(ui).toMatchObject({ id: 0, vpnid: 1, enabled: false, protocol: 'udp4', local_port: 1194, cipher: 'AES-256-GCM', auth_digest: 'SHA256', tlsauth_enable: true, server: '10.8.0.0/24', remote_network: '192.168.1.0/24, 192.168.2.0/24' });
    const wire = toWireOpenVpnServer({ protocol: 'tcp6', local_port: 443, enabled: true, cipher: 'AES-128-GCM', server: '10.9.0.0/24', remote_network: '10.1.0.0/24, 10.2.0.0/24' });
    expect(wire).toMatchObject({ protocol: 'TCP6', local_port: '443', disable: false, data_ciphers: ['AES-128-GCM'], tunnel_network: '10.9.0.0/24', remote_network: ['10.1.0.0/24', '10.2.0.0/24'] });
  });
  it('client maps server_addr/server_port', () => {
    expect(normalizeOpenVpnClient({ id: 0, vpnid: 2, server_addr: 'vpn.example.com', server_port: '1195', protocol: 'UDP', mode: 'p2p_tls' })).toMatchObject({ remote_addr: 'vpn.example.com', remote_port: 1195, protocol: 'udp' });
    expect(toWireOpenVpnClient({ remote_addr: 'h', remote_port: 1 })).toMatchObject({ server_addr: 'h', server_port: '1' });
  });
});

describe('WireGuard live quirks', () => {
  it('keeps the stored private key when the form leaves it blank', () => {
    expect(toWireWireGuardTunnel({ name: 'x', private_key: '' })).not.toHaveProperty('privatekey');
  });
  it('clears endpoint and port with null, never an empty string', () => {
    expect(toWireWireGuardPeer({ endpoint_address: '' })).toMatchObject({ endpoint: null, port: null });
    expect(toWireWireGuardPeer({ endpoint_address: 'a.example.com', endpoint_port: 51820 })).toMatchObject({ endpoint: 'a.example.com', port: '51820' });
  });
  it('uses the public key the API returns', () => {
    expect(normalizeWireGuardTunnel({ id: 0, name: 'tun_wg0', publickey: 'PUB' }).public_key).toBe('PUB');
  });
});

describe('WireGuard', () => {
  const tunnel = normalizeWireGuardTunnel({
    id: 0, name: 'tun_wg0', descr: 'Office', enabled: true, listenport: '51820', mtu: 1420,
    privatekey: 'yAnz5TF+lXXJte14tji3zlMNq+hd2rYUIgJBgB3fBmk=', addresses: [{ address: '10.0.0.1', mask: 24, descr: '' }],
  });
  it('tunnel', () => {
    expect(tunnel).toMatchObject({ id: 0, ifname: 'tun_wg0', name: 'Office', listen_port: 51820, addresses: ['10.0.0.1/24'] });
    expect(tunnel.public_key).toHaveLength(44);
    expect(toWireWireGuardTunnel({ name: 'Office', listen_port: 51821, addresses: ['10.0.0.1/24', 'fd00::1/64'] })).toEqual({
      descr: 'Office', listenport: '51821', addresses: [{ address: '10.0.0.1', mask: 24 }, { address: 'fd00::1', mask: 64 }],
    });
  });
  it('peer ties to the tunnel by interface name', () => {
    const peer = normalizeWireGuardPeer(
      { id: 3, tun: 'tun_wg0', descr: 'phone', enabled: true, publickey: 'PK', endpoint: '', port: '', persistentkeepalive: 25, allowedips: [{ address: '10.0.0.2', mask: 32 }] },
      [tunnel],
    );
    expect(peer).toMatchObject({ id: 3, tunnel_id: 0, name: 'phone', allowed_ips: ['10.0.0.2/32'], keepalive_interval: 25, public_key: 'PK' });
    expect(peer.endpoint_address).toBeUndefined();
    expect(toWireWireGuardPeer({ tunnel_id: 0, name: 'phone', public_key: 'PK', allowed_ips: ['10.0.0.2/32'], endpoint_port: 51820 }, [tunnel])).toEqual({
      tun: 'tun_wg0', descr: 'phone', publickey: 'PK', allowedips: [{ address: '10.0.0.2', mask: 32 }], port: '51820',
    });
  });
});
