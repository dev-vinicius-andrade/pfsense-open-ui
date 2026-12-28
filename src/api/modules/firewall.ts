import { get, post, patch, del } from '@/api/client';
import type { ApiResponse } from '@/api/types';
import { changedFields } from '@/api/wireDiff';
import { portToWire } from '@/utils/ports';
import { isBuiltinAddress, splitInvert } from '@/utils/filterAddress';

// --- Types ---

export type FirewallAction = 'pass' | 'block' | 'reject';
/** Every protocol a rule can have on the appliance (`any` is null on the wire). */
export const FIREWALL_PROTOCOLS = [
  'any', 'tcp', 'udp', 'tcp/udp', 'icmp', 'esp', 'ah', 'gre', 'ipv6', 'igmp', 'pim', 'ospf', 'carp', 'pfsync',
] as const;
export type FirewallProtocol = (typeof FIREWALL_PROTOCOLS)[number];
export type AddressFamily = 'inet' | 'inet6' | 'inet46';
/** `builtin`: an interface's subnets or address, this firewall, or PPPoE / L2TP clients. */
export type SourceDestType = 'single' | 'network' | 'alias' | 'any' | 'builtin';

export const ICMP_TYPES = [
  'any', 'althost', 'dataconv', 'echorep', 'echoreq', 'inforep', 'inforeq', 'ipv6-here', 'ipv6-where', 'maskrep',
  'maskreq', 'mobredir', 'mobregrep', 'mobregreq', 'paramprob', 'photuris', 'redir', 'routeradv', 'routersol', 'skip',
  'squench', 'timerep', 'timereq', 'timex', 'trace', 'unreach',
] as const;
export const STATE_TYPES = ['keep state', 'sloppy state', 'synproxy state', 'none'] as const;
export type StateType = (typeof STATE_TYPES)[number];
export const TCP_FLAGS = ['fin', 'syn', 'rst', 'psh', 'ack', 'urg', 'ece', 'cwr'] as const;
export const DSCP_VALUES = [
  'af11', 'af12', 'af13', 'af21', 'af22', 'af23', 'af31', 'af32', 'af33', 'af41', 'af42', 'af43', 'VA', 'EF',
  'cs1', 'cs2', 'cs3', 'cs4', 'cs5', 'cs6', 'cs7', '0x01', '0x02', '0x04',
] as const;
export type RuleDirection = 'any' | 'in' | 'out';

/** Fields beyond the basics, shared by a stored rule and what a form sends. Floating only: `quick`, `direction`. */
export interface FirewallRuleOptions {
  source_invert?: boolean;
  destination_invert?: boolean;
  log?: boolean;
  /** `''` = the default gateway. */
  gateway?: string;
  /** ICMP rules only. */
  icmptype?: string[];
  quick?: boolean;
  direction?: RuleDirection;
  statetype?: StateType;
  /** TCP rules only, like the two flag lists. */
  tcp_flags_any?: boolean;
  tcp_flags_set?: string[];
  tcp_flags_out_of?: string[];
  tag?: string;
  dscp?: string;
  dnpipe?: string;
  pdnpipe?: string;
  defaultqueue?: string;
  ackqueue?: string;
}

export interface FirewallRule extends FirewallRuleOptions {
  id: number;
  position: number;
  enabled: boolean;
  action: FirewallAction;
  /** One interface, or any number of them on a floating rule. */
  interfaces: string[];
  /** Fixed when the rule is created. */
  floating: boolean;
  address_family: AddressFamily;
  protocol: FirewallProtocol;
  source_type: SourceDestType;
  source_address?: string;
  source_port?: string;
  destination_type: SourceDestType;
  destination_address?: string;
  destination_port?: string;
  schedule?: string;
  /** Set on the rule a port forward created; read-only. */
  associated_rule_id?: string;
  description: string;
  created_at?: string;
  updated_at?: string;
}

export interface FirewallRuleCreateInput extends FirewallRuleOptions {
  /** Position in the full rule list; without it the rule goes to the end. */
  placement?: number;
  enabled?: boolean;
  action: FirewallAction;
  interfaces: string[];
  floating?: boolean;
  address_family?: AddressFamily;
  protocol: FirewallProtocol;
  source_type: SourceDestType;
  source_address?: string;
  source_port?: string;
  destination_type: SourceDestType;
  destination_address?: string;
  destination_port?: string;
  schedule?: string;
  description: string;
}

export type FirewallRuleUpdateInput = Partial<FirewallRuleCreateInput>;

export type AliasType = 'host' | 'network' | 'port';

export interface Alias {
  /** Array index on the real API; addresses the alias in PATCH/DELETE. */
  id: number;
  name: string;
  type: AliasType;
  description: string;
  content: string[];
  /** Per-entry descriptions, same order as `content`. */
  details: string[];
}

export interface AliasInput {
  name: string;
  type: AliasType;
  description?: string;
  content: string[];
  details?: string[];
}

export interface ScheduleTimeRange {
  /** Array index inside the parent schedule. */
  id: number;
  /** Weekdays, 1 = Monday ... 7 = Sunday. Empty when the range uses specific dates. */
  weekdays: number[];
  /** Specific dates as parallel month/day arrays (`months[i]`/`days[i]`). */
  months: number[];
  days: number[];
  /** `HH:MM-HH:MM`, 24h. */
  hour: string;
  description: string;
}

export interface ScheduleTimeRangeInput {
  weekdays?: number[];
  months?: number[];
  days?: number[];
  hour: string;
  description?: string;
}

export interface Schedule {
  /** Array index on the real API; addresses the schedule in PATCH/DELETE. */
  id: number;
  name: string;
  description: string;
  active?: boolean;
  timerange: ScheduleTimeRange[];
}

export interface ScheduleInput {
  name: string;
  description?: string;
  timerange: ScheduleTimeRangeInput[];
}

export interface FirewallAdvancedSettings {
  disable_filter: boolean;
  allow_private_networks: boolean;
  bogon_networks: boolean;
  rfc_1918: boolean;
  max_states: number;
  max_src_nodes: number;
  max_src_conn: number;
  max_src_conn_rate_count: number;
  max_src_conn_rate_seconds: number;
}

// --- Query Keys ---

export const firewallQueryKeys = {
  rules: ['firewall', 'rules'] as const,
  rule: (id: number) => ['firewall', 'rule', id] as const,
  aliases: ['firewall', 'aliases'] as const,
  schedules: ['firewall', 'schedules'] as const,
  advancedSettings: ['firewall', 'advancedSettings'] as const,
};

// --- API Functions ---

const IP_RE = /^(\d{1,3}\.){3}\d{1,3}(\/\d+)?$|^[0-9a-f:]+(\/\d+)?$/i;

function endpointFromWire(wire: unknown): { type: SourceDestType; address?: string; invert: boolean } {
  if (wire == null || wire === '' || wire === 'any') return { type: 'any', invert: false };
  const { invert, value: v } = splitInvert(String(wire));
  if (isBuiltinAddress(v)) return { type: 'builtin', address: v, invert };
  if (v.includes('/')) return { type: 'network', address: v, invert };
  if (IP_RE.test(v) && /[.:]/.test(v)) return { type: 'single', address: v, invert };
  return { type: 'alias', address: v, invert };
}

/** Never falls back to `any`: a missing address would silently open the rule to everyone. */
function endpointToWire(field: string, type: SourceDestType | undefined, address?: string, invert?: boolean): string {
  if (type === 'any') return 'any';
  if (!address) throw new Error(`The rule ${field} has no address. Choose one, or set the type to Any.`);
  return invert ? `!${address}` : address;
}

/**
 * Real API rule: `type` (pass|block|reject), `interface: string[]`, `ipprotocol`,
 * `protocol: string | null`, `source`/`destination` strings, `source_port`/`destination_port`,
 * `descr`, `disabled`, `floating`, `sched`.
 */
export function normalizeFirewallRule(raw: Record<string, unknown>): FirewallRule {
  const ifaces = Array.isArray(raw.interface) ? (raw.interface as string[]) : raw.interface ? [String(raw.interface)] : [];
  const src = endpointFromWire(raw.source);
  const dst = endpointFromWire(raw.destination);
  const id = Number(raw.id ?? 0);
  return {
    id,
    position: id,
    enabled: !raw.disabled,
    action: String(raw.type ?? 'pass') as FirewallAction,
    interfaces: ifaces,
    floating: Boolean(raw.floating),
    address_family: String(raw.ipprotocol ?? 'inet') as AddressFamily,
    protocol: (raw.protocol == null ? 'any' : String(raw.protocol)) as FirewallProtocol,
    source_type: src.type,
    source_address: src.address,
    source_invert: src.invert,
    source_port: raw.source_port == null ? undefined : String(raw.source_port),
    destination_type: dst.type,
    destination_address: dst.address,
    destination_invert: dst.invert,
    destination_port: raw.destination_port == null ? undefined : String(raw.destination_port),
    schedule: raw.sched ? String(raw.sched) : undefined,
    gateway: raw.gateway ? String(raw.gateway) : undefined,
    log: Boolean(raw.log),
    icmptype: strList(raw.icmptype).length > 0 ? strList(raw.icmptype) : ['any'],
    quick: Boolean(raw.quick),
    direction: (raw.direction || 'any') as RuleDirection,
    statetype: (raw.statetype || 'keep state') as StateType,
    tcp_flags_any: Boolean(raw.tcp_flags_any),
    tcp_flags_set: strList(raw.tcp_flags_set),
    tcp_flags_out_of: strList(raw.tcp_flags_out_of),
    tag: String(raw.tag ?? ''),
    dscp: String(raw.dscp ?? ''),
    dnpipe: String(raw.dnpipe ?? ''),
    pdnpipe: String(raw.pdnpipe ?? ''),
    defaultqueue: String(raw.defaultqueue ?? ''),
    ackqueue: String(raw.ackqueue ?? ''),
    associated_rule_id: raw.associated_rule_id ? String(raw.associated_rule_id) : undefined,
    description: String(raw.descr ?? ''),
    created_at: typeof raw.created_time === 'number' ? new Date(raw.created_time * 1000).toISOString() : undefined,
    updated_at: typeof raw.updated_time === 'number' ? new Date(raw.updated_time * 1000).toISOString() : undefined,
  };
}

export function toWireFirewallRule(input: Partial<FirewallRuleCreateInput>): Record<string, unknown> {
  const wire: Record<string, unknown> = {};
  if (input.action !== undefined) wire.type = input.action;
  if (input.interfaces !== undefined) wire.interface = input.interfaces;
  if (input.floating !== undefined) wire.floating = input.floating;
  if (input.address_family !== undefined) wire.ipprotocol = input.address_family;
  if (input.protocol !== undefined) wire.protocol = input.protocol === 'any' ? null : input.protocol;
  if (input.source_type !== undefined || input.source_address !== undefined) {
    wire.source = endpointToWire('source', input.source_type, input.source_address, input.source_invert);
  }
  if (input.destination_type !== undefined || input.destination_address !== undefined) {
    wire.destination = endpointToWire('destination', input.destination_type, input.destination_address, input.destination_invert);
  }
  if (input.enabled !== undefined) wire.disabled = !input.enabled;
  if (input.description !== undefined) wire.descr = input.description;
  if (input.schedule !== undefined) wire.sched = input.schedule || null;
  if (input.source_port !== undefined) wire.source_port = portToWire(input.source_port);
  if (input.destination_port !== undefined) wire.destination_port = portToWire(input.destination_port);
  if (input.log !== undefined) wire.log = input.log;
  if (input.gateway !== undefined) wire.gateway = input.gateway || null;
  if (input.icmptype !== undefined && (input.protocol ?? 'icmp') === 'icmp') {
    wire.icmptype = input.icmptype.length > 0 ? input.icmptype : ['any'];
  }
  if (input.floating !== false) {
    if (input.quick !== undefined) wire.quick = input.quick;
    if (input.direction !== undefined) wire.direction = input.direction;
  }
  if (input.statetype !== undefined) wire.statetype = input.statetype;
  if (input.tcp_flags_any !== undefined) {
    // Flags of a rule that is no longer TCP are cleared.
    const tcp = (input.protocol ?? 'tcp') === 'tcp';
    const flags = (list?: string[]) => (tcp && !input.tcp_flags_any && list?.length ? list : null);
    wire.tcp_flags_any = tcp && input.tcp_flags_any;
    wire.tcp_flags_out_of = flags(input.tcp_flags_out_of);
    wire.tcp_flags_set = flags(input.tcp_flags_set);
  }
  if (input.tag !== undefined) wire.tag = input.tag;
  for (const name of ['dscp', 'dnpipe', 'pdnpipe', 'defaultqueue', 'ackqueue'] as const) {
    if (input[name] !== undefined) wire[name] = input[name] || null;
  }
  if (input.placement !== undefined) wire.placement = input.placement;
  return wire;
}

export async function fetchFirewallRules(): Promise<ApiResponse<FirewallRule[]>> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/firewall/rules');
  return { ...response, data: (response.data ?? []).map(normalizeFirewallRule) };
}

export async function fetchFirewallRule(id: number): Promise<ApiResponse<FirewallRule>> {
  const response = await get<ApiResponse<Record<string, unknown>>>('/firewall/rule', { params: { id } });
  return { ...response, data: normalizeFirewallRule(response.data) };
}

const childNames = (rows: Record<string, unknown>[], own: boolean): string[] =>
  rows.flatMap((row) => [
    ...(own && row.name ? [String(row.name)] : []),
    ...(Array.isArray(row.queue) ? (row.queue as Record<string, unknown>[]).map((q) => String(q.name)) : []),
  ]);

/** Names a rule can use as its in/out limiter: every limiter and limiter queue. */
export async function fetchLimiterNames(): Promise<string[]> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/firewall/traffic_shaper/limiters');
  return childNames(response.data ?? [], true);
}

/** Names of the traffic shaper queues, over all interfaces. */
export async function fetchShaperQueueNames(): Promise<string[]> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/firewall/traffic_shapers');
  return [...new Set(childNames(response.data ?? [], false))];
}

export async function createFirewallRule(
  input: FirewallRuleCreateInput,
): Promise<ApiResponse<FirewallRule>> {
  return post<ApiResponse<FirewallRule>>('/firewall/rule', toWireFirewallRule(input));
}

export async function updateFirewallRule(
  rule: FirewallRule,
  input: FirewallRuleUpdateInput,
): Promise<ApiResponse<FirewallRule>> {
  return patch<ApiResponse<FirewallRule>>('/firewall/rule', {
    id: rule.id,
    ...changedFields(toWireFirewallRule(rule), toWireFirewallRule(input)),
  });
}

export async function deleteFirewallRule(id: number): Promise<ApiResponse<null>> {
  return del<ApiResponse<null>>('/firewall/rule', { params: { id } });
}

/**
 * Moves one rule to the position another one has in the full list (both are API ids). Never PUT the
 * list for this: that replaces every rule on the appliance with what the page happens to show.
 */
export async function moveFirewallRule(id: number, placement: number): Promise<ApiResponse<FirewallRule>> {
  return patch<ApiResponse<FirewallRule>>('/firewall/rule', { id, placement });
}

const strList = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : []);
const numList = (v: unknown): number[] =>
  Array.isArray(v) ? v.map(Number).filter((n) => Number.isFinite(n)) : [];

/** Real API alias: `{ id, name, type, descr, address: string[], detail: string[] }`. */
export function normalizeAlias(raw: Record<string, unknown>): Alias {
  const content = strList(raw.address);
  const details = strList(raw.detail);
  return {
    id: Number(raw.id ?? 0),
    name: String(raw.name ?? ''),
    type: String(raw.type ?? 'host') as AliasType,
    description: String(raw.descr ?? ''),
    content,
    details: content.map((_, i) => details[i] ?? ''),
  };
}

export function toWireAlias(input: Partial<AliasInput>): Record<string, unknown> {
  const wire: Record<string, unknown> = {};
  if (input.name !== undefined) wire.name = input.name;
  if (input.type !== undefined) wire.type = input.type;
  if (input.description !== undefined) wire.descr = input.description;
  if (input.content !== undefined) {
    // `detail` must line up with `address`: drop blank entries from both together.
    const kept = input.content
      .map((c, i) => [c.trim(), (input.details?.[i] ?? '').trim()] as const)
      .filter(([c]) => c);
    wire.address = kept.map(([c]) => c);
    wire.detail = kept.map(([, d]) => d);
  }
  return wire;
}

export function normalizeScheduleTimeRange(raw: Record<string, unknown>, fallbackId = 0): ScheduleTimeRange {
  return {
    id: Number(raw.id ?? fallbackId),
    weekdays: numList(raw.position),
    months: numList(raw.month),
    days: numList(raw.day),
    hour: String(raw.hour ?? ''),
    description: String(raw.rangedescr ?? ''),
  };
}

export function toWireScheduleTimeRange(input: ScheduleTimeRangeInput): Record<string, unknown> {
  const weekdays = input.weekdays ?? [];
  const months = input.months ?? [];
  const days = input.days ?? [];
  // Empty optional lists go out as null (the API stores null for "unused"); `rangedescr` stays a string.
  return {
    position: weekdays.length > 0 ? weekdays : null,
    month: months.length > 0 ? months : null,
    day: days.length > 0 ? days : null,
    hour: input.hour,
    rangedescr: input.description ?? '',
  };
}

/** Real API schedule: `{ id, name, descr, schedlabel, active, timerange: [{ position, month, day, hour, rangedescr }] }`. */
export function normalizeSchedule(raw: Record<string, unknown>): Schedule {
  const ranges = Array.isArray(raw.timerange) ? (raw.timerange as Record<string, unknown>[]) : [];
  return {
    id: Number(raw.id ?? 0),
    name: String(raw.name ?? ''),
    description: String(raw.descr ?? ''),
    active: typeof raw.active === 'boolean' ? raw.active : undefined,
    timerange: ranges.map((r, i) => normalizeScheduleTimeRange(r, i)),
  };
}

export function toWireSchedule(input: Partial<ScheduleInput>): Record<string, unknown> {
  const wire: Record<string, unknown> = {};
  if (input.name !== undefined) wire.name = input.name;
  if (input.description !== undefined) wire.descr = input.description;
  if (input.timerange !== undefined) wire.timerange = input.timerange.map(toWireScheduleTimeRange);
  return wire;
}

export async function fetchAliases(): Promise<ApiResponse<Alias[]>> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/firewall/aliases');
  return { ...response, data: (response.data ?? []).map(normalizeAlias) };
}

export async function createAlias(input: AliasInput): Promise<ApiResponse<Alias>> {
  return post<ApiResponse<Alias>>('/firewall/alias', toWireAlias(input));
}

export async function updateAlias(id: number, input: Partial<AliasInput>): Promise<ApiResponse<Alias>> {
  return patch<ApiResponse<Alias>>('/firewall/alias', { id, ...toWireAlias(input) });
}

// DELETE carries the id in the JSON body: the REST API answers 500 to `?id=` on these array-backed models.
export async function deleteAlias(id: number): Promise<ApiResponse<null>> {
  return del<ApiResponse<null>>('/firewall/alias', { data: { id } });
}

export async function fetchSchedules(): Promise<ApiResponse<Schedule[]>> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/firewall/schedules');
  return { ...response, data: (response.data ?? []).map(normalizeSchedule) };
}

export async function createSchedule(input: ScheduleInput): Promise<ApiResponse<Schedule>> {
  return post<ApiResponse<Schedule>>('/firewall/schedule', toWireSchedule(input));
}

export async function updateSchedule(id: number, input: Partial<ScheduleInput>): Promise<ApiResponse<Schedule>> {
  return patch<ApiResponse<Schedule>>('/firewall/schedule', { id, ...toWireSchedule(input) });
}

export async function deleteSchedule(id: number): Promise<ApiResponse<null>> {
  return del<ApiResponse<null>>('/firewall/schedule', { data: { id } });
}

export async function createScheduleTimeRange(
  scheduleId: number,
  input: ScheduleTimeRangeInput,
): Promise<ApiResponse<ScheduleTimeRange>> {
  return post<ApiResponse<ScheduleTimeRange>>('/firewall/schedule/time_range', {
    parent_id: scheduleId,
    ...toWireScheduleTimeRange(input),
  });
}

export async function updateScheduleTimeRange(
  scheduleId: number,
  id: number,
  input: ScheduleTimeRangeInput,
): Promise<ApiResponse<ScheduleTimeRange>> {
  return patch<ApiResponse<ScheduleTimeRange>>('/firewall/schedule/time_range', {
    parent_id: scheduleId,
    id,
    ...toWireScheduleTimeRange(input),
  });
}

export async function deleteScheduleTimeRange(scheduleId: number, id: number): Promise<ApiResponse<null>> {
  return del<ApiResponse<null>>('/firewall/schedule/time_range', { data: { parent_id: scheduleId, id } });
}

export async function applyFirewallChanges(): Promise<ApiResponse<null>> {
  return post<ApiResponse<null>>('/firewall/apply');
}

export async function fetchFirewallAdvancedSettings(): Promise<
  ApiResponse<FirewallAdvancedSettings>
> {
  return get<ApiResponse<FirewallAdvancedSettings>>('/firewall/advanced_settings');
}

export async function updateFirewallAdvancedSettings(
  settings: Partial<FirewallAdvancedSettings>,
): Promise<ApiResponse<FirewallAdvancedSettings>> {
  return patch<ApiResponse<FirewallAdvancedSettings>>('/firewall/advanced_settings', settings);
}