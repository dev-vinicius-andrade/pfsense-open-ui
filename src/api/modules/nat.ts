import { get, post, patch, put, del } from '../client';
import type { ApiResponse } from '../types';

// --- Port Forward ---

export interface PortForward {
  id: number;
  disabled: boolean;
  noreplyto: boolean;
  natreflection: 'default' | 'enable' | 'purenat' | 'disable';
  interface: string;
  ipprotocol: 'inet' | 'inet6';
  protocol: 'tcp' | 'udp' | 'tcp/udp' | 'icmp' | 'esp' | 'ah' | 'gre' | 'ipv6' | 'igmp' | 'pim' | 'ospf';
  source: string;
  sourceport?: string;
  destination: string;
  destport: string;
  target: string;
  local_port: string;
  descr: string;
  nosync: boolean;
}

/**
 * Real API port forward: `destination_port`, `source_port`, `natreflection` of enable|disable|purenat
 * (null = system default), no `local_port` mismatch. UI: `destport`, `sourceport`, 'default'.
 */
export function normalizePortForward(raw: Record<string, unknown>): PortForward {
  const reflection = String(raw.natreflection ?? 'default');
  return {
    ...(raw as unknown as PortForward),
    destport: String(raw.destport ?? raw.destination_port ?? ''),
    sourceport: raw.sourceport != null ? String(raw.sourceport) : raw.source_port != null ? String(raw.source_port) : undefined,
    natreflection: (['enable', 'purenat', 'disable'].includes(reflection) ? reflection : 'default') as PortForward['natreflection'],
    disabled: Boolean(raw.disabled),
    noreplyto: Boolean(raw.noreplyto),
    nosync: Boolean(raw.nosync),
  };
}

/** The real API rejects '' for optional fields (e.g. `source_port`); omit them instead. */
function dropEmpty(wire: Record<string, unknown>): Record<string, unknown> {
  for (const key of Object.keys(wire)) if (wire[key] === '') delete wire[key];
  return wire;
}

export function toWirePortForward(data: Partial<PortForward>): Record<string, unknown> {
  const wire: Record<string, unknown> = { ...data };
  if (data.destport !== undefined) wire.destination_port = data.destport;
  if (data.sourceport !== undefined) wire.source_port = data.sourceport;
  if (data.natreflection !== undefined) {
    if (data.natreflection === 'default') delete wire.natreflection;
  }
  return dropEmpty(wire);
}

export async function fetchPortForwards(): Promise<PortForward[]> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/firewall/nat/port_forwards');
  return (response.data ?? []).map(normalizePortForward);
}

export async function fetchPortForward(id: number): Promise<PortForward> {
  const response = await get<ApiResponse<Record<string, unknown>>>('/firewall/nat/port_forward', {
    params: { id },
  });
  return normalizePortForward(response.data);
}

export async function createPortForward(data: Partial<PortForward>): Promise<PortForward> {
  const response = await post<ApiResponse<PortForward>>('/firewall/nat/port_forward', toWirePortForward(data));
  return response.data;
}

export async function updatePortForward(id: number, data: Partial<PortForward>): Promise<PortForward> {
  const response = await patch<ApiResponse<PortForward>>('/firewall/nat/port_forward', {
    id,
    ...toWirePortForward(data),
  });
  return response.data;
}

export async function deletePortForward(id: number): Promise<void> {
  await del('/firewall/nat/port_forward', { params: { id } });
}

export async function reorderPortForwards(ids: number[]): Promise<void> {
  await put('/firewall/nat/port_forwards', ids);
}

// --- Outbound NAT Mode ---

export type NatMode = 'automatic' | 'hybrid' | 'manual';

export interface NatModeResponse {
  mode: NatMode;
}

export async function fetchOutboundNatMode(): Promise<NatMode> {
  const response = await get<ApiResponse<NatModeResponse>>('/firewall/nat/outbound/mode');
  return response.data.mode;
}

export async function updateOutboundNatMode(mode: NatMode): Promise<void> {
  await patch('/firewall/nat/outbound/mode', { mode });
}

// --- Outbound NAT Mapping ---

export interface OutboundNatMapping {
  id: number;
  disabled: boolean;
  nonat: boolean;
  interface: string;
  ipprotocol: 'inet' | 'inet6';
  protocol: 'tcp' | 'udp' | 'tcp/udp' | 'icmp' | 'esp' | 'ah' | 'gre' | 'ipv6' | 'igmp' | 'pim' | 'ospf' | 'any';
  source: string;
  sourceport?: string;
  destination: string;
  destport?: string;
  target: string;
  targetport?: string;
  staticnatport: boolean;
  nosync: boolean;
  descr: string;
}

/** Real outbound mapping: `static_nat_port`, `source_port`, `destination_port`, `target_port`, `protocol` null = any. */
export function normalizeOutboundNatMapping(raw: Record<string, unknown>): OutboundNatMapping {
  const str = (v: unknown) => (v == null || v === '' ? undefined : String(v));
  return {
    ...(raw as unknown as OutboundNatMapping),
    protocol: (raw.protocol == null ? 'any' : String(raw.protocol)) as OutboundNatMapping['protocol'],
    sourceport: str(raw.sourceport ?? raw.source_port),
    destport: str(raw.destport ?? raw.destination_port),
    targetport: str(raw.targetport ?? raw.target_port),
    staticnatport: Boolean(raw.staticnatport ?? raw.static_nat_port),
    nonat: Boolean(raw.nonat),
    nosync: Boolean(raw.nosync),
    disabled: Boolean(raw.disabled),
  };
}

export function toWireOutboundNatMapping(data: Partial<OutboundNatMapping>): Record<string, unknown> {
  const wire: Record<string, unknown> = { ...data };
  if (data.protocol !== undefined) wire.protocol = data.protocol === 'any' ? null : data.protocol;
  if (data.staticnatport !== undefined) wire.static_nat_port = data.staticnatport;
  if (data.sourceport !== undefined) wire.source_port = data.sourceport;
  if (data.destport !== undefined) wire.destination_port = data.destport;
  if (data.targetport !== undefined) wire.target_port = data.targetport;
  return dropEmpty(wire);
}

export async function fetchOutboundNatMappings(): Promise<OutboundNatMapping[]> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/firewall/nat/outbound/mappings');
  return (response.data ?? []).map(normalizeOutboundNatMapping);
}

export async function fetchOutboundNatMapping(id: number): Promise<OutboundNatMapping> {
  const response = await get<ApiResponse<Record<string, unknown>>>('/firewall/nat/outbound/mapping', {
    params: { id },
  });
  return normalizeOutboundNatMapping(response.data);
}

export async function createOutboundNatMapping(data: Partial<OutboundNatMapping>): Promise<OutboundNatMapping> {
  const response = await post<ApiResponse<OutboundNatMapping>>('/firewall/nat/outbound/mapping', {
    // The API requires source and destination; a blank field in the form means "any".
    source: 'any',
    destination: 'any',
    // Blank translation address = the interface address (stock GUI default); not needed for "do not NAT".
    ...(data.nonat ? {} : { target: `${data.interface || 'wan'}:ip` }),
    ...toWireOutboundNatMapping(data),
  });
  return response.data;
}

export async function updateOutboundNatMapping(
  id: number,
  data: Partial<OutboundNatMapping>,
): Promise<OutboundNatMapping> {
  const response = await patch<ApiResponse<OutboundNatMapping>>('/firewall/nat/outbound/mapping', {
    id,
    ...toWireOutboundNatMapping(data),
  });
  return response.data;
}

export async function deleteOutboundNatMapping(id: number): Promise<void> {
  await del('/firewall/nat/outbound/mapping', { params: { id } });
}

export async function reorderOutboundNatMappings(ids: number[]): Promise<void> {
  await put('/firewall/nat/outbound/mappings', ids);
}

// --- 1:1 NAT Mapping ---

export interface OneToOneNatMapping {
  id: number;
  disabled: boolean;
  interface: string;
  ipprotocol: 'inet' | 'inet6';
  external: string;
  source: string;
  destination: string;
  descr: string;
  natreflection: 'default' | 'enable' | 'disable';
  nosync: boolean;
}

export async function fetchOneToOneNatMappings(): Promise<OneToOneNatMapping[]> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/firewall/nat/one_to_one/mappings');
  return (response.data ?? []).map(normalizeOneToOneNatMapping);
}

export async function fetchOneToOneNatMapping(id: number): Promise<OneToOneNatMapping> {
  const response = await get<ApiResponse<Record<string, unknown>>>('/firewall/nat/one_to_one/mapping', {
    params: { id },
  });
  return normalizeOneToOneNatMapping(response.data);
}

/** Real 1:1 mapping accepts natreflection enable|disable only (omit for the system default). */
export function toWireOneToOneNatMapping(data: Partial<OneToOneNatMapping>): Record<string, unknown> {
  const wire: Record<string, unknown> = { ...data };
  if (data.natreflection === 'default') delete wire.natreflection;
  return dropEmpty(wire);
}

export function normalizeOneToOneNatMapping(raw: Record<string, unknown>): OneToOneNatMapping {
  const r = String(raw.natreflection ?? 'default');
  return {
    ...(raw as unknown as OneToOneNatMapping),
    natreflection: (r === 'enable' || r === 'disable' ? r : 'default') as OneToOneNatMapping['natreflection'],
    disabled: Boolean(raw.disabled),
    nosync: Boolean(raw.nosync),
  };
}

export async function createOneToOneNatMapping(data: Partial<OneToOneNatMapping>): Promise<OneToOneNatMapping> {
  const response = await post<ApiResponse<OneToOneNatMapping>>('/firewall/nat/one_to_one/mapping', {
    source: 'any',
    destination: 'any',
    ...toWireOneToOneNatMapping(data),
  });
  return response.data;
}

export async function updateOneToOneNatMapping(
  id: number,
  data: Partial<OneToOneNatMapping>,
): Promise<OneToOneNatMapping> {
  const response = await patch<ApiResponse<OneToOneNatMapping>>('/firewall/nat/one_to_one/mapping', {
    id,
    ...toWireOneToOneNatMapping(data),
  });
  return response.data;
}

export async function deleteOneToOneNatMapping(id: number): Promise<void> {
  await del('/firewall/nat/one_to_one/mapping', { params: { id } });
}

export async function reorderOneToOneNatMappings(ids: number[]): Promise<void> {
  await put('/firewall/nat/one_to_one/mappings', ids);
}

// --- Virtual IPs ---

export interface VirtualIp {
  id: number;
  mode: 'proxyarp' | 'carp' | 'other' | 'ipalias';
  interface: string;
  type: 'single' | 'network' | 'range';
  subnet: string;
  subnet_bits: number;
  descr: string;
  noexpand: boolean;
  /** CARP only. */
  vhid?: number;
  advbase?: number;
  advskew?: number;
}

export type VirtualIpInput = Omit<VirtualIp, 'id' | 'type' | 'noexpand'> & { password?: string };

const vipNum = (v: unknown): number | undefined =>
  typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v)) ? Number(v) : undefined;

export function normalizeVirtualIp(raw: Record<string, unknown>): VirtualIp {
  const mode = String(raw.mode ?? 'ipalias');
  return {
    id: Number(raw.id ?? 0),
    mode: (['proxyarp', 'carp', 'other', 'ipalias'].includes(mode) ? mode : 'other') as VirtualIp['mode'],
    interface: String(raw.interface ?? ''),
    type: (['single', 'network', 'range'].includes(String(raw.type)) ? raw.type : 'single') as VirtualIp['type'],
    subnet: String(raw.subnet ?? ''),
    subnet_bits: vipNum(raw.subnet_bits) ?? 32,
    descr: String(raw.descr ?? ''),
    noexpand: Boolean(raw.noexpand),
    vhid: vipNum(raw.vhid),
    advbase: vipNum(raw.advbase),
    advskew: vipNum(raw.advskew),
  };
}

/** CARP-only fields are sent for CARP VIPs only; empty optionals are omitted. */
export function toWireVirtualIp(v: VirtualIpInput): Record<string, unknown> {
  const wire: Record<string, unknown> = {
    mode: v.mode,
    interface: v.interface,
    subnet: v.subnet,
    subnet_bits: v.subnet_bits,
  };
  if (v.descr) wire.descr = v.descr;
  if (v.mode === 'carp') {
    if (v.vhid !== undefined) wire.vhid = v.vhid;
    if (v.advbase !== undefined) wire.advbase = v.advbase;
    if (v.advskew !== undefined) wire.advskew = v.advskew;
    if (v.password) wire.password = v.password;
  }
  return wire;
}

export async function fetchVirtualIps(): Promise<VirtualIp[]> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/firewall/virtual_ips');
  return (response.data ?? []).map(normalizeVirtualIp);
}

export async function createVirtualIp(v: VirtualIpInput): Promise<void> {
  await post('/firewall/virtual_ip', toWireVirtualIp(v));
}

export async function updateVirtualIp(id: number, v: VirtualIpInput): Promise<void> {
  const wire = toWireVirtualIp(v);
  if (wire.descr === undefined) wire.descr = '';
  await patch('/firewall/virtual_ip', { id, ...wire });
}

/** True when saved virtual IPs are not active yet: the API never applies them by itself. */
export async function fetchVirtualIpsPending(): Promise<boolean> {
  const response = await get<ApiResponse<{ applied?: boolean }>>('/firewall/virtual_ip/apply');
  return response.data?.applied === false;
}

export async function deleteVirtualIp(id: number): Promise<void> {
  await del('/firewall/virtual_ip', { params: { id } });
}