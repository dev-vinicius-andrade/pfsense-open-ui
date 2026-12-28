import { get, post, patch, del } from '@/api/client';
import type { ApiResponse } from '@/api/types';
import { changedFields } from '@/api/wireDiff';

// --- DHCP Types ---

/** What a server, a pool or a single device can hand to clients. */
export interface DhcpClientOptions {
  gateway?: string;
  domain_name?: string;
  domainsearchlist?: string[];
  dns_servers?: string[];
  winsserver?: string[];
  ntpserver?: string[];
  default_lease_time?: number;
  max_lease_time?: number;
}

/** Who gets an address from a server or pool. */
export interface DhcpAccessOptions {
  /** Empty serves any client; `enabled` any client with a static mapping; `class` only this interface's. */
  deny_unknown?: '' | 'enabled' | 'class';
  mac_allow?: string[];
  mac_deny?: string[];
  ignore_bootp?: boolean;
  ignoreclientuids?: boolean;
}

export interface DhcpServerConfig extends DhcpClientOptions, DhcpAccessOptions {
  interface: string;
  enable: boolean;
  range_from: string;
  range_to: string;
  default_lease_time: number;
  max_lease_time: number;
  deny_unknown: '' | 'enabled' | 'class';
  ignore_bootp: boolean;
  failover_peerip?: string;
  staticarp?: boolean;
  nonak?: boolean;
  disablepingcheck?: boolean;
  dhcpleaseinlocaltime?: boolean;
  statsgraph?: boolean;
  netboot?: boolean;
  nextserver?: string;
  filename?: string;
  filename32?: string;
  filename64?: string;
  filename32arm?: string;
  filename64arm?: string;
  uefihttpboot?: string;
  rootpath?: string;
}

// UI name and API name of the DHCP fields, by the kind of value.
const DHCP_STRINGS = [
  ['range_from'], ['range_to'], ['gateway'], ['domain_name', 'domain'], ['failover_peerip'], ['nextserver'],
  ['filename'], ['filename32'], ['filename64'], ['filename32arm'], ['filename64arm'], ['uefihttpboot'], ['rootpath'],
  ['cid'],
] as const;
const DHCP_LISTS = [
  ['dns_servers', 'dnsserver'], ['domainsearchlist'], ['mac_allow'], ['mac_deny'], ['winsserver'], ['ntpserver'],
] as const;
const DHCP_FLAGS = [
  ['enable'], ['ignore_bootp', 'ignorebootp'], ['staticarp'], ['ignoreclientuids'], ['nonak'], ['disablepingcheck'],
  ['dhcpleaseinlocaltime'], ['statsgraph'], ['netboot'], ['arp_table_static_entry'],
] as const;
const DHCP_SECONDS = [['default_lease_time', 'defaultleasetime'], ['max_lease_time', 'maxleasetime']] as const;

export interface DhcpStaticMapping extends DhcpClientOptions {
  /** Position in the list of its interface: every interface has its own 0, 1, 2... */
  id: number;
  mac_address: string;
  ip_address: string;
  hostname?: string;
  description?: string;
  interface: string;
  cid?: string;
  arp_table_static_entry?: boolean;
}

export interface DhcpStaticMappingCreateInput extends DhcpClientOptions {
  mac_address: string;
  ip_address: string;
  hostname?: string;
  description?: string;
  interface: string;
  cid?: string;
  arp_table_static_entry?: boolean;
}

export interface DhcpAddressPoolInput extends DhcpClientOptions, DhcpAccessOptions {
  range_from: string;
  range_to: string;
}

export interface DhcpAddressPool extends DhcpAddressPoolInput {
  /** Position among the pools of its interface. */
  id: number;
  interface: string;
}

export const DHCP_OPTION_TYPES = [
  'text', 'string', 'boolean', 'unsigned integer 8', 'unsigned integer 16', 'unsigned integer 32',
  'signed integer 8', 'signed integer 16', 'signed integer 32', 'ip-address',
] as const;

export interface DhcpCustomOptionInput {
  number: number;
  type: string;
  value: string;
}

export interface DhcpCustomOption extends DhcpCustomOptionInput {
  id: number;
  interface: string;
}

export interface DhcpLease {
  ip_address: string;
  mac_address: string;
  hostname?: string;
  /** Empty for a static entry. */
  starts: string;
  ends: string;
  status: 'active' | 'expired' | 'released' | 'static' | 'unknown';
  interface: string;
}

// --- DNS Resolver Types ---

export interface DnsResolverSettings {
  enable: boolean;
  port: number;
  network_interfaces: string[];
  outgoing_network_interfaces: string[];
  strict_interface_binding: boolean;
  enable_dnssec: boolean;
  forwarding: boolean;
  regdhcp: boolean;
  regdhcpstatic: boolean;
  regovpnclients: boolean;
  enablessl: boolean;
  /** Certificate refid; only meaningful with `enablessl`. */
  sslcertref: string;
  tlsport: string;
  system_domain_local_zone_type: string;
}

export interface DnsHostOverride {
  id: number;
  host: string;
  domain: string;
  /** The first address, the one the form edits. */
  ip_address: string;
  ip_addresses: string[];
  description?: string;
  aliases?: Array<{ host: string; domain: string; description?: string }>;
}

export interface DnsHostOverrideCreateInput {
  host: string;
  domain: string;
  ip_address: string;
  description?: string;
}

export interface DnsDomainOverride {
  id: number;
  domain: string;
  ip_address: string;
  description?: string;
  forward_tls_upstream: boolean;
  tls_hostname: string;
}

export type DnsDomainOverrideInput = Omit<DnsDomainOverride, 'id'>;

// --- NTP Types ---

export interface NtpTimeServer {
  id: number;
  server: string;
  prefer: boolean;
  min_poll: number;
  max_poll: number;
  ispool: boolean;
}

export interface NtpSettings {
  enable: boolean;
  orphan_mode: boolean;
  orphan_stratum: number;
  stats_graph: boolean;
  log_peer: boolean;
  log_sys: boolean;
  kiss_of_death: boolean;
  leap_second: boolean;
  interfaces: string[];
}

// --- SSH Types ---

/** What a login needs. `both` means the key and the password. */
export type SshAuthMethod = 'password_or_key' | 'key' | 'both';

export interface SshSettings {
  enable: boolean;
  port: number;
  root_login: boolean;
  auth_method: SshAuthMethod;
  permit_agent_forwarding: boolean;
  permit_tunnel: boolean;
  idle_timeout: number;
  login_grace_time: number;
  max_sessions: number;
  max_startups: string;
}

// --- Cron Job Types ---

export interface CronJob {
  id: number;
  minute: string;
  hour: string;
  mday: string;
  month: string;
  wday: string;
  command: string;
  who: string;
  description?: string;
}

export interface CronJobCreateInput {
  minute: string;
  hour: string;
  mday: string;
  month: string;
  wday: string;
  command: string;
  who: string;
  description?: string;
}

// --- DNS Forwarder Types ---

/** Services > DNS Forwarder, served by `companion/`; the field names are pfSense's own. */
export interface DnsForwarderSettings {
  enable: boolean;
  /** Empty is port 53. */
  port: string;
  /** Empty answers on all of them. */
  interface: string[];
  regdhcp: boolean;
  regdhcpstatic: boolean;
  dhcpfirst: boolean;
  no_system_dns: boolean;
  strict_order: boolean;
  domain_needed: boolean;
  no_private_reverse: boolean;
  strictbind: boolean;
  custom_options: string;
  /** False when the DHCP backend cannot register names (Kea). */
  dhcp_registration: boolean;
  /** Choices for `interface`, as `value|description`. */
  available_interfaces: string[];
}

export interface DnsForwarderHostOverride {
  id: number;
  host: string;
  domain: string;
  ip_address: string;
  description?: string;
}

export interface DnsForwarderHostOverrideCreateInput {
  host: string;
  domain: string;
  ip_address: string;
  description?: string;
}

// --- Query Keys ---

export const servicesQueryKeys = {
  dhcpServers: ['services', 'dhcpServers'] as const,
  dhcpServer: (iface: string) => ['services', 'dhcpServer', iface] as const,
  dhcpStaticMappings: ['services', 'dhcpStaticMappings'] as const,
  dhcpAddressPools: ['services', 'dhcpAddressPools'] as const,
  dhcpCustomOptions: ['services', 'dhcpCustomOptions'] as const,
  dhcpLeases: ['services', 'dhcpLeases'] as const,
  dnsResolverSettings: ['services', 'dnsResolverSettings'] as const,
  dnsHostOverrides: ['services', 'dnsHostOverrides'] as const,
  dnsDomainOverrides: ['services', 'dnsDomainOverrides'] as const,
  dnsForwarderSettings: ['services', 'dnsForwarderSettings'] as const,
  dnsForwarderHostOverrides: ['services', 'dnsForwarderHostOverrides'] as const,
  ntpSettings: ['services', 'ntpSettings'] as const,
  ntpTimeServers: ['services', 'ntpTimeServers'] as const,
  sshSettings: ['services', 'sshSettings'] as const,
  cronJobs: ['services', 'cronJobs'] as const,
};

/**
 * Retry policy for the services queries. A 4xx answer (no such endpoint or package, no permission,
 * a bad request) is the same on a second try, so it is shown at once; a network or server error is
 * retried once, as the app's default does.
 */
export function retryUnlessClientError(failureCount: number, error: unknown): boolean {
  const status = (error as { response?: { status?: number } } | null | undefined)?.response?.status;
  if (status !== undefined && status >= 400 && status < 500) return false;
  return failureCount < 1;
}

// --- DHCP Server API Functions ---

const str = (v: unknown) => (v === null || v === undefined ? '' : String(v));

/** The DHCP fields an object actually has, under their UI names. */
function readDhcp(raw: Record<string, unknown>): Record<string, unknown> {
  const fields: Record<string, unknown> = {};
  const list = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);
  for (const [name, wire = name] of DHCP_STRINGS) if (raw[wire] !== undefined) fields[name] = str(raw[wire]);
  for (const [name, wire = name] of DHCP_LISTS) if (raw[wire] !== undefined) fields[name] = list(raw[wire]);
  for (const [name, wire = name] of DHCP_FLAGS) if (raw[wire] !== undefined) fields[name] = Boolean(raw[wire]);
  for (const [name, wire] of DHCP_SECONDS) if (raw[wire] !== undefined) fields[name] = Number(raw[wire] ?? 0);
  if (raw.denyunknown !== undefined) fields.deny_unknown = str(raw.denyunknown);
  return fields;
}

/** Only the fields that are given. */
function writeDhcp(input: object): Record<string, unknown> {
  const given = input as Record<string, unknown>;
  const wire: Record<string, unknown> = {};
  for (const [name, key = name] of [...DHCP_STRINGS, ...DHCP_LISTS, ...DHCP_FLAGS]) {
    if (given[name] !== undefined) wire[key] = given[name];
  }
  for (const [name, key] of DHCP_SECONDS) if (given[name] !== undefined) wire[key] = given[name] || null;
  if (given.deny_unknown !== undefined) wire.denyunknown = given.deny_unknown || null;
  return wire;
}

/** A new object leaves empty values out, so pfSense's own defaults apply. */
const filled = (wire: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(wire).filter(([, v]) => v !== null && v !== '' && v !== false && !(Array.isArray(v) && v.length === 0)),
  );

/** API: `id` is the interface. */
export function normalizeDhcpServer(raw: Record<string, unknown>): DhcpServerConfig {
  return {
    enable: false,
    range_from: '',
    range_to: '',
    gateway: '',
    domain_name: '',
    dns_servers: [],
    default_lease_time: 0,
    max_lease_time: 0,
    deny_unknown: '',
    ignore_bootp: false,
    ...readDhcp(raw),
    interface: str(raw.interface ?? raw.id),
  };
}

export const toWireDhcpServer = (config: Partial<DhcpServerConfig>) => writeDhcp(config);

export async function fetchDhcpServers(): Promise<ApiResponse<DhcpServerConfig[]>> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/services/dhcp_servers');
  return { ...response, data: (response.data ?? []).map(normalizeDhcpServer) };
}

/** Updates one interface's DHCP server. Never PUT the list: that replaces the DHCP servers of every interface. */
export async function updateDhcpServer(
  id: string,
  config: Partial<DhcpServerConfig>,
): Promise<ApiResponse<DhcpServerConfig>> {
  return patch<ApiResponse<DhcpServerConfig>>('/services/dhcp_server', { id, ...toWireDhcpServer(config) });
}

/**
 * The first settings of an interface: the list only holds interfaces that have some, and a PATCH cannot add one.
 * Empty values are left out, so pfSense's own defaults apply.
 */
export async function createDhcpServer(
  iface: string,
  config: Partial<DhcpServerConfig>,
): Promise<ApiResponse<DhcpServerConfig>> {
  return post<ApiResponse<DhcpServerConfig>>('/services/dhcp_server', {
    interface: iface,
    ...filled(toWireDhcpServer(config)),
  });
}

/**
 * The API cannot leave the lease times of a pool or a mapping empty: it stores its own 7200 / 86400, which then
 * override the server's. So a blank time is sent as the server's time of that moment.
 */
async function withServerLeaseTimes(iface: string, wire: Record<string, unknown>, blank: string[]) {
  if (blank.length === 0) return wire;
  const server = (await fetchDhcpServers()).data.find((s) => s.interface === iface);
  const filledIn = { ...wire };
  for (const [name, key] of DHCP_SECONDS) if (blank.includes(key) && server?.[name]) filledIn[key] = server[name];
  return filledIn;
}

/** The lease times a new pool or mapping was not given. */
const blankOnCreate = (wire: Record<string, unknown>) => DHCP_SECONDS.map(([, key]) => key).filter((key) => !wire[key]);

/** The lease times an edit empties. */
const blankOnEdit = (changes: Record<string, unknown>) =>
  DHCP_SECONDS.map(([, key]) => key).filter((key) => changes[key] === null);

/** API: `mac`, `ipaddr`, `descr`; `parent_id` is the interface of the DHCP server. Optional values can be null. */
export function normalizeStaticMapping(raw: Record<string, unknown>): DhcpStaticMapping {
  return {
    ...readDhcp(raw),
    id: Number(raw.id),
    interface: str(raw.parent_id),
    mac_address: str(raw.mac),
    ip_address: str(raw.ipaddr),
    hostname: str(raw.hostname),
    description: str(raw.descr),
  };
}

export function toWireStaticMapping(input: DhcpStaticMappingCreateInput): Record<string, unknown> {
  return {
    ...writeDhcp(input),
    mac: input.mac_address,
    ipaddr: input.ip_address || null,
    hostname: input.hostname || null,
    descr: input.description ?? '',
  };
}

export async function fetchDhcpStaticMappings(): Promise<ApiResponse<DhcpStaticMapping[]>> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/services/dhcp_server/static_mappings');
  return { ...response, data: (response.data ?? []).map(normalizeStaticMapping) };
}

export async function createDhcpStaticMapping(
  input: DhcpStaticMappingCreateInput,
): Promise<ApiResponse<DhcpStaticMapping>> {
  const wire = toWireStaticMapping(input);
  const options = filled(writeDhcp(input));
  return post<ApiResponse<DhcpStaticMapping>>('/services/dhcp_server/static_mapping', {
    parent_id: input.interface,
    mac: wire.mac,
    ipaddr: wire.ipaddr,
    hostname: wire.hostname,
    descr: wire.descr,
    ...(await withServerLeaseTimes(input.interface, options, blankOnCreate(options))),
  });
}

/** The interface cannot change: it is part of the mapping's address (`parent_id` + `id`). */
export async function updateDhcpStaticMapping(
  mapping: DhcpStaticMapping,
  input: DhcpStaticMappingCreateInput,
): Promise<ApiResponse<DhcpStaticMapping>> {
  const changes = changedFields(toWireStaticMapping(mapping), toWireStaticMapping(input));
  return patch<ApiResponse<DhcpStaticMapping>>('/services/dhcp_server/static_mapping', {
    parent_id: mapping.interface,
    id: mapping.id,
    ...(await withServerLeaseTimes(mapping.interface, changes, blankOnEdit(changes))),
  });
}

export async function deleteDhcpStaticMapping(mapping: DhcpStaticMapping): Promise<ApiResponse<null>> {
  return del<ApiResponse<null>>('/services/dhcp_server/static_mapping', {
    params: { parent_id: mapping.interface, id: mapping.id },
  });
}

const POOL = '/services/dhcp_server/address_pool';
const OPTION = '/services/dhcp_server/custom_option';

export async function fetchDhcpAddressPools(): Promise<ApiResponse<DhcpAddressPool[]>> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>(`${POOL}s`);
  return {
    ...response,
    data: (response.data ?? []).map((raw) => ({
      range_from: '',
      range_to: '',
      ...readDhcp(raw),
      id: Number(raw.id),
      interface: str(raw.parent_id),
    })),
  };
}

/** Creates a pool, or with `current` changes only what differs. */
export async function saveDhcpAddressPool(iface: string, input: DhcpAddressPoolInput, current?: DhcpAddressPool) {
  if (current) {
    const changes = changedFields(writeDhcp(current), writeDhcp(input));
    return patch<ApiResponse<DhcpAddressPool>>(POOL, {
      parent_id: current.interface,
      id: current.id,
      ...(await withServerLeaseTimes(current.interface, changes, blankOnEdit(changes))),
    });
  }
  const options = filled(writeDhcp(input));
  return post<ApiResponse<DhcpAddressPool>>(POOL, {
    parent_id: iface,
    ...(await withServerLeaseTimes(iface, options, blankOnCreate(options))),
  });
}

export const deleteDhcpAddressPool = (pool: DhcpAddressPool) =>
  del<ApiResponse<null>>(POOL, { params: { parent_id: pool.interface, id: pool.id } });

export async function fetchDhcpCustomOptions(): Promise<ApiResponse<DhcpCustomOption[]>> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>(`${OPTION}s`);
  return {
    ...response,
    data: (response.data ?? []).map((raw) => ({
      id: Number(raw.id),
      interface: str(raw.parent_id),
      number: Number(raw.number),
      type: str(raw.type),
      value: str(raw.value),
    })),
  };
}

export function saveDhcpCustomOption(iface: string, input: DhcpCustomOptionInput, current?: DhcpCustomOption) {
  return current
    ? patch<ApiResponse<DhcpCustomOption>>(OPTION, { parent_id: current.interface, id: current.id, ...input })
    : post<ApiResponse<DhcpCustomOption>>(OPTION, { parent_id: iface, ...input });
}

export const deleteDhcpCustomOption = (option: DhcpCustomOption) =>
  del<ApiResponse<null>>(OPTION, { params: { parent_id: option.interface, id: option.id } });

export async function applyDhcpChanges(): Promise<ApiResponse<null>> {
  return post<ApiResponse<null>>('/services/dhcp_server/apply');
}

/** API: `ip`, `mac`, `if`, `active_status`; every field can be null (a static entry has no `starts` or `ends`). */
export function normalizeDhcpLease(raw: Record<string, unknown>): DhcpLease {
  const status = str(raw.active_status);
  const known = ['active', 'expired', 'released', 'static'];
  return {
    ip_address: str(raw.ip),
    mac_address: str(raw.mac),
    hostname: str(raw.hostname),
    starts: str(raw.starts),
    ends: str(raw.ends),
    status: (known.includes(status) ? status : 'unknown') as DhcpLease['status'],
    interface: str(raw.if),
  };
}

export async function fetchDhcpLeases(): Promise<ApiResponse<DhcpLease[]>> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/status/dhcp_server/leases');
  return { ...response, data: (response.data ?? []).map(normalizeDhcpLease) };
}

// --- DNS Resolver API Functions ---

const strs = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);

/** Real resolver settings: `active_interface`, `outgoing_interface`, `strictout`, `dnssec`, string ports. */
export function normalizeDnsResolverSettings(raw: Record<string, unknown>): DnsResolverSettings {
  return {
    enable: Boolean(raw.enable),
    port: Number(raw.port || 53),
    network_interfaces: strs(raw.active_interface),
    outgoing_network_interfaces: strs(raw.outgoing_interface),
    strict_interface_binding: Boolean(raw.strictout),
    enable_dnssec: Boolean(raw.dnssec),
    forwarding: Boolean(raw.forwarding),
    regdhcp: Boolean(raw.regdhcp),
    regdhcpstatic: Boolean(raw.regdhcpstatic),
    regovpnclients: Boolean(raw.regovpnclients),
    enablessl: Boolean(raw.enablessl),
    sslcertref: str(raw.sslcertref),
    tlsport: str(raw.tlsport),
    system_domain_local_zone_type: str(raw.system_domain_local_zone_type) || 'transparent',
  };
}

/** Settings whose UI name is the API name. */
const RESOLVER_SAME = [
  'enable', 'forwarding', 'regdhcp', 'regdhcpstatic', 'regovpnclients', 'enablessl', 'sslcertref', 'tlsport',
  'system_domain_local_zone_type',
] as const;

export function toWireDnsResolverSettings(s: Partial<DnsResolverSettings>): Record<string, unknown> {
  const wire: Record<string, unknown> = {};
  for (const name of RESOLVER_SAME) if (s[name] !== undefined) wire[name] = s[name];
  // Port fields are strings on the API; a number is refused.
  if (s.port !== undefined) wire.port = String(s.port);
  if (s.network_interfaces !== undefined) wire.active_interface = s.network_interfaces;
  if (s.outgoing_network_interfaces !== undefined) wire.outgoing_interface = s.outgoing_network_interfaces;
  if (s.strict_interface_binding !== undefined) wire.strictout = s.strict_interface_binding;
  if (s.enable_dnssec !== undefined) wire.dnssec = s.enable_dnssec;
  return wire;
}

export async function fetchDnsResolverSettings(): Promise<ApiResponse<DnsResolverSettings>> {
  const response = await get<ApiResponse<Record<string, unknown>>>('/services/dns_resolver/settings');
  return { ...response, data: normalizeDnsResolverSettings(response.data ?? {}) };
}

export async function updateDnsResolverSettings(
  settings: Partial<DnsResolverSettings>,
): Promise<ApiResponse<DnsResolverSettings>> {
  return patch<ApiResponse<DnsResolverSettings>>('/services/dns_resolver/settings', toWireDnsResolverSettings(settings));
}

/** API: `ip` is a list on the resolver and one string on the forwarder; `descr`. */
function normalizeHostOverride(raw: Record<string, unknown>) {
  const ips = (Array.isArray(raw.ip) ? raw.ip : [raw.ip]).map(str).filter(Boolean);
  return {
    id: Number(raw.id),
    host: str(raw.host),
    domain: str(raw.domain),
    ip_address: ips[0] ?? '',
    ip_addresses: ips,
    description: str(raw.descr),
  };
}

export function normalizeDnsHostOverride(raw: Record<string, unknown>): DnsHostOverride {
  return { ...normalizeHostOverride(raw), aliases: (raw.aliases ?? undefined) as DnsHostOverride['aliases'] };
}

export function normalizeForwarderHostOverride(raw: Record<string, unknown>): DnsForwarderHostOverride {
  const { ip_addresses: _all, ...override } = normalizeHostOverride(raw);
  return override;
}

/** `otherIps` are the addresses the form does not show; leaving them out would delete them. */
export function toWireDnsHostOverride(input: DnsHostOverrideCreateInput, otherIps: string[] = []): Record<string, unknown> {
  return { host: input.host, domain: input.domain, ip: [input.ip_address, ...otherIps], descr: input.description ?? '' };
}

export function toWireForwarderHostOverride(input: DnsForwarderHostOverrideCreateInput): Record<string, unknown> {
  return { host: input.host, domain: input.domain, ip: input.ip_address, descr: input.description ?? '' };
}

export async function fetchDnsHostOverrides(): Promise<ApiResponse<DnsHostOverride[]>> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/services/dns_resolver/host_overrides');
  return { ...response, data: (response.data ?? []).map(normalizeDnsHostOverride) };
}

export async function createDnsHostOverride(
  input: DnsHostOverrideCreateInput,
): Promise<ApiResponse<DnsHostOverride>> {
  return post<ApiResponse<DnsHostOverride>>('/services/dns_resolver/host_override', toWireDnsHostOverride(input));
}

export async function updateDnsHostOverride(
  override: DnsHostOverride,
  input: DnsHostOverrideCreateInput,
): Promise<ApiResponse<DnsHostOverride>> {
  const otherIps = override.ip_addresses.slice(1);
  return patch<ApiResponse<DnsHostOverride>>('/services/dns_resolver/host_override', {
    id: override.id,
    ...changedFields(toWireDnsHostOverride(override, otherIps), toWireDnsHostOverride(input, otherIps)),
  });
}

/** API: `ip` and `descr`. */
export function normalizeDnsDomainOverride(raw: Record<string, unknown>): DnsDomainOverride {
  return {
    id: Number(raw.id),
    domain: str(raw.domain),
    ip_address: str(raw.ip),
    description: str(raw.descr),
    forward_tls_upstream: Boolean(raw.forward_tls_upstream),
    tls_hostname: str(raw.tls_hostname),
  };
}

export const toWireDnsDomainOverride = (input: DnsDomainOverrideInput): Record<string, unknown> => ({
  domain: input.domain,
  ip: input.ip_address,
  descr: input.description ?? '',
  forward_tls_upstream: input.forward_tls_upstream,
  tls_hostname: input.tls_hostname,
});

const DOMAIN_OVERRIDE = '/services/dns_resolver/domain_override';

export async function fetchDnsDomainOverrides(): Promise<ApiResponse<DnsDomainOverride[]>> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>(`${DOMAIN_OVERRIDE}s`);
  return { ...response, data: (response.data ?? []).map(normalizeDnsDomainOverride) };
}

/** Creates an override, or with `current` changes only what differs. */
export function saveDnsDomainOverride(input: DnsDomainOverrideInput, current?: DnsDomainOverride) {
  return current
    ? patch<ApiResponse<DnsDomainOverride>>(DOMAIN_OVERRIDE, {
        id: current.id,
        ...changedFields(toWireDnsDomainOverride(current), toWireDnsDomainOverride(input)),
      })
    : post<ApiResponse<DnsDomainOverride>>(DOMAIN_OVERRIDE, toWireDnsDomainOverride(input));
}

export const deleteDnsDomainOverride = (override: DnsDomainOverride) =>
  del<ApiResponse<null>>(DOMAIN_OVERRIDE, { params: { id: override.id } });

export async function deleteDnsHostOverride(id: number): Promise<ApiResponse<null>> {
  return del<ApiResponse<null>>('/services/dns_resolver/host_override', { params: { id } });
}

export async function applyDnsResolverChanges(): Promise<ApiResponse<null>> {
  return post<ApiResponse<null>>('/services/dns_resolver/apply');
}

// --- NTP API Functions ---

/** Real NTP settings: `orphan`, `logpeer`, `logsys`, `statsgraph`, `leapsec`, `interface`. */
export function normalizeNtpSettings(raw: Record<string, unknown>): NtpSettings {
  if ('orphan_mode' in raw) return raw as unknown as NtpSettings;
  const orphan = Number(raw.orphan ?? 0);
  return {
    enable: Boolean(raw.enable),
    orphan_mode: orphan > 0,
    orphan_stratum: orphan,
    stats_graph: Boolean(raw.statsgraph),
    log_peer: Boolean(raw.logpeer),
    log_sys: Boolean(raw.logsys),
    kiss_of_death: false,
    leap_second: Boolean(raw.leapsec),
    interfaces: strs(raw.interface),
  };
}

export function toWireNtpSettings(s: Partial<NtpSettings>): Record<string, unknown> {
  const wire: Record<string, unknown> = { ...s };
  if (s.orphan_stratum !== undefined) wire.orphan = s.orphan_stratum;
  if (s.stats_graph !== undefined) wire.statsgraph = s.stats_graph;
  if (s.log_peer !== undefined) wire.logpeer = s.log_peer;
  if (s.log_sys !== undefined) wire.logsys = s.log_sys;
  if (s.interfaces !== undefined) wire.interface = s.interfaces;
  return wire;
}

export async function fetchNtpSettings(): Promise<ApiResponse<NtpSettings>> {
  const response = await get<ApiResponse<Record<string, unknown>>>('/services/ntp/settings');
  return { ...response, data: normalizeNtpSettings(response.data ?? {}) };
}

export async function updateNtpSettings(
  settings: Partial<NtpSettings>,
): Promise<ApiResponse<NtpSettings>> {
  return patch<ApiResponse<NtpSettings>>('/services/ntp/settings', toWireNtpSettings(settings));
}

export async function fetchNtpTimeServers(): Promise<ApiResponse<NtpTimeServer[]>> {
  return get<ApiResponse<NtpTimeServer[]>>('/services/ntp/time_servers');
}

// --- SSH API Functions ---

/** Real SSH settings: string `port`, `sshdkeyonly` (null|'enabled'|'both'), `sshdagentforwarding`. */
export function normalizeSshSettings(raw: Record<string, unknown>): SshSettings {
  return {
    enable: Boolean(raw.enable),
    port: Number(raw.port ?? 22),
    root_login: true,
    auth_method: raw.sshdkeyonly === 'enabled' ? 'key' : raw.sshdkeyonly === 'both' ? 'both' : 'password_or_key',
    permit_agent_forwarding: Boolean(raw.sshdagentforwarding),
    permit_tunnel: false,
    idle_timeout: 0,
    login_grace_time: 0,
    max_sessions: 0,
    max_startups: '',
  };
}

export function toWireSshSettings(s: Partial<SshSettings>): Record<string, unknown> {
  const wire: Record<string, unknown> = {};
  if (s.enable !== undefined) wire.enable = s.enable;
  if (s.port !== undefined) wire.port = String(s.port);
  if (s.permit_agent_forwarding !== undefined) wire.sshdagentforwarding = s.permit_agent_forwarding;
  if (s.auth_method !== undefined) {
    wire.sshdkeyonly = { password_or_key: null, key: 'enabled', both: 'both' }[s.auth_method];
  }
  return wire;
}

export async function fetchSshSettings(): Promise<ApiResponse<SshSettings>> {
  const response = await get<ApiResponse<Record<string, unknown>>>('/services/ssh');
  return { ...response, data: normalizeSshSettings(response.data ?? {}) };
}

export async function updateSshSettings(
  settings: Partial<SshSettings>,
): Promise<ApiResponse<SshSettings>> {
  return patch<ApiResponse<SshSettings>>('/services/ssh', toWireSshSettings(settings));
}

// --- Cron Jobs API Functions ---

export async function fetchCronJobs(): Promise<ApiResponse<CronJob[]>> {
  return get<ApiResponse<CronJob[]>>('/services/cron/jobs');
}

export async function fetchCronJob(id: number): Promise<ApiResponse<CronJob>> {
  return get<ApiResponse<CronJob>>('/services/cron/job', { params: { id } });
}

export async function createCronJob(input: CronJobCreateInput): Promise<ApiResponse<CronJob>> {
  return post<ApiResponse<CronJob>>('/services/cron/job', input);
}

export async function updateCronJob(
  id: number,
  input: Partial<CronJobCreateInput>,
): Promise<ApiResponse<CronJob>> {
  return patch<ApiResponse<CronJob>>('/services/cron/job', { id, ...input });
}

export async function deleteCronJob(id: number): Promise<ApiResponse<null>> {
  return del<ApiResponse<null>>('/services/cron/job', { params: { id } });
}

// --- DNS Forwarder API Functions ---

const FORWARDER = '/openui/dns_forwarder';

export async function fetchDnsForwarderSettings(): Promise<ApiResponse<DnsForwarderSettings>> {
  return get<ApiResponse<DnsForwarderSettings>>(FORWARDER);
}

export async function updateDnsForwarderSettings(
  settings: Partial<DnsForwarderSettings>,
): Promise<ApiResponse<DnsForwarderSettings>> {
  return patch<ApiResponse<DnsForwarderSettings>>(FORWARDER, settings);
}

export async function fetchDnsForwarderHostOverrides(): Promise<ApiResponse<DnsForwarderHostOverride[]>> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/services/dns_forwarder/host_overrides');
  return { ...response, data: (response.data ?? []).map(normalizeForwarderHostOverride) };
}

export async function createDnsForwarderHostOverride(
  input: DnsForwarderHostOverrideCreateInput,
): Promise<ApiResponse<DnsForwarderHostOverride>> {
  return post<ApiResponse<DnsForwarderHostOverride>>('/services/dns_forwarder/host_override', toWireForwarderHostOverride(input));
}

export async function updateDnsForwarderHostOverride(
  override: DnsForwarderHostOverride,
  input: DnsForwarderHostOverrideCreateInput,
): Promise<ApiResponse<DnsForwarderHostOverride>> {
  return patch<ApiResponse<DnsForwarderHostOverride>>('/services/dns_forwarder/host_override', {
    id: override.id,
    ...changedFields(toWireForwarderHostOverride(override), toWireForwarderHostOverride(input)),
  });
}

export async function deleteDnsForwarderHostOverride(id: number): Promise<ApiResponse<null>> {
  return del<ApiResponse<null>>('/services/dns_forwarder/host_override', { params: { id } });
}

export async function applyDnsForwarderChanges(): Promise<ApiResponse<null>> {
  return post<ApiResponse<null>>('/services/dns_forwarder/apply');
}