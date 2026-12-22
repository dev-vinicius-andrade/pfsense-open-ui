import { useMemo, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  fetchIpsecPhase1s,
  fetchIpsecSaStatus,
  fetchOpenVpnClients,
  fetchOpenVpnServers,
  fetchOpenVpnServerStatus,
  fetchWireGuardTunnels,
  fetchWireGuardTunnelStatus,
  vpnQueryKeys,
} from '@/api/modules/vpn';
import { VpnContext, type VpnContextValue } from './useVpnContext';
import { ipsecBadge, openVpnBadge, wireGuardBadge } from './vpnTabs';

interface VpnContextProviderProps {
  children: ReactNode;
}

/**
 * Shared VPN page state. Uses the same query keys as the tab components, so the
 * cache is shared and no extra endpoints are hit. Status queries are read once
 * here (no polling); the open tab's own 30s poll keeps its badge current.
 */
export function VpnContextProvider({ children }: VpnContextProviderProps) {
  const wgTunnels = useQuery({ queryKey: vpnQueryKeys.wireguardTunnels, queryFn: fetchWireGuardTunnels });
  const wgStatus = useQuery({ queryKey: vpnQueryKeys.wireguardStatus, queryFn: fetchWireGuardTunnelStatus });
  const ovpnServers = useQuery({ queryKey: vpnQueryKeys.openvpnServers, queryFn: fetchOpenVpnServers });
  const ovpnClients = useQuery({ queryKey: vpnQueryKeys.openvpnClients, queryFn: fetchOpenVpnClients });
  const ovpnStatus = useQuery({ queryKey: vpnQueryKeys.openvpnStatus, queryFn: fetchOpenVpnServerStatus });
  const ipsecPhase1s = useQuery({ queryKey: vpnQueryKeys.ipsecPhase1s, queryFn: fetchIpsecPhase1s });
  const ipsecSas = useQuery({ queryKey: vpnQueryKeys.ipsecSaStatus, queryFn: fetchIpsecSaStatus });

  const tunnels = wgTunnels.data?.data;
  const wgStatuses = wgStatus.data?.data;
  const servers = ovpnServers.data?.data;
  const clients = ovpnClients.data?.data;
  const ovpnStatuses = ovpnStatus.data?.data;
  const phase1s = ipsecPhase1s.data?.data;
  const sas = ipsecSas.data?.data;

  const wgSettled = !wgTunnels.isPending;
  const ovpnSettled = !ovpnServers.isPending && !ovpnClients.isPending;
  const ipsecSettled = !ipsecPhase1s.isPending;

  const value = useMemo<VpnContextValue>(
    () => ({
      tabs: {
        wireguard: {
          settled: wgSettled,
          configured: tunnels?.length ?? 0,
          badge: wireGuardBadge(tunnels, wgStatuses),
        },
        openvpn: {
          settled: ovpnSettled,
          configured: (servers?.length ?? 0) + (clients?.length ?? 0),
          badge: openVpnBadge(servers, ovpnStatuses),
        },
        ipsec: {
          settled: ipsecSettled,
          configured: phase1s?.length ?? 0,
          badge: ipsecBadge(phase1s, sas),
        },
      },
    }),
    [wgSettled, tunnels, wgStatuses, ovpnSettled, servers, clients, ovpnStatuses, ipsecSettled, phase1s, sas],
  );

  return <VpnContext.Provider value={value}>{children}</VpnContext.Provider>;
}
