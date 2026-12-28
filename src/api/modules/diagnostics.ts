/** Packet capture and the other diagnostics, through the endpoints install.sh adds to the REST API (`companion/`). */
import { post } from '../client';
import type { ApiResponse } from '../types';

export interface Option {
  value: string;
  label: string;
}

export type RuleType = 'ipaddress' | 'port' | 'protocol' | 'macaddress' | 'ethertype' | 'tag';
export type RuleMatch = 'any' | 'all' | 'none' | 'or_all' | 'or_any';

export interface CaptureRule {
  tagged: boolean;
  type: RuleType;
  match: RuleMatch;
  /** Separated by spaces. */
  value: string;
}

export interface CaptureOptions {
  interface: string;
  preset: 'custom' | 'any' | 'untagged' | 'tagged';
  exclude_untagged: boolean;
  include_tagged: boolean;
  vlan_level: number;
  rules: CaptureRule[];
  count: number;
  length: number;
  promiscuous: boolean;
}

export interface ViewOptions {
  view_detail: 'normal' | 'medium' | 'high' | 'full';
  view_type: string;
  lookup: boolean;
}

export interface CaptureStatus {
  running: boolean;
  command: string;
  interfaces: Option[];
  has_capture: boolean;
  /** Seconds since 1970. */
  started: number;
  stopped: number;
  size: number;
}

export const diagnosticsQueryKeys = {
  capture: ['diagnostics', 'capture'] as const,
  packets: ['diagnostics', 'capture', 'packets'] as const,
  sources: ['diagnostics', 'sources'] as const,
  report: ['diagnostics', 'report'] as const,
  drives: ['diagnostics', 'drives'] as const,
};

type Wire = Record<string, unknown>;

async function call(endpoint: 'packet_capture' | 'network' | 'report', body: Wire): Promise<Wire> {
  // A traceroute or a S.M.A.R.T. read can take minutes.
  const response = await post<ApiResponse<Wire>>(`/openui/diagnostics/${endpoint}`, body, { timeout: 300_000 });
  return response.data ?? {};
}

function parse<T>(value: unknown, fallback: T): T {
  try {
    return (JSON.parse(String(value)) as T) ?? fallback;
  } catch {
    return fallback;
  }
}

function toStatus(data: Wire): CaptureStatus {
  return {
    running: data.running === true,
    command: String(data.command ?? ''),
    interfaces: parse<Option[]>(data.interfaces, []),
    has_capture: data.has_capture === true,
    started: Number(data.started ?? 0),
    stopped: Number(data.stopped ?? 0),
    size: Number(data.size ?? 0),
  };
}

export async function fetchCaptureStatus(): Promise<CaptureStatus> {
  return toStatus(await call('packet_capture', { action: 'status' }));
}

export async function startCapture(options: CaptureOptions, view: ViewOptions): Promise<CaptureStatus> {
  const rules = options.rules.filter((r) => r.value.trim() && (options.include_tagged || !r.tagged));
  return toStatus(await call('packet_capture', { ...options, ...view, rules: JSON.stringify(rules), action: 'start' }));
}

export async function stopCapture(): Promise<CaptureStatus> {
  return toStatus(await call('packet_capture', { action: 'stop' }));
}

export async function clearCaptures(): Promise<CaptureStatus> {
  return toStatus(await call('packet_capture', { action: 'clear' }));
}

export async function viewCapture(view: ViewOptions): Promise<{ output: string; truncated: boolean }> {
  const data = await call('packet_capture', { ...view, action: 'view' });
  return { output: String(data.output ?? ''), truncated: data.truncated === true };
}

export async function downloadCapture(): Promise<{ filename: string; data: Uint8Array<ArrayBuffer> }> {
  const data = await call('packet_capture', { action: 'download' });
  const binary = atob(String(data.content ?? ''));
  return { filename: String(data.filename), data: Uint8Array.from(binary, (c) => c.charCodeAt(0)) };
}

export async function fetchSourceAddresses(): Promise<Option[]> {
  return parse<Option[]>((await call('network', { tool: 'sources' })).output, []);
}

export interface TracerouteOptions {
  host: string;
  protocol: 'ipv4' | 'ipv6';
  source: string;
  ttl: number;
  resolve: boolean;
  use_icmp: boolean;
}

export async function traceroute(options: TracerouteOptions): Promise<string> {
  return String((await call('network', { ...options, tool: 'traceroute' })).output ?? '');
}

export interface DnsResult {
  records: { type: string; data: string }[];
  servers: { server: string; time: string }[];
}

export async function dnsLookup(host: string): Promise<DnsResult> {
  return parse<DnsResult>((await call('network', { tool: 'dns', host })).output, { records: [], servers: [] });
}

export interface PortTestOptions {
  host: string;
  port: number;
  source_port: number;
  source: string;
  protocol: 'ipv4' | 'ipv6';
  show_text: boolean;
}

export async function testPort(options: PortTestOptions): Promise<{ success: boolean; output: string }> {
  const data = await call('network', { ...options, tool: 'port' });
  return { success: data.success === true, output: String(data.output ?? '') };
}

/** The rows of `sockstat`, split like the pfSense page splits them: the header first. */
export function socketRows(text: string): string[][] {
  return text
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => line.trim().split(/\s+/).filter((word) => word !== 'ADDRESS'));
}

export async function fetchSockets(all: boolean): Promise<{ ipv4: string[][]; ipv6: string[][] }> {
  const text = parse<{ ipv4?: string; ipv6?: string }>((await call('report', { report: 'sockets', all_sockets: all })).output, {});
  return { ipv4: socketRows(text.ipv4 ?? ''), ipv6: socketRows(text.ipv6 ?? '') };
}

export interface StateSummaryRow {
  ip: string;
  states: number;
  protocols: {
    protocol: string;
    states: number;
    source_ports: number;
    destination_ports: number;
    top_source_ports: string;
    top_destination_ports: string;
  }[];
}

export type StateSummary = Record<'source' | 'destination' | 'total' | 'pair', StateSummaryRow[]>;

export async function fetchStateSummary(): Promise<StateSummary> {
  const data = await call('report', { report: 'states' });
  return { source: [], destination: [], total: [], pair: [], ...parse<Partial<StateSummary>>(data.output, {}) };
}

export async function fetchSystemActivity(): Promise<string> {
  return String((await call('report', { report: 'activity' })).output ?? '');
}

export async function fetchDrives(): Promise<string[]> {
  return parse<string[]>((await call('report', { report: 'smart', smart_action: 'drives' })).output, []);
}

export type SmartAction = 'info' | 'log' | 'test' | 'abort';

/** The choices of Diagnostics > S.M.A.R.T. Status. */
export const SMART_TYPES: Record<Exclude<SmartAction, 'abort'>, [value: string, label: string][]> = {
  info: [
    ['H', 'Device Health'], ['x', 'All SMART and Non-SMART Information'], ['a', 'All SMART Information'],
    ['i', 'Device Information'], ['c', 'SMART Capabilities'], ['A', 'SMART Attributes'],
  ],
  log: [
    ['error', 'Summary Error Log'], ['xerror', 'Extended Error Log'], ['selftest', 'SMART Self-Test Log'],
    ['xselftest', 'Extended Self-Test Log'], ['selective', 'Selective Self-Test Log'], ['directory', 'Log Directory'],
    ['scttemp', 'Device Temperature Log (ATA Only)'], ['devstat', 'Device Statistics (ATA Only)'],
    ['sataphy', 'SATA PHY Events (SATA Only)'], ['sasphy', 'SAS PHY Events (SAS Only)'], ['nvmelog', 'NVMe Log (NVMe Only)'],
    ['ssd', 'SSD Device Statistics (ATA/SCSI)'],
  ],
  test: [['short', 'Short Test'], ['long', 'Long Test'], ['offline', 'Offline Test'], ['conveyance', 'Conveyance Test (ATA Only)']],
};

export async function runSmart(action: SmartAction, device: string, type: string): Promise<string> {
  return String((await call('report', { report: 'smart', smart_action: action, device, smart_type: type })).output ?? '');
}
