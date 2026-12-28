/**
 * Default gateway, DNS access lists and host override aliases, ARP and pf tables, DHCP backend and service watchdog.
 * Field names are the ones of the pfSense-pkg-RESTAPI 2.11.1 models. `/openui/...` paths are our own (`companion/`).
 */
import { del, get, patch, post } from '../client';
import type { ApiResponse } from '../types';
import { changedFields } from '../wireDiff';
import { isMissingEndpoint } from './backup';
import type { GatewayGroupInput } from './routing';

type Raw = Record<string, unknown>;
const text = (v: unknown) => (v === null || v === undefined ? '' : String(v));
const list = async (path: string) => (await get<ApiResponse<Raw[]>>(path)).data ?? [];

/** `null` when the endpoint is not installed. */
async function optional<T>(path: string): Promise<T | null> {
  try {
    return (await get<ApiResponse<T>>(path)).data;
  } catch (error) {
    if (isMissingEndpoint(error)) return null;
    throw error;
  }
}

export const gapQueryKeys = {
  // Under `routing`, so applying or changing routes reloads it.
  defaultGateway: ['routing', 'default-gateway'] as const,
  accessLists: ['services', 'dnsAccessLists'] as const,
  watchdogs: ['services', 'watchdogs'] as const,
  dhcpBackend: ['services', 'dhcpBackend'] as const,
  tables: ['diagnostics', 'tables'] as const,
};

// --- Default gateway ---

export interface DefaultGateways {
  /** Empty: automatic. `-`: none. Otherwise the name of a gateway or gateway group. */
  defaultgw4: string;
  defaultgw6: string;
}

export interface DefaultGatewayState extends DefaultGateways {
  /** DHCP and PPPoE gateways, which only our endpoint knows and can set. `null` without it. */
  dynamic: { name: string; ipprotocol: 'inet' | 'inet6' }[] | null;
}

const DEFAULT_GATEWAY = '/routing/gateway/default';
const OWN_DEFAULT_GATEWAY = '/openui/routing/default_gateway';

export async function fetchDefaultGateways(): Promise<DefaultGatewayState> {
  const [stored, own] = await Promise.all([
    get<ApiResponse<Raw>>(DEFAULT_GATEWAY),
    optional<{ dynamic?: unknown }>(OWN_DEFAULT_GATEWAY),
  ]);
  const dynamic = own && (Array.isArray(own.dynamic) ? own.dynamic : []).map((entry) => {
    const [name, family] = String(entry).split('|');
    return { name, ipprotocol: family === 'inet6' ? ('inet6' as const) : ('inet' as const) };
  });
  return { defaultgw4: text(stored.data?.defaultgw4), defaultgw6: text(stored.data?.defaultgw6), dynamic };
}

export async function saveDefaultGateways(current: DefaultGatewayState, next: DefaultGateways): Promise<void> {
  const { defaultgw4, defaultgw6 } = next;
  const isDynamic = (name: string) => current.dynamic?.some((g) => g.name === name) ?? false;
  // The REST API refuses a value it does not know, also one that is sent unchanged.
  const changes = changedFields({ defaultgw4: current.defaultgw4, defaultgw6: current.defaultgw6 }, { defaultgw4, defaultgw6 });
  if (Object.values(changes).some((v) => isDynamic(String(v)))) await post(OWN_DEFAULT_GATEWAY, { defaultgw4, defaultgw6 });
  else await patch(DEFAULT_GATEWAY, changes);
}

// --- Gateway groups that use a virtual IP ---

export async function saveGatewayGroupWithVips(input: GatewayGroupInput): Promise<void> {
  await post('/openui/routing/gateway_group', {
    name: input.name,
    trigger: input.trigger,
    descr: input.descr,
    members: input.priorities.map((m) => `${m.gateway}|${m.tier}|${m.virtual_ip}`),
  });
}

export interface GroupVip {
  uniqid: string;
  interface: string;
  subnet: string;
  descr: string;
}

/** The CARP and IP alias addresses, the ones a gateway group can use. */
export async function fetchGroupVips(): Promise<GroupVip[]> {
  return (await list('/firewall/virtual_ips'))
    .filter((v) => (v.mode === 'carp' || v.mode === 'ipalias') && v.uniqid)
    .map((v) => ({ uniqid: text(v.uniqid), interface: text(v.interface), subnet: text(v.subnet), descr: text(v.descr) }));
}

// --- DNS resolver access lists ---

export const ACCESS_LIST_ACTIONS = ['allow', 'deny', 'refuse', 'allow snoop', 'deny nonlocal', 'refuse nonlocal'] as const;

export interface AccessListNetwork {
  network: string;
  mask: number;
  description: string;
}

export interface AccessListInput {
  name: string;
  action: string;
  description: string;
  networks: AccessListNetwork[];
}

export interface AccessList extends AccessListInput {
  id: number;
}

const ACCESS_LIST = '/services/dns_resolver/access_list';

const network = (raw: Raw): AccessListNetwork => ({
  network: text(raw.network), mask: Number(raw.mask), description: text(raw.description),
});

const toWireAccessList = ({ name, action, description, networks }: AccessListInput): Raw => ({
  name, action, description, networks: networks.map((n) => network(n as unknown as Raw)),
});

export async function fetchAccessLists(): Promise<{ data: AccessList[] }> {
  const rows = await list(`${ACCESS_LIST}s`);
  return {
    data: rows.map((raw) => ({
      id: Number(raw.id),
      name: text(raw.name),
      action: text(raw.action),
      description: text(raw.description),
      networks: (Array.isArray(raw.networks) ? (raw.networks as Raw[]) : []).map(network),
    })),
  };
}

export function saveAccessList(input: AccessListInput, current?: AccessList) {
  return current
    ? patch(ACCESS_LIST, { id: current.id, ...changedFields(toWireAccessList(current), toWireAccessList(input)) })
    : post(ACCESS_LIST, toWireAccessList(input));
}

export const deleteAccessList = (item: AccessList) => del(ACCESS_LIST, { params: { id: item.id } });

// --- Host override aliases ---

export type AliasOwner = 'dns_resolver' | 'dns_forwarder';

export interface HostAliasInput {
  host: string;
  domain: string;
  description: string;
}

export interface HostAlias extends HostAliasInput {
  /** Position among the aliases of its host override. */
  id: number;
}

// The resolver calls the description `descr`, the forwarder `description`.
const descrField = (owner: AliasOwner) => (owner === 'dns_resolver' ? 'descr' : 'description');

const toWireAlias = (owner: AliasOwner, { host, domain, description }: HostAliasInput): Raw => ({
  host, domain, [descrField(owner)]: description,
});

export async function fetchHostAliases(owner: AliasOwner, overrideId: number): Promise<{ data: HostAlias[] }> {
  const override = (await list(`/services/${owner}/host_overrides`)).find((o) => Number(o.id) === overrideId);
  const aliases = Array.isArray(override?.aliases) ? (override.aliases as Raw[]) : [];
  return {
    data: aliases.map((raw, index) => ({
      id: raw.id === undefined ? index : Number(raw.id),
      host: text(raw.host),
      domain: text(raw.domain),
      description: text(raw[descrField(owner)] ?? raw.description),
    })),
  };
}

export function saveHostAlias(owner: AliasOwner, overrideId: number, input: HostAliasInput, current?: HostAlias) {
  const path = `/services/${owner}/host_override/alias`;
  return current
    ? patch(path, { parent_id: overrideId, id: current.id, ...changedFields(toWireAlias(owner, current), toWireAlias(owner, input)) })
    : post(path, { parent_id: overrideId, ...toWireAlias(owner, input) });
}

export const deleteHostAlias = (owner: AliasOwner, overrideId: number, alias: HostAlias) =>
  del(`/services/${owner}/host_override/alias`, { params: { parent_id: overrideId, id: alias.id } });

// --- ARP table ---

/** Ids are positions in a table that changes by itself, so the entry is looked up right before it is deleted. */
export async function deleteArpEntry(entry: { ip_address: string; mac_address: string }): Promise<void> {
  const rows = await list('/diagnostics/arp_table');
  const index = rows.findIndex((row) => row.ip_address === entry.ip_address && row.mac_address === entry.mac_address);
  if (index >= 0) await del('/diagnostics/arp_table/entry', { data: { id: rows[index].id ?? index } });
}

// --- pf tables ---

export interface PfTable {
  name: string;
  entries: string[];
}

export async function fetchPfTables(): Promise<PfTable[]> {
  return (await list('/diagnostics/tables'))
    .map((raw) => ({
      name: text(raw.name),
      entries: (Array.isArray(raw.entries) ? raw.entries.map(String) : text(raw.entries).split(/\s+/))
        .map((e) => e.trim())
        .filter(Boolean),
    }))
    .filter((t) => t.name);
}

/** Empties the table; pf fills it again if it is made from an alias. */
export const flushPfTable = (name: string) => del('/diagnostics/table', { data: { id: name } });

export const deletePfTableEntry = (table: string, address: string) =>
  post('/openui/diagnostics/table_entry', { table, address });

// --- DHCP backend ---

export type DhcpBackend = 'isc' | 'kea';

/** `null` when it cannot be read: the REST API only changes it. */
export async function fetchDhcpBackend(): Promise<DhcpBackend | null> {
  const own = await optional<{ dhcpbackend?: unknown }>('/openui/dhcp/backend');
  return own?.dhcpbackend === 'isc' || own?.dhcpbackend === 'kea' ? own.dhcpbackend : null;
}

export const saveDhcpBackend = (dhcpbackend: DhcpBackend) =>
  patch('/services/dhcp_server/backend', { dhcpbackend }, { timeout: 120_000 });

// --- Service watchdog (package Service_Watchdog) ---

export interface Watchdog {
  id: number;
  name: string;
  description: string;
  notify: boolean;
}

export async function fetchWatchdogs(): Promise<{ data: Watchdog[] }> {
  return {
    data: (await list('/services/service_watchdogs')).map((raw) => ({
      id: Number(raw.id), name: text(raw.name), description: text(raw.description), notify: raw.notify === true,
    })),
  };
}

export function saveWatchdog({ name, notify }: { name: string; notify: boolean }, current?: Watchdog) {
  return current
    ? patch('/services/service_watchdog', { id: current.id, ...changedFields({ ...current }, { name, notify }) })
    : post('/services/service_watchdog', { name, notify });
}

export const deleteWatchdog = (item: Watchdog) => del('/services/service_watchdog', { params: { id: item.id } });
