import { describe, it, expect } from 'vitest';
import type { IpsecPhase1, OpenVpnServer, WireGuardTunnel } from '@/api/modules/vpn';
import {
  pickDefaultVpnTab,
  wireGuardBadge,
  openVpnBadge,
  ipsecBadge,
  vpnTabLabel,
  vpnTabPageId,
  isVpnTabId,
  type VpnConfigState,
  type VpnTabId,
} from '../vpnTabs';

const s = (settled: boolean, configured = 0): VpnConfigState => ({ settled, configured });
const states = (wireguard: VpnConfigState, openvpn: VpnConfigState, ipsec: VpnConfigState): Record<VpnTabId, VpnConfigState> =>
  ({ wireguard, openvpn, ipsec });

describe('pickDefaultVpnTab', () => {
  it('picks the first configured type in tab order', () => {
    expect(pickDefaultVpnTab(states(s(true, 1), s(true, 2), s(true, 3)))).toBe('wireguard');
    expect(pickDefaultVpnTab(states(s(true), s(true, 2), s(true, 3)))).toBe('openvpn');
    expect(pickDefaultVpnTab(states(s(true), s(true), s(true, 1)))).toBe('ipsec');
  });

  it('falls back to WireGuard when nothing is configured', () => {
    expect(pickDefaultVpnTab(states(s(true), s(true), s(true)))).toBe('wireguard');
  });

  it('waits while an earlier type is still loading (never picks a tab it would leave)', () => {
    expect(pickDefaultVpnTab(states(s(false), s(true, 1), s(true, 1)))).toBeNull();
    expect(pickDefaultVpnTab(states(s(true), s(false), s(true, 1)))).toBeNull();
    expect(pickDefaultVpnTab(states(s(true), s(true), s(false)))).toBeNull();
  });

  it('decides early when an earlier type is configured, even if later ones are loading', () => {
    expect(pickDefaultVpnTab(states(s(true, 1), s(false), s(false)))).toBe('wireguard');
    expect(pickDefaultVpnTab(states(s(true), s(true, 1), s(false)))).toBe('openvpn');
  });
});

describe('tab badges', () => {
  const tunnel = (id: number, enabled = true) => ({ id, ifname: `tun_wg${id}`, enabled }) as WireGuardTunnel;
  const server = (vpnid: number, enabled = true) => ({ vpnid, enabled }) as OpenVpnServer;
  const p1 = (ikeid: number, enabled = true) => ({ ikeid, enabled }) as IpsecPhase1;

  it('WireGuard counts enabled tunnels reported up', () => {
    expect(wireGuardBadge([tunnel(1), tunnel(2), tunnel(3, false)], [
      { name: 'tun_wg1', status: 'up' },
      { name: 'tun_wg3', status: 'up' },
    ])).toBe('1/3 tunnels up');
  });

  it('OpenVPN counts running servers', () => {
    expect(openVpnBadge([server(1), server(2)], [
      { vpnid: 1, status: 'down', connected_clients: 0 },
      { vpnid: 2, status: 'up', connected_clients: 3 },
    ])).toBe('1/2 servers running');
    // A peer-to-peer server has no server status.
    expect(openVpnBadge([server(1), server(2)], [{ vpnid: 2, status: 'up', connected_clients: 1 }])).toBe('1/1 servers running');
    expect(openVpnBadge([server(1)], [])).toBeUndefined();
  });

  it('IPsec counts established phase 1 entries and pluralises', () => {
    const sa = (ikeid: number, phase: 1 | 2, status: 'established' | 'connecting') => ({ ikeid, phase, status });
    expect(ipsecBadge([p1(1), p1(2)], [sa(1, 1, 'established'), sa(2, 2, 'established')])).toBe('1 tunnel up');
    expect(ipsecBadge([p1(1), p1(2)], [sa(1, 1, 'established'), sa(2, 1, 'established')])).toBe('2 tunnels up');
    expect(ipsecBadge([p1(1)], [sa(1, 1, 'connecting')])).toBe('0 tunnels up');
  });

  it('shows just the label when nothing is configured or the status is unavailable', () => {
    expect(wireGuardBadge([], [])).toBeUndefined();
    expect(wireGuardBadge([tunnel(1)], undefined)).toBeUndefined();
    expect(openVpnBadge(undefined, [])).toBeUndefined();
    expect(ipsecBadge([p1(1)], undefined)).toBeUndefined();
    expect(vpnTabLabel('ipsec', undefined)).toBe('IPsec');
    expect(vpnTabLabel('wireguard', '1/2 tunnels up')).toBe('WireGuard · 1/2 tunnels up');
  });
});

describe('tab ids', () => {
  it('maps each tab to its own page id', () => {
    expect(vpnTabPageId('wireguard')).toBe('vpn-wireguard');
    expect(vpnTabPageId('openvpn')).toBe('vpn-openvpn');
    expect(vpnTabPageId('ipsec')).toBe('vpn-ipsec');
  });

  it('recognises only known tabs', () => {
    expect(isVpnTabId('ipsec')).toBe(true);
    expect(isVpnTabId('pptp')).toBe(false);
    expect(isVpnTabId(undefined)).toBe(false);
  });
});
