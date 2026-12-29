import { get, post, patch, del } from '../client';
import type { ApiResponse } from '../types';
import { blankFields, clearBlanks } from '../blankStored';
import { changedFields } from '../wireDiff';
import { hasPorts, portToWire } from '@/utils/ports';

type Wire = Record<string, unknown>;

const text = (v: unknown) => (v === null || v === undefined ? '' : String(v));
const optionalText = (v: unknown) => text(v) || undefined;
/** A blank address in the forms means any; the API needs the word. */
const addressToWire = (v: string) => v.trim() || 'any';

/** Copies the fields that are set and named the same on both sides. */
function pick<T extends object>(data: T, keys: (keyof T)[]): Wire {
  return Object.fromEntries(keys.filter((k) => data[k] !== undefined).map((k) => [k, data[k]]));
}

// --- Port Forward ---

export const NAT_PROTOCOLS = ['tcp', 'udp', 'tcp/udp', 'icmp', 'esp', 'ah', 'gre', 'ipv6', 'igmp', 'pim', 'ospf', 'any'] as const;
export type NatProtocol = (typeof NAT_PROTOCOLS)[number];

export interface PortForward {
  id: number;
  disabled: boolean;
  natreflection: 'default' | 'enable' | 'purenat' | 'disable';
  interface: string;
  ipprotocol: 'inet' | 'inet6' | 'inet46';
  protocol: NatProtocol;
  source: string;
  sourceport?: string;
  destination: string;
  destport: string;
  target: string;
  local_port: string;
  descr: string;
  nosync: boolean;
  /** Do not redirect matching traffic. */
  nordr?: boolean;
  /**
   * The filter rule that lets the traffic in: `''` none, `'pass'` pass without a rule, `'new'` create a linked rule
   * (only when creating), otherwise the id of the linked rule. The API default is none.
   */
  associated_rule_id?: string;
}

export const isLinkedRuleId = (id: string | undefined): id is string => !!id && id !== 'pass' && id !== 'new';

/** API: `source_port`, `destination_port`, `natreflection` of enable|disable|purenat (null = system default). */
export function normalizePortForward(raw: Wire): PortForward {
  const reflection = text(raw.natreflection);
  return {
    id: Number(raw.id),
    disabled: Boolean(raw.disabled),
    natreflection: (['enable', 'purenat', 'disable'].includes(reflection) ? reflection : 'default') as PortForward['natreflection'],
    interface: text(raw.interface),
    ipprotocol: (raw.ipprotocol ?? 'inet') as PortForward['ipprotocol'],
    protocol: (raw.protocol ?? 'any') as NatProtocol,
    source: text(raw.source),
    sourceport: optionalText(raw.source_port),
    destination: text(raw.destination),
    destport: text(raw.destination_port),
    target: text(raw.target),
    local_port: text(raw.local_port),
    descr: text(raw.descr),
    nosync: Boolean(raw.nosync),
    nordr: Boolean(raw.nordr),
    associated_rule_id: text(raw.associated_rule_id),
  };
}

export function toWirePortForward(data: Partial<PortForward>): Wire {
  const wire = pick(data, ['disabled', 'interface', 'ipprotocol', 'protocol', 'destination', 'target', 'descr', 'nosync', 'nordr', 'associated_rule_id']);
  if (data.source !== undefined) wire.source = addressToWire(data.source);
  if (data.natreflection !== undefined) wire.natreflection = data.natreflection === 'default' ? null : data.natreflection;
  if (data.protocol === undefined || hasPorts(data.protocol)) {
    if (data.sourceport !== undefined) wire.source_port = portToWire(data.sourceport);
    if (data.destport !== undefined) wire.destination_port = portToWire(data.destport);
    if (data.local_port !== undefined) wire.local_port = portToWire(data.local_port);
  }
  return wire;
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

async function findLinkedRule(associatedRuleId: string): Promise<Wire | undefined> {
  const response = await get<ApiResponse<Wire[]>>('/firewall/rules');
  return (response.data ?? []).find((rule) => rule.associated_rule_id === associatedRuleId);
}

/**
 * The API gives the linked filter rule the first redirect port only, also when the port forward takes a range
 * (and does so again on every update). The web interface covers the whole range; so does this.
 */
async function coverRange(saved: Wire | undefined): Promise<void> {
  const linked = text(saved?.associated_rule_id);
  const range = /^(\d+):(\d+)$/.exec(text(saved?.destination_port));
  const first = Number(saved?.local_port);
  if (!isLinkedRuleId(linked) || !range || !Number.isInteger(first) || first < 1) return;
  const rule = await findLinkedRule(linked);
  const ports = `${first}:${Math.min(65535, first + Number(range[2]) - Number(range[1]))}`;
  if (rule) await patch('/firewall/rule', { id: rule.id, destination_port: ports });
}

export async function createPortForward(data: Partial<PortForward>): Promise<PortForward> {
  const response = await post<ApiResponse<PortForward>>('/firewall/nat/port_forward', toWirePortForward(data));
  await coverRange(response.data as unknown as Wire);
  return response.data;
}

/** Sends only what `data` changes; an emptied field is cleared on the appliance. */
export async function updatePortForward(rule: PortForward, data: Partial<PortForward>): Promise<PortForward> {
  const response = await patch<ApiResponse<PortForward>>('/firewall/nat/port_forward', {
    id: rule.id,
    ...changedFields(toWirePortForward(rule), toWirePortForward({ ...rule, ...data })),
  });
  const old = rule.associated_rule_id;
  if (isLinkedRuleId(old) && data.associated_rule_id !== undefined && data.associated_rule_id !== old) {
    // The API leaves the old linked rule behind; it would keep passing traffic.
    const orphan = await findLinkedRule(old);
    if (orphan) await del('/firewall/rule', { params: { id: orphan.id } });
  } else {
    await coverRange(response.data as unknown as Wire);
  }
  return response.data;
}

export async function deletePortForward(id: number): Promise<void> {
  await del('/firewall/nat/port_forward', { params: { id } });
}

/** Moves one rule to the position (API id) of another. Never PUT the list for this: that replaces every rule. */
export async function movePortForward(id: number, placement: number): Promise<void> {
  await patch('/firewall/nat/port_forward', { id, placement });
}

// --- Outbound NAT Mode ---

/** The web interface calls `advanced` "Manual". */
export type NatMode = 'automatic' | 'hybrid' | 'advanced' | 'disabled';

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
  protocol: NatProtocol;
  source: string;
  sourceport?: string;
  destination: string;
  destport?: string;
  target: string;
  targetport?: string;
  staticnatport: boolean;
  nosync: boolean;
  descr: string;
  /** How addresses of a subnet or alias target are shared out; `''` = system default. */
  poolopts?: string;
  /** Only with `source-hash`; the API makes one up when none is sent. */
  sourceHashKey?: string;
  /** Prefix length of an IP `target`; a single address without it. */
  targetSubnet?: number;
  /** API fields stored as `''` that the API refuses to save again; see `updateOutboundNatMapping`. */
  blank_fields: string[];
}

/** Mapping fields that take null but not `''`. The pfSense web interface stores `''` in the first two. */
const OUTBOUND_NULLABLE = ['source_port', 'poolopts', 'destination_port'];

/** API: `source_port`, `destination_port`, `nat_port`, `static_nat_port`, `protocol` null = any. */
export function normalizeOutboundNatMapping(raw: Wire): OutboundNatMapping {
  return {
    id: Number(raw.id),
    disabled: Boolean(raw.disabled),
    nonat: Boolean(raw.nonat),
    interface: text(raw.interface),
    protocol: (raw.protocol ?? 'any') as NatProtocol,
    source: text(raw.source),
    sourceport: optionalText(raw.source_port),
    destination: text(raw.destination),
    destport: optionalText(raw.destination_port),
    target: text(raw.target),
    targetport: optionalText(raw.nat_port),
    staticnatport: Boolean(raw.static_nat_port),
    nosync: Boolean(raw.nosync),
    descr: text(raw.descr),
    poolopts: text(raw.poolopts),
    sourceHashKey: optionalText(raw.source_hash_key),
    targetSubnet: raw.target_subnet ? Number(raw.target_subnet) : undefined,
    blank_fields: blankFields(raw, OUTBOUND_NULLABLE),
  };
}

export function toWireOutboundNatMapping(data: Partial<OutboundNatMapping>): Wire {
  const wire = pick(data, ['disabled', 'nonat', 'interface', 'nosync', 'descr']);
  if (data.protocol !== undefined) wire.protocol = data.protocol === 'any' ? null : data.protocol;
  if (data.source !== undefined) wire.source = addressToWire(data.source);
  if (data.destination !== undefined) wire.destination = addressToWire(data.destination);
  if (data.sourceport !== undefined) wire.source_port = portToWire(data.sourceport);
  if (data.destport !== undefined) wire.destination_port = portToWire(data.destport);
  if (data.nonat) return wire;

  if (data.target !== undefined) {
    // Blank = the address of the interface, as in the stock web interface.
    const target = data.target.trim() || `${data.interface || 'wan'}:ip`;
    wire.target = target;
    // The API default (128) is refused for an IPv4 address.
    if (/^\d+\.\d+\.\d+\.\d+$/.test(target)) wire.target_subnet = data.targetSubnet ?? 32;
    else if (/^[0-9a-f:]*:[0-9a-f:]+$/i.test(target) && target.split(':').length > 2) wire.target_subnet = data.targetSubnet ?? 128;
  }
  if (data.poolopts !== undefined) wire.poolopts = data.poolopts || null;
  if (data.poolopts === 'source-hash' && data.sourceHashKey) wire.source_hash_key = data.sourceHashKey;
  if (data.staticnatport !== undefined) wire.static_nat_port = data.staticnatport;
  if (!data.staticnatport && data.targetport !== undefined) wire.nat_port = portToWire(data.targetport) ?? '';
  return wire;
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
  const response = await post<ApiResponse<OutboundNatMapping>>(
    '/firewall/nat/outbound/mapping',
    toWireOutboundNatMapping({ source: '', destination: '', target: '', ...data }),
  );
  return response.data;
}

export async function updateOutboundNatMapping(
  mapping: OutboundNatMapping,
  data: Partial<OutboundNatMapping>,
): Promise<OutboundNatMapping> {
  const merged = { ...mapping, ...data };
  // The stored prefix length belongs to the stored address.
  if (data.target !== undefined && data.target !== mapping.target && data.targetSubnet === undefined) merged.targetSubnet = undefined;
  const after = toWireOutboundNatMapping(merged);
  const changes = changedFields(toWireOutboundNatMapping(mapping), after);
  // The prefix length belongs to the address: a new address must not keep the old one's.
  if (changes.target !== undefined && after.target_subnet !== undefined) changes.target_subnet = after.target_subnet;
  const response = await patch<ApiResponse<OutboundNatMapping>>('/firewall/nat/outbound/mapping', {
    id: mapping.id,
    ...clearBlanks(mapping.blank_fields),
    ...changes,
  });
  return response.data;
}

export async function deleteOutboundNatMapping(id: number): Promise<void> {
  await del('/firewall/nat/outbound/mapping', { params: { id } });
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
  /** Exclude matching traffic from a later mapping. */
  nobinat?: boolean;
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

/** The API takes natreflection enable|disable, or null for the system default. */
export function toWireOneToOneNatMapping(data: Partial<OneToOneNatMapping>): Wire {
  const wire = pick(data, ['disabled', 'interface', 'ipprotocol', 'external', 'descr', 'nobinat']);
  if (data.source !== undefined) wire.source = addressToWire(data.source);
  if (data.destination !== undefined) wire.destination = addressToWire(data.destination);
  if (data.natreflection !== undefined) wire.natreflection = data.natreflection === 'default' ? null : data.natreflection;
  return wire;
}

export function normalizeOneToOneNatMapping(raw: Wire): OneToOneNatMapping {
  const r = text(raw.natreflection);
  return {
    id: Number(raw.id),
    disabled: Boolean(raw.disabled),
    interface: text(raw.interface),
    ipprotocol: (raw.ipprotocol ?? 'inet') as OneToOneNatMapping['ipprotocol'],
    external: text(raw.external),
    source: text(raw.source),
    destination: text(raw.destination),
    descr: text(raw.descr),
    natreflection: r === 'enable' || r === 'disable' ? r : 'default',
    nobinat: Boolean(raw.nobinat),
  };
}

export async function createOneToOneNatMapping(data: Partial<OneToOneNatMapping>): Promise<OneToOneNatMapping> {
  const response = await post<ApiResponse<OneToOneNatMapping>>(
    '/firewall/nat/one_to_one/mapping',
    toWireOneToOneNatMapping({ source: '', destination: '', ...data }),
  );
  return response.data;
}

export async function updateOneToOneNatMapping(
  mapping: OneToOneNatMapping,
  data: Partial<OneToOneNatMapping>,
): Promise<OneToOneNatMapping> {
  const response = await patch<ApiResponse<OneToOneNatMapping>>('/firewall/nat/one_to_one/mapping', {
    id: mapping.id,
    ...changedFields(toWireOneToOneNatMapping(mapping), toWireOneToOneNatMapping({ ...mapping, ...data })),
  });
  return response.data;
}

export async function deleteOneToOneNatMapping(id: number): Promise<void> {
  await del('/firewall/nat/one_to_one/mapping', { params: { id } });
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

export type VirtualIpInput = Omit<VirtualIp, 'id' | 'type' | 'noexpand'> & { noexpand?: boolean; password?: string };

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
  if ((v.mode === 'proxyarp' || v.mode === 'other') && v.noexpand !== undefined) wire.noexpand = v.noexpand;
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