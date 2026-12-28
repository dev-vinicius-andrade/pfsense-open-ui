import { get, post, patch, del } from '@/api/client';
import type { ApiResponse } from '@/api/types';
import { changedFields } from '@/api/wireDiff';

// --- DHCP Types ---

export interface DhcpServerConfig {
  interface: string;
  enable: boolean;
  range_from: string;
  range_to: string;
  default_lease_time: number;
  max_lease_time: number;
  gateway?: string;
  domain_name?: string;
  dns_servers?: string[];
  deny_unknown_clients: boolean;
  ignore_bootp: boolean;
}

export interface DhcpStaticMapping {
  /** Position in the list of its interface: every interface has its own 0, 1, 2... */
  id: number;
  mac_address: string;
  ip_address: string;
  hostname?: string;
  description?: string;
  interface: string;
}

export interface DhcpStaticMappingCreateInput {
  mac_address: string;
  ip_address: string;
  hostname?: string;
  description?: string;
  interface: string;
}

export interface DhcpAddressPool {
  id: number;
  range_from: string;
  range_to: string;
  interface: string;
  description?: string;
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
  hide_identity: boolean;
  hide_version: boolean;
  prefetch: boolean;
  prefetch_key: boolean;
  harden_glue: boolean;
  harden_dnssec_stripped: boolean;
  harden_below_nxdomain: boolean;
  harden_referral_path: boolean;
  aggressive_nsec: boolean;
  log_queries: boolean;
  cache_size: number;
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
  forwarder_type: 'forward' | 'stub';
}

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

export interface DnsForwarderSettings {
  enable: boolean;
  port: number;
  network_interfaces: string[];
  enable_dnssec: boolean;
  log_queries: boolean;
  strict_binding: boolean;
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

/** API: `id` is the interface, `defaultleasetime`, `maxleasetime`, `domain`, `dnsserver`, `ignorebootp`, `denyunknown`. */
export function normalizeDhcpServer(raw: Record<string, unknown>): DhcpServerConfig {
  return {
    interface: str(raw.interface ?? raw.id),
    enable: Boolean(raw.enable),
    range_from: str(raw.range_from),
    range_to: str(raw.range_to),
    default_lease_time: Number(raw.defaultleasetime ?? 0),
    max_lease_time: Number(raw.maxleasetime ?? 0),
    gateway: str(raw.gateway),
    domain_name: str(raw.domain),
    dns_servers: Array.isArray(raw.dnsserver) ? raw.dnsserver.map(String) : [],
    deny_unknown_clients: Boolean(raw.denyunknown),
    ignore_bootp: Boolean(raw.ignorebootp),
  };
}

/** The fields the DHCP form edits. */
export function toWireDhcpServer(config: Partial<DhcpServerConfig>): Record<string, unknown> {
  const wire: Record<string, unknown> = {};
  for (const key of ['enable', 'range_from', 'range_to'] as const) {
    if (config[key] !== undefined) wire[key] = config[key];
  }
  if (config.default_lease_time !== undefined) wire.defaultleasetime = config.default_lease_time || null;
  if (config.max_lease_time !== undefined) wire.maxleasetime = config.max_lease_time || null;
  return wire;
}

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
  const filled = Object.entries(toWireDhcpServer(config)).filter(([, value]) => value !== null && value !== '');
  return post<ApiResponse<DhcpServerConfig>>('/services/dhcp_server', { interface: iface, ...Object.fromEntries(filled) });
}

/** API: `mac`, `ipaddr`, `descr`; `parent_id` is the interface of the DHCP server. Optional values can be null. */
export function normalizeStaticMapping(raw: Record<string, unknown>): DhcpStaticMapping {
  return {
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
  return post<ApiResponse<DhcpStaticMapping>>('/services/dhcp_server/static_mapping', {
    parent_id: input.interface,
    ...toWireStaticMapping(input),
  });
}

/** The interface cannot change: it is part of the mapping's address (`parent_id` + `id`). */
export async function updateDhcpStaticMapping(
  mapping: DhcpStaticMapping,
  input: DhcpStaticMappingCreateInput,
): Promise<ApiResponse<DhcpStaticMapping>> {
  return patch<ApiResponse<DhcpStaticMapping>>('/services/dhcp_server/static_mapping', {
    parent_id: mapping.interface,
    id: mapping.id,
    ...changedFields(toWireStaticMapping(mapping), toWireStaticMapping(input)),
  });
}

export async function deleteDhcpStaticMapping(mapping: DhcpStaticMapping): Promise<ApiResponse<null>> {
  return del<ApiResponse<null>>('/services/dhcp_server/static_mapping', {
    params: { parent_id: mapping.interface, id: mapping.id },
  });
}

export async function fetchDhcpAddressPools(): Promise<ApiResponse<DhcpAddressPool[]>> {
  return get<ApiResponse<DhcpAddressPool[]>>('/services/dhcp_server/address_pools');
}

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

/** Real resolver settings: `active_interface`, `outgoing_interface`, `strictout`, `dnssec`, string `port`. */
export function normalizeDnsResolverSettings(raw: Record<string, unknown>): DnsResolverSettings {
  return {
    enable: Boolean(raw.enable),
    port: Number(raw.port ?? 53),
    network_interfaces: strs(raw.active_interface),
    outgoing_network_interfaces: strs(raw.outgoing_interface),
    strict_interface_binding: Boolean(raw.strictout),
    enable_dnssec: Boolean(raw.dnssec),
    hide_identity: false,
    hide_version: false,
    prefetch: false,
    prefetch_key: false,
    harden_glue: false,
    harden_dnssec_stripped: false,
    harden_below_nxdomain: false,
    harden_referral_path: false,
    aggressive_nsec: false,
    log_queries: false,
    cache_size: 0,
  };
}

export function toWireDnsResolverSettings(s: Partial<DnsResolverSettings>): Record<string, unknown> {
  const wire: Record<string, unknown> = {};
  if (s.enable !== undefined) wire.enable = s.enable;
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

export async function fetchDnsForwarderSettings(): Promise<ApiResponse<DnsForwarderSettings>> {
  try {
    return await get<ApiResponse<DnsForwarderSettings>>('/services/dns_forwarder/settings');
  } catch (error) {
    // pfSense REST API v2 has no DNS forwarder settings endpoint (only host overrides + apply).
    if ((error as { response?: { status?: number } }).response?.status === 404) {
      return {
        status: 'ok',
        data: { enable: false, port: 53, network_interfaces: [], enable_dnssec: false, log_queries: false, strict_binding: false },
      } as ApiResponse<DnsForwarderSettings>;
    }
    throw error;
  }
}

export async function updateDnsForwarderSettings(
  settings: Partial<DnsForwarderSettings>,
): Promise<ApiResponse<DnsForwarderSettings>> {
  try {
    return await patch<ApiResponse<DnsForwarderSettings>>('/services/dns_forwarder/settings', settings);
  } catch (error) {
    if ((error as { response?: { status?: number } }).response?.status === 404) {
      throw new Error('This pfSense REST API has no DNS forwarder settings endpoint; only host overrides can be changed here.');
    }
    throw error;
  }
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