import { get, post, put, patch, del } from '@/api/client';
import type { ApiResponse } from '@/api/types';

// --- Types ---

export type FirewallAction = 'pass' | 'block' | 'reject';
export type FirewallProtocol = 'tcp' | 'udp' | 'tcp/udp' | 'icmp' | 'any';
export type AddressFamily = 'inet' | 'inet6' | 'inet46';
export type SourceDestType = 'single' | 'network' | 'alias' | 'any';

export interface FirewallRule {
  id: number;
  position: number;
  enabled: boolean;
  action: FirewallAction;
  interface: string;
  address_family: AddressFamily;
  protocol: FirewallProtocol;
  source_type: SourceDestType;
  source_address?: string;
  source_port?: string;
  destination_type: SourceDestType;
  destination_address?: string;
  destination_port?: string;
  schedule?: string;
  description: string;
  created_at?: string;
  updated_at?: string;
}

export interface FirewallRuleCreateInput {
  enabled?: boolean;
  action: FirewallAction;
  interface: string;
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

export interface FirewallRuleUpdateInput extends Partial<FirewallRuleCreateInput> {
  position?: number;
}

export interface Alias {
  name: string;
  type: 'host' | 'network' | 'port' | 'url' | 'url_ports' | 'urltable' | 'urltable_ports';
  description: string;
  content: string[];
}

export interface Schedule {
  name: string;
  description: string;
  timerange: Array<{
    month: string;
    day: string;
    hour: string;
  }>;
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

function endpointFromWire(value: unknown): { type: SourceDestType; address?: string } {
  if (value == null || value === '' || value === 'any') return { type: 'any' };
  const v = String(value);
  if (v.includes('/')) return { type: 'network', address: v };
  if (IP_RE.test(v) && /[.:]/.test(v)) return { type: 'single', address: v };
  return { type: 'alias', address: v }; // alias name or interface keyword (lan, wan:ip, ...)
}

function endpointToWire(type: SourceDestType | undefined, address?: string): string {
  return type === 'any' || !type || !address ? 'any' : address;
}

/**
 * Real API rule: `type` (pass|block|reject), `interface: string[]`, `ipprotocol`,
 * `protocol: string | null`, `source`/`destination` strings, `source_port`/`destination_port`,
 * `descr`, `disabled`, `floating`, `sched`. The mock API already uses the UI's own field names.
 */
export function normalizeFirewallRule(raw: Record<string, unknown>): FirewallRule {
  if ('action' in raw && 'source_type' in raw) return raw as unknown as FirewallRule;
  const ifaces = Array.isArray(raw.interface) ? (raw.interface as string[]) : raw.interface ? [String(raw.interface)] : [];
  const src = endpointFromWire(raw.source);
  const dst = endpointFromWire(raw.destination);
  const id = Number(raw.id ?? 0);
  return {
    id,
    position: id,
    enabled: !raw.disabled,
    action: String(raw.type ?? 'pass') as FirewallAction,
    interface: raw.floating ? 'floating' : (ifaces[0] ?? ''),
    address_family: String(raw.ipprotocol ?? 'inet') as AddressFamily,
    protocol: (raw.protocol == null ? 'any' : String(raw.protocol)) as FirewallProtocol,
    source_type: src.type,
    source_address: src.address,
    source_port: raw.source_port == null ? undefined : String(raw.source_port),
    destination_type: dst.type,
    destination_address: dst.address,
    destination_port: raw.destination_port == null ? undefined : String(raw.destination_port),
    schedule: raw.sched ? String(raw.sched) : undefined,
    description: String(raw.descr ?? ''),
    created_at: typeof raw.created_time === 'number' ? new Date(raw.created_time * 1000).toISOString() : undefined,
    updated_at: typeof raw.updated_time === 'number' ? new Date(raw.updated_time * 1000).toISOString() : undefined,
  };
}

export function toWireFirewallRule(input: Partial<FirewallRuleCreateInput>): Record<string, unknown> {
  const wire: Record<string, unknown> = { ...input };
  if (input.action !== undefined) wire.type = input.action;
  if (input.interface !== undefined) {
    wire.floating = input.interface === 'floating';
    wire.interface = input.interface === 'floating' ? [] : [input.interface];
  }
  if (input.address_family !== undefined) wire.ipprotocol = input.address_family;
  if (input.protocol !== undefined) wire.protocol = input.protocol === 'any' ? null : input.protocol;
  if (input.source_type !== undefined || input.source_address !== undefined) {
    wire.source = endpointToWire(input.source_type, input.source_address);
  }
  if (input.destination_type !== undefined || input.destination_address !== undefined) {
    wire.destination = endpointToWire(input.destination_type, input.destination_address);
  }
  if (input.enabled !== undefined) wire.disabled = !input.enabled;
  if (input.description !== undefined) wire.descr = input.description;
  if (input.schedule !== undefined) wire.sched = input.schedule || null;
  // The API rejects '' for ports; null means "any" (and clears a port on update).
  for (const key of ['source_port', 'destination_port'] as const) {
    if (wire[key] === '') wire[key] = null;
  }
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

export async function createFirewallRule(
  input: FirewallRuleCreateInput,
): Promise<ApiResponse<FirewallRule>> {
  return post<ApiResponse<FirewallRule>>('/firewall/rule', toWireFirewallRule(input));
}

export async function updateFirewallRule(
  id: number,
  input: FirewallRuleUpdateInput,
): Promise<ApiResponse<FirewallRule>> {
  return patch<ApiResponse<FirewallRule>>('/firewall/rule', { id, ...toWireFirewallRule(input) });
}

export async function deleteFirewallRule(id: number): Promise<ApiResponse<null>> {
  return del<ApiResponse<null>>('/firewall/rule', { params: { id } });
}

export async function reorderFirewallRules(
  rules: FirewallRule[],
): Promise<ApiResponse<FirewallRule[]>> {
  return put<ApiResponse<FirewallRule[]>>('/firewall/rules', rules);
}

export async function bulkDeleteFirewallRules(ids: number[]): Promise<ApiResponse<null>> {
  return del<ApiResponse<null>>('/firewall/rules', { data: { ids } });
}

export async function fetchAliases(): Promise<ApiResponse<Alias[]>> {
  return get<ApiResponse<Alias[]>>('/firewall/aliases');
}

export async function fetchSchedules(): Promise<ApiResponse<Schedule[]>> {
  return get<ApiResponse<Schedule[]>>('/firewall/schedules');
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