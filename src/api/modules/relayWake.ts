/** DHCP relay and Wake-on-LAN (REST API v2, `/services/...`). */
import { get, post, patch } from '../client';
import type { ApiResponse } from '../types';

export interface DhcpRelaySettings {
  enable: boolean;
  /** Interfaces the relay listens on. */
  interface: string[];
  /** Append the circuit ID and the firewall's ID to the requests. */
  agentoption: boolean;
  /** `none`, or the `uniqid` of a CARP virtual IP: the relay then runs only while that VIP is master. */
  carpstatusvip: string;
  server: string[];
}

export interface CarpVip {
  uniqid: string;
  label: string;
}

export const relayWakeQueryKeys = {
  relay: ['services', 'dhcpRelay'] as const,
  carpVips: ['services', 'carpVips'] as const,
};

const list = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : []);

export async function fetchDhcpRelay(): Promise<DhcpRelaySettings> {
  const { data } = await get<ApiResponse<Record<string, unknown>>>('/services/dhcp_relay');
  return {
    enable: data?.enable === true,
    interface: list(data?.interface),
    agentoption: data?.agentoption === true,
    carpstatusvip: String(data?.carpstatusvip || 'none'),
    server: list(data?.server),
  };
}

/** Takes effect at once: the API applies the relay by itself. */
export async function updateDhcpRelay(changes: Partial<DhcpRelaySettings>): Promise<void> {
  await patch('/services/dhcp_relay', changes);
}

export async function fetchCarpVips(): Promise<CarpVip[]> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/firewall/virtual_ips');
  return (response.data ?? [])
    .filter((v) => v.mode === 'carp' && v.uniqid)
    .map((v) => ({ uniqid: String(v.uniqid), label: `${String(v.subnet)}${v.descr ? ` (${String(v.descr)})` : ''}` }));
}

/** Sends the magic packet to the broadcast address of the interface. */
export async function sendWakeOnLan(iface: string, mac: string): Promise<void> {
  await post('/services/wake_on_lan/send', { interface: iface, mac_addr: mac });
}

export const isMacAddress = (value: string) => /^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i.test(value);
