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
  mtu?: number;
  mss?: number;
  speed_duplex?: string;
  /** The address in use. */
  macaddr?: string;
  /** The override from the config; empty when the hardware address is used. */
  spoofmac?: string;
  blockpriv: boolean;
  blockbogons: boolean;
  status?: InterfaceStatus;
}

export interface AvailableInterface {
  port: string;
  descr: string;
  macaddr: string;
  media?: string;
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

export type LaggProtocol = 'lacp' | 'failover' | 'loadbalance' | 'roundrobin' | 'none';

export interface Lagg {
  id: string;
  members: string[];
  proto: LaggProtocol;
  descr?: string;
  lacptimeout?: 'fast' | 'slow';
}

export interface Gre {
  id: string;
  localaddr: string;
  remoteaddr: string;
  address?: string;
  subnet?: number;
  descr?: string;
}

export interface InterfaceGroup {
  id: string;
  name: string;
  members: string[];
  descr?: string;
}

// --- Interfaces ---

const PPP_TYPE = /^(pppoe|pptp|l2tp|ppp)\d*$/;

export function isPppInterface(iface: Pick<InterfaceConfig, 'ipv4_type'>): boolean {
  return PPP_TYPE.test(iface.ipv4_type);
}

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
    mtu: num(raw.mtu),
    mss: num(raw.mss),
    speed_duplex: text(raw.media),
    macaddr: text(live?.macaddr) ?? text(raw.spoofmac),
    spoofmac: text(raw.spoofmac),
    blockpriv: Boolean(raw.blockpriv),
    blockbogons: Boolean(raw.blockbogons),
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

export type UpdateInterfacePayload = Omit<InterfaceConfig, 'id' | 'if' | 'macaddr' | 'status'>;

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
  if (p.ipv6_type === 'track6') {
    Object.assign(wire, { track6_interface: p.track6_interface, track6_prefix_id_hex: p.track6_prefix_id_hex || '0' });
  }
  return wire;
}

/** Sends only what changed, so settings the form does not know (6rd, DHCP options...) are never part of the save. */
export async function updateInterface(iface: InterfaceConfig, payload: UpdateInterfacePayload): Promise<void> {
  if (isPppInterface(iface)) throw new Error('This pfSense REST API cannot edit PPP interfaces.');
  await patch('/interface', { id: iface.id, ...changedFields(toWireInterface(iface), toWireInterface(payload)) });
}

export async function deleteInterface(id: string): Promise<void> {
  await del(`/interfaces?id=${encodeURIComponent(id)}`);
}

// --- Available Interfaces ---

export async function fetchAvailableInterfaces(): Promise<AvailableInterface[]> {
  const response = await get<ApiResponse<AvailableInterface[]>>('/interface/available_interfaces');
  return response.data;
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

export async function fetchLaggs(): Promise<Lagg[]> {
  const response = await get<ApiResponse<Lagg[]>>('/interface/laggs');
  return response.data;
}

export async function deleteLagg(id: string): Promise<void> {
  await del(`/interface/laggs?id=${encodeURIComponent(id)}`);
}

// --- GRE Tunnels ---

export async function fetchGres(): Promise<Gre[]> {
  const response = await get<ApiResponse<Gre[]>>('/interface/gres');
  return response.data;
}

export async function deleteGre(id: string): Promise<void> {
  await del(`/interface/gres?id=${encodeURIComponent(id)}`);
}

// --- Interface Groups ---

export async function fetchInterfaceGroups(): Promise<InterfaceGroup[]> {
  const response = await get<ApiResponse<InterfaceGroup[]>>('/interface/groups');
  return response.data;
}

export async function deleteInterfaceGroup(id: string): Promise<void> {
  await del(`/interface/groups?id=${encodeURIComponent(id)}`);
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