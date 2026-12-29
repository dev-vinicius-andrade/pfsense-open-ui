import { get, post, patch, del } from '../client';
import type { ApiResponse } from '../types';
import { changedFields } from '../wireDiff';

// --- Types ---

/** `ppp`, `pppoe`, `pptp` and `l2tp` are read-only: the API reports them as `none` and cannot write them. */
export type Ipv4ConfigType = 'none' | 'static' | 'dhcp' | PppType;
export type PppType = 'ppp' | 'pppoe' | 'pptp' | 'l2tp';
export type Ipv6ConfigType = 'none' | 'static' | 'slaac' | 'dhcp6' | '6rd' | '6to4' | 'track6';
export type InterfaceStatus = 'up' | 'down' | 'no carrier' | 'unknown';

export interface InterfaceConfig {
  id: string;
  if: string;
  descr: string;
  enable: boolean;
  ipv4_type: Ipv4ConfigType;
  ipv4_address?: string;
  ipv4_subnet?: number;
  ipv4_gateway?: string;
  ipv6_type: Ipv6ConfigType;
  ipv6_address?: string;
  ipv6_subnet?: number;
  ipv6_gateway?: string;
  track6_interface?: string;
  track6_prefix_id_hex?: string;
  /** 6rd only: the ISP's IPv6 prefix, its IPv4 border relay and how many IPv4 bits the prefix leaves out. */
  prefix_6rd?: string;
  gateway_6rd?: string;
  prefix_6rd_v4plen?: number;
  mtu?: number;
  mss?: number;
  speed_duplex?: string;
  /** The address in use. */
  macaddr?: string;
  /** The override from the config; empty when the hardware address is used. */
  spoofmac?: string;
  blockpriv: boolean;
  blockbogons: boolean;
  /** The stock GUI's advanced DHCP client options are filled in. Whether they are switched on cannot be read. */
  has_advanced_dhcp?: boolean;
  status?: InterfaceStatus;
}

export interface AvailableInterface {
  /** The device name (`em0`, `em0.10`, `lagg0`). */
  port: string;
  /** Only physical ports have one. */
  macaddr?: string;
  /** The interface it is assigned to (`wan`). */
  inUseBy?: string;
}

export interface Vlan {
  /** Array index on the real API (`id` addresses the singular endpoint). */
  id: string;
  if: string;
  tag: number;
  pcp?: number;
  descr?: string;
}

export type VlanInput = Omit<Vlan, 'id'>;

export interface Bridge {
  id: string;
  members: string[];
  descr?: string;
  /** Real API holds the interfaces STP runs on (`stp: string[]`); the UI treats it as on/off for all members. */
  stp?: boolean;
  maxaddr?: number;
  timeout?: number;
}

export type BridgeInput = Omit<Bridge, 'id'>;

// LAGGs, GRE tunnels and interface groups: field names and defaults are the ones of the package models
// `InterfaceLAGG`, `InterfaceGRE` and `InterfaceGroup` (pfSense-pkg-RESTAPI 2.11.1). Every write is live at once.

export type LaggProtocol = 'lacp' | 'failover' | 'loadbalance' | 'roundrobin' | 'none';
export type LaggHash = 'l2' | 'l3' | 'l4' | 'l2,l3' | 'l2,l4' | 'l3,l4' | 'l2,l3,l4';

export interface Lagg {
  /** Position in the list; shifts when another one is deleted. */
  id: string;
  /** The device (`lagg0`), named by the firewall. */
  laggif: string;
  /** Physical ports (`em4`), not interface ids. */
  members: string[];
  proto: LaggProtocol;
  descr?: string;
  /** LACP only. */
  lacptimeout?: 'fast' | 'slow';
  /** LACP and load balancing only. */
  lagghash?: LaggHash;
  /** Failover only: a member, or `auto`. */
  failovermaster?: string;
}

export type LaggInput = Omit<Lagg, 'id' | 'laggif'>;

export interface Gre {
  /** Position in the list; shifts when another one is deleted. */
  id: string;
  /** The device (`gre0`), named by the firewall. */
  greif: string;
  /** The interface whose address is the local end. */
  if: string;
  remote_addr: string;
  /** Each address family is set together or not at all. */
  tunnel_local_addr?: string;
  tunnel_remote_addr?: string;
  tunnel_remote_net?: number;
  tunnel_local_addr6?: string;
  tunnel_remote_addr6?: string;
  tunnel_remote_net6?: number;
  add_static_route: boolean;
  descr?: string;
}

export type GreInput = Omit<Gre, 'id' | 'greif'>;

export interface InterfaceGroup {
  /** Position in the list; shifts when another one is deleted. */
  id: string;
  /** Cannot be changed after creation. */
  ifname: string;
  /** Interface ids (`lan`). */
  members: string[];
  descr?: string;
}

export type InterfaceGroupInput = Omit<InterfaceGroup, 'id'>;

// --- Interfaces ---

const PPP_TYPE = /^(pppoe|pptp|l2tp|ppp)\d*$/;

export function isPppInterface(iface: Pick<InterfaceConfig, 'ipv4_type'>): boolean {
  return PPP_TYPE.test(iface.ipv4_type);
}

/** `adv_dhcp_pt_values` is not here: the stock GUI fills it in on every save. */
const ADVANCED_DHCP_FIELDS = [
  'adv_dhcp_pt_timeout', 'adv_dhcp_pt_retry', 'adv_dhcp_pt_select_timeout', 'adv_dhcp_pt_reboot',
  'adv_dhcp_pt_backoff_cutoff', 'adv_dhcp_pt_initial_interval', 'adv_dhcp_send_options', 'adv_dhcp_request_options',
  'adv_dhcp_required_options', 'adv_dhcp_option_modifiers', 'adv_dhcp_config_file_override_path',
];

const IPV6_TYPES: Ipv6ConfigType[] = ['none', 'static', 'slaac', 'dhcp6', '6rd', '6to4', 'track6'];

interface LiveInterface {
  status?: string;
  macaddr?: string;
  ipaddr?: string;
  subnet?: string;
  ipaddrv6?: string;
  subnetv6?: string;
}

function cidr(mask: unknown): number | undefined {
  if (typeof mask === 'number') return mask;
  if (typeof mask !== 'string' || mask === '') return undefined;
  if (/^\d+$/.test(mask)) return Number(mask);
  const bits = mask.split('.').reduce((n, o) => n + (Number(o) >>> 0).toString(2).replace(/0/g, '').length, 0);
  return mask.includes('.') ? bits : undefined;
}

/** The API calls a static IPv6 address `staticv6`. */
const ipv6TypeFromWire = (type: unknown) => (type === 'staticv6' ? 'static' : String(type ?? 'none')) as Ipv6ConfigType;
const ipv6TypeToWire = (type: Ipv6ConfigType) => (type === 'static' ? 'staticv6' : type);

function ipv4TypeFromWire(raw: Record<string, unknown>): Ipv4ConfigType {
  if (raw.typev4 === 'static' || raw.typev4 === 'dhcp') return raw.typev4;
  // PPP links are reported as `none`; the type is still in `ipaddr` or in the port name (`pppoe0`).
  const ppp = PPP_TYPE.exec(String(raw.ipaddr ?? '')) ?? PPP_TYPE.exec(String(raw.if ?? ''));
  return ppp ? (ppp[1] as PppType) : 'none';
}

/**
 * `GET /interfaces`: `typev4`, `ipaddr` (an address, or the type name), `subnet`, `typev6`, `ipaddrv6`, `spoofmac`,
 * nullable `mtu`/`mss`, no status.
 * `live` is the matching `/status/interfaces` row, used for the status and the leased address.
 */
export function normalizeInterfaceConfig(raw: Record<string, unknown>, live?: LiveInterface): InterfaceConfig {
  const num = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && v !== '' ? Number(v) : undefined);
  const text = (v: unknown) => (v ? String(v) : undefined);
  const t4 = ipv4TypeFromWire(raw);
  const t6 = ipv6TypeFromWire(raw.typev6);
  const status = String(live?.status ?? 'unknown');
  return {
    id: String(raw.id ?? ''),
    if: String(raw.if ?? ''),
    descr: String(raw.descr ?? raw.id ?? ''),
    enable: Boolean(raw.enable),
    ipv4_type: t4,
    ipv4_address: t4 === 'static' ? text(raw.ipaddr) : text(live?.ipaddr),
    ipv4_subnet: (t4 === 'static' ? num(raw.subnet) : undefined) ?? cidr(live?.subnet),
    ipv4_gateway: text(raw.gateway),
    ipv6_type: IPV6_TYPES.includes(t6) ? t6 : 'none',
    ipv6_address: t6 === 'static' ? text(raw.ipaddrv6) : text(live?.ipaddrv6),
    ipv6_subnet: (t6 === 'static' ? num(raw.subnetv6) : undefined) ?? cidr(live?.subnetv6),
    ipv6_gateway: text(raw.gatewayv6),
    track6_interface: text(raw.track6_interface),
    track6_prefix_id_hex: text(raw.track6_prefix_id_hex),
    prefix_6rd: text(raw.prefix_6rd),
    gateway_6rd: text(raw.gateway_6rd),
    prefix_6rd_v4plen: num(raw.prefix_6rd_v4plen),
    mtu: num(raw.mtu),
    mss: num(raw.mss),
    speed_duplex: text(raw.media),
    macaddr: text(live?.macaddr) ?? text(raw.spoofmac),
    spoofmac: text(raw.spoofmac),
    blockpriv: Boolean(raw.blockpriv),
    blockbogons: Boolean(raw.blockbogons),
    has_advanced_dhcp: ADVANCED_DHCP_FIELDS.some((name) => raw[name] != null && raw[name] !== ''),
    status: (['up', 'down', 'no carrier'].includes(status) ? status : 'unknown') as InterfaceStatus,
  };
}

export async function fetchInterfaces(): Promise<InterfaceConfig[]> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/interfaces');
  let live: Record<string, LiveInterface> = {};
  try {
    const status = await get<ApiResponse<Record<string, unknown>[]>>('/status/interfaces');
    live = Object.fromEntries(
      (status.data ?? []).map((s) => [String(s.name ?? s.id), s as unknown as LiveInterface]),
    );
  } catch {
    // Status is optional enrichment; the config list alone is still useful.
  }
  return (response.data ?? []).map((raw) => normalizeInterfaceConfig(raw, live[String(raw.id)]));
}

export type UpdateInterfacePayload = Omit<InterfaceConfig, 'id' | 'if' | 'macaddr' | 'has_advanced_dhcp' | 'status'>;

export interface SaveLosses {
  /** Settings that are there and would be deleted. `updateInterface` refuses such a save. */
  certain: string[];
  /** Settings the API does not show, so the UI cannot tell whether there is anything to lose. */
  possible: string[];
}

/**
 * What a save would delete although nobody asked for it. Whatever a PATCH holds, the package (2.11.1) writes the
 * whole interface again from the fields it knows (`update_strategy = 'replace'` in `NetworkInterface.inc`). Fields it
 * does not know are gone. So are the on/off fields that depend on the address type: they are read before the type is
 * worked out, come out as null and are written as "off", and the options behind them go too. They cannot be sent
 * along, because GET gives null for them as well. Changing the address type drops the old type's settings anyway,
 * like in the stock GUI. PPP links are refused before this, see `isPppInterface`.
 */
export function settingsLostOnSave(
  iface: InterfaceConfig,
  next: Pick<UpdateInterfacePayload, 'ipv4_type' | 'ipv6_type'>,
  /** Saving through `openui/interface/options`, which keeps the DHCP, DHCPv6 and prefix ID settings. */
  withOptions = false,
): SaveLosses {
  const keeps4 = (type: Ipv4ConfigType) => iface.ipv4_type === type && next.ipv4_type === type;
  const keeps6 = (type: Ipv6ConfigType) => iface.ipv6_type === type && next.ipv6_type === type;
  const certain: string[] = [];
  const possible: string[] = [];
  if (withOptions) {
    if (/_wlan\d+$/.test(iface.if)) certain.push('wireless settings');
    return { certain, possible };
  }
  if (keeps4('dhcp') && iface.has_advanced_dhcp) certain.push('advanced DHCP client options');
  // pfSense keeps the ID in `track6-prefix-id`, the package reads and writes `track6-prefix-id--hex`.
  if (keeps6('track6')) certain.push('IPv6 prefix ID (without it the interface gets no IPv6 prefix)');
  if (/_wlan\d+$/.test(iface.if)) certain.push('wireless settings');
  if (keeps4('dhcp') && /\.\d+$/.test(iface.if)) possible.push('DHCP VLAN priority');
  if (keeps6('dhcp6')) {
    possible.push(
      'DHCPv6 "Request only an IPv6 prefix", "Send IPv6 prefix hint", "Do not wait for a RA", "Use IPv4 connectivity as parent interface", VLAN priority, and the advanced and override options',
    );
  }
  return { certain, possible };
}

/**
 * Wire form of everything the edit form shows. Fields that do not belong to the chosen address type are left out;
 * the API wants the type name again in `ipaddr`/`ipaddrv6` when there is no address.
 */
export function toWireInterface(p: UpdateInterfacePayload): Record<string, unknown> {
  const wire: Record<string, unknown> = {
    descr: p.descr,
    enable: p.enable,
    spoofmac: p.spoofmac || '',
    mtu: p.mtu ?? null,
    mss: p.mss ?? null,
    media: p.speed_duplex || '',
    blockpriv: p.blockpriv,
    blockbogons: p.blockbogons,
    typev4: p.ipv4_type,
    typev6: ipv6TypeToWire(p.ipv6_type),
  };
  if (p.ipv4_type === 'dhcp') wire.ipaddr = 'dhcp';
  if (p.ipv4_type === 'static') {
    Object.assign(wire, { ipaddr: p.ipv4_address, subnet: p.ipv4_subnet, gateway: p.ipv4_gateway || null });
  }
  if (p.ipv6_type === 'static') {
    Object.assign(wire, { ipaddrv6: p.ipv6_address, subnetv6: p.ipv6_subnet, gatewayv6: p.ipv6_gateway || null });
  } else if (p.ipv6_type !== 'none') {
    wire.ipaddrv6 = p.ipv6_type;
  }
  if (p.ipv6_type === '6rd') {
    Object.assign(wire, {
      prefix_6rd: p.prefix_6rd,
      gateway_6rd: p.gateway_6rd,
      prefix_6rd_v4plen: p.prefix_6rd_v4plen ?? 0,
    });
  }
  if (p.ipv6_type === 'track6') {
    Object.assign(wire, { track6_interface: p.track6_interface, track6_prefix_id_hex: p.track6_prefix_id_hex || '0' });
  }
  return wire;
}

/** Sends only what changed. The package still rewrites the rest, see `settingsLostOnSave`. */
export async function updateInterface(iface: InterfaceConfig, payload: UpdateInterfacePayload): Promise<void> {
  if (isPppInterface(iface)) throw new Error('This pfSense REST API cannot edit PPP interfaces.');
  const { certain } = settingsLostOnSave(iface, payload);
  if (certain.length > 0) throw new Error(`Not saved: the pfSense REST API would delete these settings: ${certain.join('; ')}.`);
  await patch('/interface', { id: iface.id, ...interfaceChanges(iface, payload) });
}

/** The changed settings, as the API's interface model takes them. */
export function interfaceChanges(iface: InterfaceConfig, payload: UpdateInterfacePayload): Record<string, unknown> {
  return changedFields(toWireInterface(iface), toWireInterface(payload));
}

/**
 * Assigns a port that carries no interface yet and returns the new interface id. The firewall names it (`lan` when
 * there is none, else `optN`). Empty settings are left out, the model has defaults for them.
 */
export async function createInterface(port: string, payload: UpdateInterfacePayload): Promise<string> {
  const response = await post<ApiResponse<{ id?: string }>>('/interface', newInterfaceWire(port, payload));
  return String(response.data?.id ?? '');
}

/** The body of a new interface. */
export function newInterfaceWire(port: string, payload: UpdateInterfacePayload): Record<string, unknown> {
  const wire = Object.entries(toWireInterface(payload)).filter(([, value]) => value !== null && value !== '' && value !== undefined);
  return { if: port, ...Object.fromEntries(wire) };
}

export async function deleteInterface(id: string): Promise<void> {
  await del('/interface', { params: { id } });
}

// --- Available Interfaces ---

export async function fetchAvailableInterfaces(): Promise<AvailableInterface[]> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/interface/available_interfaces');
  return (response.data ?? []).map((raw) => ({
    port: String(raw.if ?? ''),
    macaddr: toStr(raw.mac),
    inUseBy: toStr(raw.in_use_by),
  }));
}

// --- VLANs ---

const toNum = (v: unknown): number | undefined =>
  typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v)) ? Number(v) : undefined;
const toStr = (v: unknown): string | undefined => (typeof v === 'string' && v !== '' ? v : undefined);

/** Real API: `{ id, if, tag, pcp (nullable), descr, vlanif }`; mock may send string ids. */
export function normalizeVlan(raw: Record<string, unknown>): Vlan {
  return {
    id: String(raw.id ?? ''),
    if: String(raw.if ?? ''),
    tag: toNum(raw.tag) ?? 0,
    pcp: toNum(raw.pcp),
    descr: toStr(raw.descr),
  };
}

/** Optional empty strings and an unset priority must be omitted or the API rejects them. */
export function toWireVlan(v: VlanInput): Record<string, unknown> {
  const wire: Record<string, unknown> = { if: v.if, tag: v.tag };
  if (v.pcp !== undefined && !Number.isNaN(v.pcp)) wire.pcp = v.pcp;
  if (v.descr) wire.descr = v.descr;
  return wire;
}

export async function fetchVlans(): Promise<Vlan[]> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/interface/vlans');
  return (response.data ?? []).map(normalizeVlan);
}

export async function createVlan(v: VlanInput): Promise<void> {
  await post('/interface/vlan', toWireVlan(v));
}

export async function updateVlan(id: string, v: VlanInput): Promise<void> {
  const wire = toWireVlan(v);
  // Clearing the optional fields on edit needs explicit nulls (omitted keys keep their old value on PATCH).
  if (wire.pcp === undefined) wire.pcp = null;
  if (wire.descr === undefined) wire.descr = '';
  await patch('/interface/vlan', { id: Number(id), ...wire });
}

export async function deleteVlan(id: string): Promise<void> {
  await del('/interface/vlan', { params: { id: Number(id) } });
}

// --- Bridges ---

/** Real API: `stp` is the list of member interfaces running STP (empty/absent = off). */
export function normalizeBridge(raw: Record<string, unknown>): Bridge {
  const members = Array.isArray(raw.members) ? raw.members.map(String) : [];
  const stp = Array.isArray(raw.stp) ? raw.stp.length > 0 : Boolean(raw.stp);
  return {
    id: String(raw.id ?? ''),
    members,
    descr: toStr(raw.descr),
    stp,
    maxaddr: toNum(raw.maxaddr),
    timeout: toNum(raw.timeout),
  };
}

export function toWireBridge(b: BridgeInput): Record<string, unknown> {
  const wire: Record<string, unknown> = { members: b.members, stp: b.stp ? b.members : [] };
  if (b.descr) wire.descr = b.descr;
  if (b.maxaddr !== undefined && !Number.isNaN(b.maxaddr)) wire.maxaddr = b.maxaddr;
  if (b.timeout !== undefined && !Number.isNaN(b.timeout)) wire.timeout = b.timeout;
  return wire;
}

export async function fetchBridges(): Promise<Bridge[]> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/interface/bridges');
  return (response.data ?? []).map(normalizeBridge);
}

export async function createBridge(b: BridgeInput): Promise<void> {
  await post('/interface/bridge', toWireBridge(b));
}

export async function updateBridge(id: string, b: BridgeInput): Promise<void> {
  const wire = toWireBridge(b);
  if (wire.descr === undefined) wire.descr = '';
  await patch('/interface/bridge', { id: Number(id), ...wire });
}

export async function deleteBridge(id: string): Promise<void> {
  await del('/interface/bridge', { params: { id: Number(id) } });
}

// --- LAGGs ---

const toList = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : []);

export function normalizeLagg(raw: Record<string, unknown>): Lagg {
  return {
    id: String(raw.id ?? ''),
    laggif: String(raw.laggif ?? ''),
    members: toList(raw.members),
    proto: String(raw.proto ?? 'none') as LaggProtocol,
    descr: toStr(raw.descr),
    lacptimeout: toStr(raw.lacptimeout) as Lagg['lacptimeout'],
    lagghash: toStr(raw.lagghash) as LaggHash | undefined,
    failovermaster: toStr(raw.failovermaster),
  };
}

/** Only the settings of the chosen protocol; the API drops the others without a word. */
export function toWireLagg(l: LaggInput): Record<string, unknown> {
  const wire: Record<string, unknown> = { members: l.members, proto: l.proto, descr: l.descr ?? '' };
  if (l.proto === 'lacp') wire.lacptimeout = l.lacptimeout ?? 'slow';
  if (l.proto === 'lacp' || l.proto === 'loadbalance') wire.lagghash = l.lagghash ?? 'l2,l3,l4';
  if (l.proto === 'failover') wire.failovermaster = l.failovermaster ?? 'auto';
  return wire;
}

export async function fetchLaggs(): Promise<Lagg[]> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/interface/laggs');
  return (response.data ?? []).map(normalizeLagg);
}

export async function createLagg(l: LaggInput): Promise<void> {
  await post('/interface/lagg', toWireLagg(l));
}

export async function updateLagg(id: string, l: LaggInput): Promise<void> {
  await patch('/interface/lagg', { id: Number(id), ...toWireLagg(l) });
}

export async function deleteLagg(id: string): Promise<void> {
  await del('/interface/lagg', { params: { id: Number(id) } });
}

// --- GRE Tunnels ---

export function normalizeGre(raw: Record<string, unknown>): Gre {
  return {
    id: String(raw.id ?? ''),
    greif: String(raw.greif ?? ''),
    if: String(raw.if ?? ''),
    remote_addr: String(raw.remote_addr ?? ''),
    tunnel_local_addr: toStr(raw.tunnel_local_addr),
    tunnel_remote_addr: toStr(raw.tunnel_remote_addr),
    tunnel_remote_net: toNum(raw.tunnel_remote_net),
    tunnel_local_addr6: toStr(raw.tunnel_local_addr6),
    tunnel_remote_addr6: toStr(raw.tunnel_remote_addr6),
    tunnel_remote_net6: toNum(raw.tunnel_remote_net6),
    add_static_route: Boolean(raw.add_static_route),
    descr: toStr(raw.descr),
  };
}

/**
 * A family without a local address is sent as null, never left out: the stock GUI stores `''` for it, and the API
 * then refuses every change of the tunnel until that is replaced. The rest of such a family does not exist.
 */
export function toWireGre(g: GreInput): Record<string, unknown> {
  return {
    if: g.if,
    remote_addr: g.remote_addr,
    descr: g.descr ?? '',
    add_static_route: g.add_static_route,
    tunnel_local_addr: g.tunnel_local_addr || null,
    ...(g.tunnel_local_addr ? { tunnel_remote_addr: g.tunnel_remote_addr, tunnel_remote_net: g.tunnel_remote_net ?? 32 } : {}),
    tunnel_local_addr6: g.tunnel_local_addr6 || null,
    ...(g.tunnel_local_addr6 ? { tunnel_remote_addr6: g.tunnel_remote_addr6, tunnel_remote_net6: g.tunnel_remote_net6 ?? 128 } : {}),
  };
}

export async function fetchGres(): Promise<Gre[]> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/interface/gres');
  return (response.data ?? []).map(normalizeGre);
}

export async function createGre(g: GreInput): Promise<void> {
  await post('/interface/gre', toWireGre(g));
}

export async function updateGre(id: string, g: GreInput): Promise<void> {
  await patch('/interface/gre', { id: Number(id), ...toWireGre(g) });
}

export async function deleteGre(id: string): Promise<void> {
  await del('/interface/gre', { params: { id: Number(id) } });
}

// --- Interface Groups ---

export function normalizeInterfaceGroup(raw: Record<string, unknown>): InterfaceGroup {
  return {
    id: String(raw.id ?? ''),
    ifname: String(raw.ifname ?? ''),
    members: toList(raw.members),
    descr: toStr(raw.descr),
  };
}

export async function fetchInterfaceGroups(): Promise<InterfaceGroup[]> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/interface/groups');
  return (response.data ?? []).map(normalizeInterfaceGroup);
}

export async function createInterfaceGroup(g: InterfaceGroupInput): Promise<void> {
  await post('/interface/group', { ifname: g.ifname, members: g.members, descr: g.descr ?? '' });
}

/** The name is left out: the API refuses to change it. */
export async function updateInterfaceGroup(id: string, g: Omit<InterfaceGroupInput, 'ifname'>): Promise<void> {
  await patch('/interface/group', { id: Number(id), members: g.members, descr: g.descr ?? '' });
}

export async function deleteInterfaceGroup(id: string): Promise<void> {
  await del('/interface/group', { params: { id: Number(id) } });
}

// --- Apply Changes ---

/** True when saved interface changes are not active yet. */
export async function fetchInterfacesPending(): Promise<boolean> {
  const response = await get<ApiResponse<{ applied?: boolean }>>('/interface/apply');
  return response.data?.applied === false;
}

export async function applyInterfaceChanges(): Promise<void> {
  await post('/interface/apply');
}