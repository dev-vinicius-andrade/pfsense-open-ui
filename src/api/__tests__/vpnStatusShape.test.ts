import { describe, expect, it } from 'vitest';
import { normalizeOpenVpnServerStatus } from '../modules/vpn';

describe('OpenVPN server status', () => {
  it('is up with its connections counted', () => {
    expect(normalizeOpenVpnServerStatus({ vpnid: 2, conns: [{ common_name: 'alice' }] }))
      .toEqual({ vpnid: 2, status: 'up', connected_clients: 1 });
    expect(normalizeOpenVpnServerStatus({ vpnid: 2, conns: null }))
      .toEqual({ vpnid: 2, status: 'up', connected_clients: 0 });
  });

  it('is down when pfSense cannot reach the daemon', () => {
    expect(normalizeOpenVpnServerStatus({ vpnid: 3, conns: [{ common_name: '[error]' }] }))
      .toEqual({ vpnid: 3, status: 'down', connected_clients: 0 });
  });
});
