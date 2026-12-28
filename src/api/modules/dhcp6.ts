/**
 * DHCPv6 server, DHCPv6 relay, router advertisements and DHCPv6 leases, through the endpoints install.sh adds to the
 * REST API (`companion/Models/PfOpenUIDhcp6*.inc`). The REST API package itself has none of these.
 */
import { get, post } from '../client';
import type { ApiResponse } from '../types';

export type Dhcp6Values = Record<string, unknown>;

export interface Dhcp6Option { number: string; value: string }

/** One address scope: the interface's primary pool, or an additional pool. Keys are those of the pfSense config. */
export interface Dhcp6Scope extends Dhcp6Values {
  range_from: string;
  range_to: string;
  dnsserver: string[];
  ntpserver: string[];
  numberoptions: Dhcp6Option[];
  ddnsdomainkey_set: boolean;
}

export interface Dhcp6Pool extends Dhcp6Scope { index: number; descr: string }

export interface Dhcp6Mapping extends Dhcp6Values {
  index: number;
  duid: string;
  ipaddrv6: string;
  hostname: string;
  descr: string;
}

export interface Choice { id: string; label: string }

export interface Dhcp6Interface {
  id: string;
  descr: string;
  server_available: boolean;
  ra_available: boolean;
  address_mode: 'static' | 'track6' | 'none';
  subnet: { prefix: string; length: number; from: string; to: string; delegated_from: string };
  settings: Dhcp6Scope & { enable: boolean };
  static_mappings: Dhcp6Mapping[];
  pools: Dhcp6Pool[];
  ra: Dhcp6Values & { ramode: string };
  ra_interfaces: Choice[];
}

export interface Dhcp6Relay extends Dhcp6Values {
  enable: boolean;
  interface: string[];
  agentoption: boolean;
  carpstatusvip: string;
  server: string[];
}

export interface Dhcp6State {
  backend: 'isc' | 'kea';
  domain: string;
  nat64_override: boolean;
  interfaces: Dhcp6Interface[];
  relay: Dhcp6Relay;
  relay_interfaces: Choice[];
  carp_vips: Choice[];
  relay_blocks_server: boolean;
  server_blocks_relay: boolean;
  /** The Settings tab of the Kea backend; null with ISC. */
  kea: Dhcp6Values | null;
  server_certs: Choice[];
  client_certs: Choice[];
}

export interface Dhcp6Lease {
  ip: string;
  interface: string;
  type: 'static' | 'dynamic';
  status: string;
  online: boolean;
  duid: string;
  iaid: string;
  mac: string;
  vendor: string;
  hostname: string;
  descr: string;
  starts: string;
  ends: string;
  routed_to: string;
}

export interface Dhcp6Leases {
  backend: 'isc' | 'kea';
  /** False when the server has no lease file or control socket, i.e. it is not running. */
  available: boolean;
  leases: Dhcp6Lease[];
  prefixes: Dhcp6Lease[];
  failover: { name: string; mystate: string; mydate: string; peerstate: string; peerdate: string }[];
}

export const dhcp6QueryKeys = {
  state: ['services', 'dhcp6'] as const,
  leases: ['services', 'dhcp6Leases'] as const,
};

export async function fetchDhcp6(): Promise<Dhcp6State> {
  const response = await get<ApiResponse<{ state: Dhcp6State }>>('/openui/dhcp6');
  return response.data.state;
}

export async function fetchDhcp6Leases(): Promise<Dhcp6Leases> {
  const response = await get<ApiResponse<{ state: Dhcp6Leases }>>('/openui/dhcp6/leases');
  return response.data.state;
}

export type Dhcp6Action =
  | 'save_server' | 'save_pool' | 'delete_pool' | 'save_mapping' | 'delete_mapping' | 'save_ra' | 'save_relay'
  | 'save_kea' | 'delete_lease' | 'delete_prefix' | 'clear_leases';

export interface Dhcp6Change {
  action: Dhcp6Action;
  interface?: string;
  /** Position of the pool or static mapping; -1 adds one. */
  index?: number;
  /** What the position is expected to hold (DUID, first address), or the address of the lease to delete. */
  target?: string;
  /** Only the fields to change. */
  values?: Dhcp6Values;
}

/** Takes effect at once: the firewall applies the change by itself. */
export async function changeDhcp6({ action, interface: iface = '', index = -1, target = '', values = {} }: Dhcp6Change): Promise<void> {
  await post('/openui/dhcp6/change', { action, interface: iface, index, target, values }, { timeout: 300_000 });
}
