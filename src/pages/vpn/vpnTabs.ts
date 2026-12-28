import type {
  IpsecPhase1,
  IpsecSaStatus,
  OpenVpnServer,
  OpenVpnServerStatus,
  WireGuardTunnel,
  WireGuardTunnelStatus,
} from '@/api/modules/vpn';

/** VPN tabs in display order. The order is also the preference order for the default tab. */
export const VPN_TABS = ['wireguard', 'openvpn', 'ipsec'] as const;

export type VpnTabId = (typeof VPN_TABS)[number];

export const VPN_TAB_LABELS: Record<VpnTabId, string> = {
  wireguard: 'WireGuard',
  openvpn: 'OpenVPN',
  ipsec: 'IPsec',
};

/** Layout/panel-registry page id of each tab (`/vpn/<tab>` → `vpn-<tab>`). */
export function vpnTabPageId(tab: VpnTabId): string {
  return `vpn-${tab}`;
}

export function isVpnTabId(value: string | undefined): value is VpnTabId {
  return value !== undefined && (VPN_TABS as readonly string[]).includes(value);
}

/** What the VPN page knows about one VPN type's configuration. */
export interface VpnConfigState {
  /** The list queries for this type have finished (successfully or not). */
  settled: boolean;
  /** Number of configured items (tunnels, servers + clients, phase 1 entries). */
  configured: number;
}

export const FALLBACK_VPN_TAB: VpnTabId = 'wireguard';

/**
 * Tab that `/vpn` opens: the first type, in tab order, with something configured.
 * Returns null while that cannot be decided yet (an earlier type is still loading),
 * so the caller shows a placeholder instead of flashing a tab it would then leave.
 * Falls back to WireGuard when nothing is configured (or every query failed).
 */
export function pickDefaultVpnTab(states: Record<VpnTabId, VpnConfigState>): VpnTabId | null {
  for (const tab of VPN_TABS) {
    const state = states[tab];
    if (!state.settled) return null;
    if (state.configured > 0) return tab;
  }
  return FALLBACK_VPN_TAB;
}

// --- Tab badges: undefined means "show just the label" ---

export function wireGuardBadge(
  tunnels: WireGuardTunnel[] | undefined,
  statuses: WireGuardTunnelStatus[] | undefined,
): string | undefined {
  if (!tunnels?.length || !statuses) return undefined;
  const up = tunnels.filter(
    (t) => t.enabled && statuses.some((s) => s.name === t.ifname && s.status === 'up'),
  ).length;
  return `${up}/${tunnels.length} tunnels up`;
}

/** Only servers report a run state; a clients-only setup shows just the label. */
export function openVpnBadge(
  servers: OpenVpnServer[] | undefined,
  statuses: OpenVpnServerStatus[] | undefined,
): string | undefined {
  if (!servers?.length || !statuses) return undefined;
  // Peer-to-peer servers have no server status, so an enabled one that is missing is left out, not counted as down.
  const known = servers.filter((s) => !s.enabled || statuses.some((st) => st.vpnid === s.vpnid));
  if (!known.length) return undefined;
  const running = known.filter(
    (s) => s.enabled && statuses.some((st) => st.vpnid === s.vpnid && st.status === 'up'),
  ).length;
  return `${running}/${known.length} servers running`;
}

export function ipsecBadge(
  phase1s: IpsecPhase1[] | undefined,
  sas: IpsecSaStatus[] | undefined,
): string | undefined {
  if (!phase1s?.length || !sas) return undefined;
  const up = phase1s.filter(
    (p) => p.enabled && sas.some((sa) => sa.ikeid === p.ikeid && sa.phase === 1 && sa.status === 'established'),
  ).length;
  return `${up} ${up === 1 ? 'tunnel' : 'tunnels'} up`;
}

export function vpnTabLabel(tab: VpnTabId, badge: string | undefined): string {
  return badge ? `${VPN_TAB_LABELS[tab]} · ${badge}` : VPN_TAB_LABELS[tab];
}
