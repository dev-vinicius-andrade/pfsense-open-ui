import { findId } from './resolveId';
import { get, post, patch, del } from '@/api/client';
import type { ApiResponse } from '@/api/types';

// --- Types ---

export interface User {
  username: string;
  password?: string;
  full_name: string;
  disabled: boolean;
  privileges: string[];
  /** Built-in accounts (`admin`) are `system`; they cannot be deleted. */
  scope: 'system' | 'user';
}

export interface UserGroup {
  name: string;
  description: string;
  members: string[];
  privileges: string[];
  scope: 'local' | 'remote' | 'system';
}

export interface Certificate {
  id: number;
  refid: string;
  descr: string;
  caref: string;
  crt: string;
  csr?: string;
  prv?: string;
  type: 'server' | 'user' | 'ca' | 'crl';
  issuer?: string;
  subject?: string;
  /** `YYYY-MM-DD HH:MM:SS`, read from the certificate by the API. */
  valid_from?: string | null;
  valid_until?: string | null;
  /** False when the firewall has no private key for it, so it cannot be exported with one. Unknown when not asked. */
  has_key?: boolean;
  serial?: string;
  purpose?: string;
}

export interface SystemHostname {
  hostname: string;
  domain: string;
}

export interface SystemTimezone {
  timezone: string;
}

export interface SystemDns {
  dns_servers: string[];
  dns_gateway_override: boolean;
  dns_allow_override: boolean;
}

/** What a signing request is made from (model `CertificateSigningRequest`); the firewall makes the key pair and keeps it. */
export type CertificateSigningRequestInput = {
  descr: string;
  type: 'server' | 'user';
  digest_alg: string;
  dn_commonname: string;
  dn_country?: string;
  dn_state?: string;
  dn_city?: string;
  dn_organization?: string;
  dn_organizationalunit?: string;
  dn_dns_sans: string[];
  dn_ip_sans: string[];
} & ({ keytype: 'RSA'; keylen: number } | { keytype: 'ECDSA'; ecname: string });

/** Model `Package`. */
export interface InstalledPackage {
  name: string;
  shortname: string;
  descr: string;
  installed_version: string;
  /** Null when the package is not in the repository of the firewall. */
  latest_version: string | null;
  update_available: boolean;
}

/** Model `AvailablePackage`; the firewall refreshes this list from the repository about once an hour. */
export interface AvailablePackage {
  name: string;
  shortname: string;
  descr: string;
  version: string;
  installed: boolean;
  /** `<name>-<version>` of what is installed along with it. */
  deps: string[];
}

export interface Tunable {
  name: string;
  value: string;
  description: string;
  type: 'loader' | 'sysctl';
}

export interface PingResult {
  source_address: string;
  destination_address: string;
  count: number;
  transmitted: number;
  received: number;
  percent_loss: number;
  min_rtt: number;
  avg_rtt: number;
  max_rtt: number;
  output: string;
}

export interface ArpEntry {
  ip_address: string;
  mac_address: string;
  interface: string;
  expires?: string;
  type: 'dynamic' | 'static' | 'permanent';
}


export interface FirmwareUpdateStatus {
  /** Missing when the API cannot tell. */
  update_available?: boolean;
  current_version: string;
  new_version?: string;
  release_date?: string;
  changelog?: string;
  size?: string;
}

export interface PrivilegeNode {
  id: string;
  label: string;
  children?: PrivilegeNode[];
}

// --- Query Keys ---

export const systemQueryKeys = {
  users: ['system', 'users'] as const,
  user: (username: string) => ['system', 'user', username] as const,
  userGroups: ['system', 'userGroups'] as const,
  userGroup: (name: string) => ['system', 'userGroup', name] as const,
  hostname: ['system', 'hostname'] as const,
  timezone: ['system', 'timezone'] as const,
  dns: ['system', 'dns'] as const,
  certificates: ['system', 'certificates'] as const,
  certificate: (refid: string) => ['system', 'certificate', refid] as const,
  version: ['system', 'version'] as const,
  packages: ['system', 'packages'] as const,
  availablePackages: ['system', 'availablePackages'] as const,
  tunables: ['system', 'tunables'] as const,
  tunable: (name: string) => ['system', 'tunable', name] as const,
  firmwareUpdate: ['system', 'firmwareUpdate'] as const,
  arpTable: ['system', 'arpTable'] as const,
  };

// --- User API Functions ---

const stringList = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);

/** API: `name`, `descr`, `priv` (null when empty), `scope`. Membership lives in the groups, not here. */
export function normalizeUser(raw: Record<string, unknown>): User {
  return {
    username: String(raw.name ?? ''),
    full_name: String(raw.descr ?? ''),
    disabled: Boolean(raw.disabled),
    privileges: stringList(raw.priv),
    scope: raw.scope === 'system' ? 'system' : 'user',
  };
}

export async function fetchUsers(): Promise<ApiResponse<User[]>> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/users');
  return { ...response, data: (response.data ?? []).map(normalizeUser) };
}

export async function fetchUser(username: string): Promise<ApiResponse<User>> {
  return get<ApiResponse<User>>('/user', { params: { username } });
}

const userMatch = (username: string) => (u: Record<string, unknown>) => u.name === username;

export function toWireUser(input: Partial<User>): Record<string, unknown> {
  const wire: Record<string, unknown> = {};
  if (input.username !== undefined) wire.name = input.username;
  if (input.password !== undefined) wire.password = input.password;
  if (input.full_name !== undefined) wire.descr = input.full_name;
  if (input.disabled !== undefined) wire.disabled = input.disabled;
  if (input.privileges !== undefined) wire.priv = input.privileges;
  return wire;
}

export async function createUser(input: Partial<User>): Promise<ApiResponse<User>> {
  return post<ApiResponse<User>>('/user', toWireUser(input));
}

export async function updateUser(username: string, input: Partial<User>): Promise<ApiResponse<User>> {
  const id = await findId('/users', userMatch(username));
  if (id === undefined) throw new Error(`User "${username}" no longer exists.`);
  const { username: _name, ...changes } = input;
  return patch<ApiResponse<User>>('/user', { ...toWireUser(changes), id });
}

async function removeUser(username: string): Promise<ApiResponse<null>> {
  const id = await findId('/users', userMatch(username));
  if (id === undefined) throw new Error(`User "${username}" no longer exists.`);
  return del<ApiResponse<null>>('/user', { params: { id } });
}

/** The API refuses to delete a group member (409), so the memberships are removed first, as pfSense's own page does. */
export async function deleteUser(username: string): Promise<ApiResponse<null>> {
  try {
    return await removeUser(username);
  } catch (error) {
    if ((error as { response?: { status?: number } }).response?.status !== 409) throw error;
    await setUserGroups(username, []);
    return removeUser(username);
  }
}

// --- User Group API Functions ---

/** API: `member` and `priv` (null when empty), `description`, `scope`. */
export function normalizeUserGroup(raw: Record<string, unknown>): UserGroup {
  return {
    name: String(raw.name ?? ''),
    description: String(raw.description ?? ''),
    members: stringList(raw.member),
    privileges: stringList(raw.priv),
    scope: raw.scope === 'remote' || raw.scope === 'system' ? raw.scope : 'local',
  };
}

export async function fetchUserGroups(): Promise<ApiResponse<UserGroup[]>> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/user/groups');
  return { ...response, data: (response.data ?? []).map(normalizeUserGroup) };
}

export async function fetchUserGroup(name: string): Promise<ApiResponse<UserGroup>> {
  return get<ApiResponse<UserGroup>>('/user/group', { params: { name } });
}

const groupMatch = (name: string) => (g: Record<string, unknown>) => g.name === name;

/** UI group -> API group (`member`, `priv`). The scope is left alone: `system` groups keep theirs. */
export function toWireUserGroup(input: Partial<UserGroup>): Record<string, unknown> {
  const wire: Record<string, unknown> = {};
  if (input.name !== undefined) wire.name = input.name;
  if (input.description !== undefined) wire.description = input.description;
  if (input.members !== undefined) wire.member = input.members;
  if (input.privileges !== undefined) wire.priv = input.privileges;
  return wire;
}

export async function createUserGroup(input: Partial<UserGroup>): Promise<ApiResponse<UserGroup>> {
  return post<ApiResponse<UserGroup>>('/user/group', toWireUserGroup(input));
}

export async function updateUserGroup(name: string, input: Partial<UserGroup>): Promise<ApiResponse<UserGroup>> {
  const id = await findId('/user/groups', groupMatch(name));
  if (id === undefined) throw new Error(`Group "${name}" no longer exists.`);
  return patch<ApiResponse<UserGroup>>('/user/group', { ...toWireUserGroup(input), id });
}

export async function deleteUserGroup(name: string): Promise<ApiResponse<null>> {
  const id = await findId('/user/groups', groupMatch(name));
  if (id === undefined) throw new Error(`Group "${name}" no longer exists.`);
  return del<ApiResponse<null>>('/user/group', { params: { id } });
}

/**
 * Makes `username` a member of exactly these groups, by changing the groups whose member list differs.
 * pfSense's `all` group holds every user by itself and is left alone.
 */
export async function setUserGroups(username: string, groupNames: string[]): Promise<void> {
  for (const group of (await fetchUserGroups()).data) {
    if (group.name === 'all') continue;
    const wanted = groupNames.includes(group.name);
    if (wanted === group.members.includes(username)) continue;
    const members = wanted ? [...group.members, username] : group.members.filter((m) => m !== username);
    await updateUserGroup(group.name, { members });
  }
}

// --- System Settings API Functions ---

export async function fetchHostname(): Promise<ApiResponse<SystemHostname>> {
  return get<ApiResponse<SystemHostname>>('/system/hostname');
}

export async function updateHostname(
  input: Partial<SystemHostname>,
): Promise<ApiResponse<SystemHostname>> {
  return patch<ApiResponse<SystemHostname>>('/system/hostname', input);
}

export async function fetchTimezone(): Promise<ApiResponse<SystemTimezone>> {
  return get<ApiResponse<SystemTimezone>>('/system/timezone');
}

export async function updateTimezone(
  input: Partial<SystemTimezone>,
): Promise<ApiResponse<SystemTimezone>> {
  return patch<ApiResponse<SystemTimezone>>('/system/timezone', input);
}

/**
 * Real API: `dnsserver` (array|null), `dnsallowoverride`, `dnslocalhost` ('local'|'remote').
 * UI: `dns_servers`, `dns_allow_override`, `dns_gateway_override` ("do not use the local DNS service").
 */
export function normalizeSystemDns(raw: Record<string, unknown>): SystemDns {
  return {
    dns_servers: Array.isArray(raw.dnsserver) ? raw.dnsserver.map(String) : [],
    dns_allow_override: Boolean(raw.dnsallowoverride),
    dns_gateway_override: raw.dnslocalhost === 'remote',
  };
}

export function toWireSystemDns(input: Partial<SystemDns>): Record<string, unknown> {
  const wire: Record<string, unknown> = { ...input };
  if (input.dns_servers !== undefined) wire.dnsserver = input.dns_servers.map((d) => d.trim()).filter(Boolean);
  if (input.dns_allow_override !== undefined) wire.dnsallowoverride = input.dns_allow_override;
  // Off is null, the default (local first, then the servers above). `local` would drop those servers.
  if (input.dns_gateway_override !== undefined) wire.dnslocalhost = input.dns_gateway_override ? 'remote' : null;
  return wire;
}

export async function fetchDns(): Promise<ApiResponse<SystemDns>> {
  const response = await get<ApiResponse<Record<string, unknown>>>('/system/dns');
  return { ...response, data: normalizeSystemDns(response.data ?? {}) };
}

export async function updateDns(input: Partial<SystemDns>): Promise<ApiResponse<SystemDns>> {
  return patch<ApiResponse<SystemDns>>('/system/dns', toWireSystemDns(input));
}

// --- Certificate API Functions ---

/** The API returns private keys when "expose sensitive fields" is on; they are dropped before anything can keep them. */
function withoutKey<T extends object>(certificate: T): Omit<T, 'prv'> {
  const { prv: _prv, ...rest } = certificate as T & { prv?: unknown };
  return rest;
}

export async function fetchCertificates(): Promise<ApiResponse<Certificate[]>> {
  const [response, keyed] = await Promise.all([
    get<ApiResponse<Certificate[]>>('/system/certificates'),
    // The key itself is hidden, but the list can be filtered by it. Without an answer, assume every key is there.
    get<ApiResponse<Certificate[]>>('/system/certificates', { params: { prv__contains: 'PRIVATE KEY' } }).catch(() => null),
  ]);
  const withKey = keyed && new Set((keyed.data ?? []).map((c) => c.refid));
  return {
    ...response,
    data: (response.data ?? []).map((c) => ({ ...withoutKey(c), has_key: withKey ? withKey.has(c.refid) : undefined })),
  };
}

/** Makes a key pair and a request on the firewall, and returns the request (PEM). The key stays there. */
export async function createCertificateSigningRequest(input: CertificateSigningRequestInput): Promise<string> {
  const response = await post<ApiResponse<{ csr?: string | null }>>('/system/certificate/signing_request', input);
  return response.data?.csr ?? '';
}

export async function fetchCertificate(refid: string): Promise<ApiResponse<Certificate>> {
  return get<ApiResponse<Certificate>>('/system/certificate', { params: { refid } });
}

export async function createCertificate(input: Partial<Certificate>): Promise<ApiResponse<Certificate>> {
  const response = await post<ApiResponse<Certificate>>('/system/certificate', input);
  return { ...response, data: withoutKey(response.data) };
}

export async function updateCertificate(
  refid: string,
  input: Partial<Certificate>,
): Promise<ApiResponse<Certificate>> {
  return patch<ApiResponse<Certificate>>('/system/certificate', { refid, ...input });
}

/** By API id; the endpoint does not take the `refid`. */
export async function deleteCertificate(id: number): Promise<ApiResponse<null>> {
  return del<ApiResponse<null>>('/system/certificate', { params: { id } });
}

// --- Firmware / Version API Functions ---

export async function fetchSystemVersion(): Promise<ApiResponse<{ version: string; build_date: string; platform: string; branch: string }>> {
  return get<ApiResponse<{ version: string; build_date: string; platform: string; branch: string }>>('/system/version');
}

export async function checkFirmwareUpdate(): Promise<ApiResponse<FirmwareUpdateStatus>> {
  try {
    return await get<ApiResponse<FirmwareUpdateStatus>>('/system/update');
  } catch (error) {
    // The real REST API only exposes POST /system/update (apply); there is no
    // "check" endpoint (GET answers 404/405). Say "unknown", never "no update".
    const status = (error as { response?: { status?: number } }).response?.status;
    if (status === 404 || status === 405) {
      return { status: 'ok', data: { current_version: '' } } as ApiResponse<FirmwareUpdateStatus>;
    }
    throw error;
  }
}

export async function applyFirmwareUpdate(): Promise<ApiResponse<{ message: string }>> {
  return post<ApiResponse<{ message: string }>>('/system/update');
}

// --- Packages API Functions ---

export async function fetchPackages(): Promise<ApiResponse<InstalledPackage[]>> {
  return get<ApiResponse<InstalledPackage[]>>('/system/packages');
}

export async function fetchAvailablePackages(): Promise<ApiResponse<AvailablePackage[]>> {
  return get<ApiResponse<AvailablePackage[]>>('/system/package/available');
}

/** The package that answers every request of this UI. The API itself would remove it without a question. */
export function isRestApiPackage(name: string): boolean {
  return /^(pfsense-pkg-)?restapi\b/i.test(name.trim());
}

/** A proxy gave up waiting, or the connection broke: the firewall may well still be working on it. */
function isUnanswered(error: unknown): boolean {
  const { isAxiosError, response } = error as { isAxiosError?: boolean; response?: { status?: number } };
  return response ? [502, 503, 504].includes(response.status ?? 0) : isAxiosError === true;
}

/**
 * Runs an install or a removal, which the API does while the request is open, and looks at the result:
 * pfSense does not report when its package manager fails, so an answer alone proves nothing.
 */
async function changePackage(name: string, run: () => Promise<unknown>, wantInstalled: boolean): Promise<void> {
  const task = wantInstalled ? 'installation' : 'removal';
  const unknown = (cause: unknown) =>
    new Error(
      `The firewall stopped answering, so it is not known how the ${task} of ${name} ended. It may still be running: refresh the list in a minute before trying again.`,
      { cause },
    );
  await run().catch((error: unknown) => {
    throw isUnanswered(error) ? unknown(error) : error;
  });
  const { data: packages } = await fetchPackages().catch((error: unknown) => {
    throw unknown(error);
  });
  if (packages.some((p) => p.name === name) !== wantInstalled) {
    throw new Error(`The ${task} of ${name} failed: the firewall ${wantInstalled ? 'does not list it as installed' : 'still lists it as installed'}, and the API gives no reason.`);
  }
}

export async function installPackage(name: string): Promise<void> {
  await changePackage(name, () => post('/system/package', { name }), true);
}

/** By name: the `id` is a list position, and the list takes seconds to load. */
export async function removePackage(name: string): Promise<void> {
  // A plural DELETE without a usable filter would remove everything.
  if (!name) throw new Error('No package was chosen.');
  if (isRestApiPackage(name)) throw new Error('This UI works through the REST API package, so it cannot remove it.');
  await changePackage(name, () => del('/system/packages', { params: { name } }), false);
}

// --- Tunables API Functions ---

/** Real API: `tunable`/`descr`, no `type`; mock API: `name`/`description`/`type`. */
export function normalizeTunable(raw: Record<string, unknown>): Tunable {
  const name = String(raw.name ?? raw.tunable ?? '');
  return {
    name,
    value: String(raw.value ?? ''),
    description: String(raw.description ?? raw.descr ?? ''),
    type: raw.type === 'loader' ? 'loader' : 'sysctl',
  };
}

export async function fetchTunables(): Promise<ApiResponse<Tunable[]>> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/system/tunables');
  return { ...response, data: (response.data ?? []).map(normalizeTunable) };
}

export async function fetchTunable(name: string): Promise<ApiResponse<Tunable>> {
  return get<ApiResponse<Tunable>>('/system/tunable', { params: { name } });
}

const tunableMatch = (name: string) => (t: Record<string, unknown>) => (t.tunable ?? t.name) === name;

export function toWireTunable(input: Partial<Tunable>): Record<string, unknown> {
  const wire: Record<string, unknown> = { ...input };
  if (input.name !== undefined) wire.tunable = input.name;
  if (input.description !== undefined) wire.descr = input.description;
  return wire;
}

export async function createTunable(input: Partial<Tunable>): Promise<ApiResponse<Tunable>> {
  return post<ApiResponse<Tunable>>('/system/tunable', toWireTunable(input));
}

export async function updateTunable(
  name: string,
  input: Partial<Tunable>,
): Promise<ApiResponse<Tunable>> {
  const id = await findId('/system/tunables', tunableMatch(name));
  if (id === undefined) return patch<ApiResponse<Tunable>>('/system/tunable', { name, ...input });
  const wire = toWireTunable(input);
  // The name is the key and not editable; the form's disabled field arrives as null/undefined.
  delete wire.name;
  delete wire.tunable;
  return patch<ApiResponse<Tunable>>('/system/tunable', { ...wire, id });
}

export async function deleteTunable(name: string): Promise<ApiResponse<null>> {
  const id = await findId('/system/tunables', tunableMatch(name));
  return del<ApiResponse<null>>('/system/tunable', { params: id === undefined ? { name } : { id } });
}

// --- Diagnostics API Functions ---

export async function runPing(host: string, count?: number): Promise<ApiResponse<PingResult>> {
  return post<ApiResponse<PingResult>>('/diagnostics/ping', { host, count });
}

export async function fetchArpTable(): Promise<ApiResponse<ArpEntry[]>> {
  return get<ApiResponse<ArpEntry[]>>('/diagnostics/arp_table');
}


export async function rebootSystem(): Promise<ApiResponse<{ message: string }>> {
  return post<ApiResponse<{ message: string }>>('/diagnostics/reboot');
}

export async function haltSystem(): Promise<ApiResponse<{ message: string }>> {
  return post<ApiResponse<{ message: string }>>('/diagnostics/halt_system');
}


export async function executeCommand(command: string): Promise<ApiResponse<{ output: string }>> {
  return post<ApiResponse<{ output: string }>>('/diagnostics/command_prompt', { command });
}