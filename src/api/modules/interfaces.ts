import { get, post, patch, del } from '../client';
import type { ApiResponse } from '../types';

// --- Types ---

export type Ipv4ConfigType = 'none' | 'static' | 'dhcp' | 'pppoe' | 'pptp' | 'l2tp';
export type Ipv6ConfigType = 'none' | 'static' | 'slaac' | 'dhcp6' | '6to4' | 'track6';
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
  mtu?: number;
  mss?: number;
  speed_duplex?: string;
  macaddr?: string;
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
  id: string;
  if: string;
  tag: number;
  pcp?: number;
  descr?: string;
}

export interface Bridge {
  id: string;
  members: string[];
  descr?: string;
  stp?: boolean;
  maxaddr?: number;
  timeout?: number;
}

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

const IPV4_TYPES: Ipv4ConfigType[] = ['none', 'static', 'dhcp', 'pppoe', 'pptp', 'l2tp'];
const IPV6_TYPES: Ipv6ConfigType[] = ['none', 'static', 'slaac', 'dhcp6', '6to4', 'track6'];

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

/**
 * Real API (`GET /interfaces`): `typev4`, `ipaddr` (an address, or the literal "dhcp"), `subnet`,
 * `typev6`, `ipaddrv6`, `spoofmac`, nullable `mtu`/`mss`, no status. Mock API: `ipv4_type`, `ipv4_address`...
 * `live` is the matching `/status/interfaces` row, used for the status and the leased address.
 */
export function normalizeInterfaceConfig(raw: Record<string, unknown>, live?: LiveInterface): InterfaceConfig {
  const num = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && v !== '' ? Number(v) : undefined);
  const t4 = String(raw.ipv4_type ?? raw.typev4 ?? (raw.ipaddr === 'dhcp' ? 'dhcp' : raw.ipaddr ? 'static' : 'none'));
  const t6 = String(raw.ipv6_type ?? raw.typev6 ?? 'none');
  const staticAddr4 = typeof raw.ipaddr === 'string' && raw.ipaddr !== 'dhcp' ? raw.ipaddr : undefined;
  const staticAddr6 = typeof raw.ipaddrv6 === 'string' && !['dhcp6', 'slaac', 'track6', '6to4'].includes(raw.ipaddrv6) ? raw.ipaddrv6 : undefined;
  const status = String(raw.status ?? live?.status ?? 'unknown');
  return {
    id: String(raw.id ?? ''),
    if: String(raw.if ?? ''),
    descr: String(raw.descr ?? raw.id ?? ''),
    enable: Boolean(raw.enable),
    ipv4_type: (IPV4_TYPES.includes(t4 as Ipv4ConfigType) ? t4 : 'none') as Ipv4ConfigType,
    ipv4_address: (raw.ipv4_address as string | undefined) ?? staticAddr4 ?? (live?.ipaddr || undefined),
    ipv4_subnet: num(raw.ipv4_subnet) ?? num(raw.subnet) ?? cidr(live?.subnet),
    ipv4_gateway: (raw.ipv4_gateway ?? raw.gateway ?? undefined) as string | undefined,
    ipv6_type: (IPV6_TYPES.includes(t6 as Ipv6ConfigType) ? t6 : 'none') as Ipv6ConfigType,
    ipv6_address: (raw.ipv6_address as string | undefined) ?? staticAddr6 ?? (live?.ipaddrv6 || undefined),
    ipv6_subnet: num(raw.ipv6_subnet) ?? num(raw.subnetv6) ?? cidr(live?.subnetv6),
    ipv6_gateway: (raw.ipv6_gateway ?? raw.gatewayv6 ?? undefined) as string | undefined,
    mtu: num(raw.mtu),
    mss: num(raw.mss),
    speed_duplex: (raw.speed_duplex as string | undefined) ?? (raw.media ? String(raw.media) : undefined),
    macaddr: (raw.macaddr as string | undefined) ?? (raw.spoofmac ? String(raw.spoofmac) : live?.macaddr),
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

export interface UpdateInterfacePayload {
  descr: string;
  enable: boolean;
  ipv4_type: Ipv4ConfigType;
  ipv4_address?: string;
  ipv4_subnet?: number;
  ipv4_gateway?: string;
  pppoe_username?: string;
  pppoe_password?: string;
  pppoe_service?: string;
  ipv6_type: Ipv6ConfigType;
  ipv6_address?: string;
  ipv6_subnet?: number;
  ipv6_gateway?: string;
  mtu?: number;
  mss?: number;
  speed_duplex?: string;
  macaddr?: string;
  blockpriv: boolean;
  blockbogons: boolean;
}

export function toWireInterface(id: string, p: UpdateInterfacePayload): Record<string, unknown> {
  const isStatic4 = p.ipv4_type === 'static';
  return {
    ...p,
    id,
    typev4: p.ipv4_type,
    ipaddr: isStatic4 ? p.ipv4_address : undefined,
    subnet: isStatic4 ? p.ipv4_subnet : undefined,
    gateway: isStatic4 ? p.ipv4_gateway : undefined,
    typev6: p.ipv6_type,
    ipaddrv6: p.ipv6_type === 'static' ? p.ipv6_address : undefined,
    subnetv6: p.ipv6_type === 'static' ? p.ipv6_subnet : undefined,
    gatewayv6: p.ipv6_type === 'static' ? p.ipv6_gateway : undefined,
    spoofmac: p.macaddr,
  };
}

export async function updateInterface(
  id: string,
  payload: UpdateInterfacePayload,
): Promise<void> {
  // Real API reads the target from the body `id` and uses typev4/ipaddr/...; the mock reads ?id= and ipv4_*.
  // Send both spellings so either backend accepts the update.
  await patch(`/interface?id=${encodeURIComponent(id)}`, toWireInterface(id, payload));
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

export async function fetchVlans(): Promise<Vlan[]> {
  const response = await get<ApiResponse<Vlan[]>>('/interface/vlans');
  return response.data;
}

export async function deleteVlan(id: string): Promise<void> {
  await del(`/interface/vlans?id=${encodeURIComponent(id)}`);
}

// --- Bridges ---

export async function fetchBridges(): Promise<Bridge[]> {
  const response = await get<ApiResponse<Bridge[]>>('/interface/bridges');
  return response.data;
}

export async function deleteBridge(id: string): Promise<void> {
  await del(`/interface/bridge?id=${encodeURIComponent(id)}`);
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

export async function applyInterfaceChanges(): Promise<void> {
  await post('/interface/apply');
}