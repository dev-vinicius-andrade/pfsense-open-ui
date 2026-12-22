import { describe, it, expect } from 'vitest';
import { serviceRoute, serviceTarget } from '../serviceRoutes';

describe('serviceRoute', () => {
  it.each([
    ['wireguard', '/vpn/wireguard'],
    ['WireGuard', '/vpn/wireguard'],
    ['wg0', '/vpn/wireguard'],
    ['openvpn', '/vpn/openvpn'],
    ['openvpn_server1', '/vpn/openvpn'],
    ['openvpn.client2', '/vpn/openvpn'],
    ['ipsec', '/vpn/ipsec'],
    ['strongswan', '/vpn/ipsec'],
    ['charon', '/vpn/ipsec'],
    ['unbound', '/services'],
    ['dnsmasq', '/services'],
    ['DNS Forwarder', '/services'],
    ['dhcpd', '/services'],
    ['dhcpd6', '/services'],
    ['kea-dhcp4', '/services'],
    ['dhcrelay', '/services'],
    ['ntpd', '/services'],
    ['chronyd', '/services'],
    ['sshd', '/services'],
    ['cron', '/services'],
    ['dpinger', '/monitoring'],
    ['apinger', '/monitoring'],
    ['syslogd', '/monitoring'],
    ['filterdns', '/firewall/aliases'],
    ['  sshd  ', '/services'],
  ])('%s -> %s', (name, route) => {
    expect(serviceRoute(name)).toBe(route);
  });

  it.each(['', 'miniupnpd', 'some-unknown-daemon', 'openvpnx', 'wget', 'ipsecure'])(
    'falls back to /services for %j',
    (name) => {
      expect(serviceRoute(name)).toBe('/services');
    },
  );

  it('gives a label for the link text', () => {
    expect(serviceTarget('wireguard').label).toBe('WireGuard');
    expect(serviceTarget('dpinger').label).toBe('monitoring');
    expect(serviceTarget('nope').label).toBe('services');
  });
});
