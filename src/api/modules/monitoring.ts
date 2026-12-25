import { get, del } from '@/api/client';
import type { ApiResponse, PaginatedResponse } from '@/api/types';
import { gatewayHealth } from './status';

// --- Types ---

export interface InterfaceTrafficCounters {
  [interfaceName: string]: {
    name: string;
    status: 'up' | 'down' | 'unknown';
    'in-bytes': number;
    'out-bytes': number;
    'in-packets': number;
    'out-packets': number;
    'in-errors': number;
    'out-errors': number;
    speed?: string;
    mac?: string;
    mtu?: number;
  };
}

export type LogSeverity = 'error' | 'warning' | 'info' | 'debug';
export type LogSource = 'firewall' | 'system' | 'openvpn' | 'dhcp' | 'auth';

export interface LogEntry {
  timestamp: string;
  severity: LogSeverity;
  source: string;
  message: string;
  raw?: string;
}

export interface FirewallState {
  id: string;
  protocol: string;
  source: string;
  'source-port': string;
  destination: string;
  'dest-port': string;
  state: string;
  age: number;
  expiry: number;
  bytes?: number;
  packets?: number;
  /** Source and destination exactly as the API wrote them; the only way to name this state again. */
  endpoints: { source: string; destination: string };
}

export interface GatewayStatus {
  name: string;
  address: string;
  status: 'online' | 'offline' | 'lossy' | 'latency' | 'unknown';
  latency: number;
  loss: number;
  monitor: string;
  description?: string;
}

export interface StateTableSize {
  count: number;
  limit: number;
  usage_percent: number;
}

// --- Query Params ---

export interface LogQueryParams {
  limit?: number;
  offset?: number;
  severity?: LogSeverity;
  search?: string;
}

export interface StateTableQueryParams {
  page?: number;
  perPage?: number;
  search?: string;
  protocol?: string;
}

// --- API Functions ---

const LOG_ENDPOINTS: Record<LogSource, string> = {
  firewall: '/status/logs/firewall',
  system: '/status/logs/system',
  openvpn: '/status/logs/openvpn',
  dhcp: '/status/logs/dhcp',
  auth: '/status/logs/auth',
};

/** Real `/status/interfaces` is an array with flat `inbytes`/`outbytes`; the UI keys counters by interface name. */
export function normalizeInterfaceCounters(data: unknown): InterfaceTrafficCounters {
  if (!Array.isArray(data)) return (data ?? {}) as InterfaceTrafficCounters;
  const out: InterfaceTrafficCounters = {};
  for (const raw of data as Record<string, unknown>[]) {
    const name = String(raw.name ?? raw.hwif ?? '');
    if (!name) continue;
    const num = (v: unknown) => Number(v) || 0;
    out[name] = {
      name,
      status: raw.status === 'up' ? 'up' : raw.status === 'down' ? 'down' : 'unknown',
      'in-bytes': num(raw.inbytes),
      'out-bytes': num(raw.outbytes),
      'in-packets': num(raw.inpkts),
      'out-packets': num(raw.outpkts),
      'in-errors': num(raw.inerrs),
      'out-errors': num(raw.outerrs),
      mac: raw.macaddr ? String(raw.macaddr) : undefined,
      mtu: raw.mtu ? Number(raw.mtu) : undefined,
    };
  }
  return out;
}

export async function fetchInterfaceCounters(): Promise<ApiResponse<InterfaceTrafficCounters>> {
  const response = await get<ApiResponse<unknown>>('/status/interfaces');
  return { ...response, data: normalizeInterfaceCounters(response.data) } as ApiResponse<InterfaceTrafficCounters>;
}

const SYSLOG_LINE = /^([A-Z][a-z]{2}\s+\d{1,2}\s[\d:]{8})\s+\S+\s+([^:\s]+?)(?:\[\d+\])?:\s*(.*)$/;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Syslog stamps have no year or zone: assume the current year and UTC (the appliance default); never in the future. */
export function syslogToIso(stamp: string, now = new Date()): string {
  const m = /^([A-Z][a-z]{2})\s+(\d{1,2})\s(\d{2}):(\d{2}):(\d{2})$/.exec(stamp);
  const month = m ? MONTHS.indexOf(m[1]) : -1;
  if (!m || month < 0) return stamp;
  let year = now.getUTCFullYear();
  let t = Date.UTC(year, month, Number(m[2]), Number(m[3]), Number(m[4]), Number(m[5]));
  if (t > now.getTime() + 86_400_000) t = Date.UTC(--year, month, Number(m[2]), Number(m[3]), Number(m[4]), Number(m[5]));
  return new Date(t).toISOString();
}

/** Real log endpoints return `{id, text}` syslog lines, newest first; the UI wants entries oldest first. */
export function normalizeLogEntries(data: unknown, source: LogSource): LogEntry[] {
  if (!Array.isArray(data)) return [];
  const entries = (data as Record<string, unknown>[]).map((raw): LogEntry => {
    if (typeof raw.text !== 'string') return raw as unknown as LogEntry;
    const m = SYSLOG_LINE.exec(raw.text);
    const message = m ? m[3] : raw.text;
    const severity: LogSeverity = /error|fail|fatal|critical/i.test(message)
      ? 'error'
      : /warn|\bblock\b/i.test(message)
        ? 'warning'
        : 'info';
    return { timestamp: m ? syslogToIso(m[1]) : '', severity, source: m ? m[2] : source, message, raw: raw.text };
  });
  return entries.reverse();
}

export async function fetchLogs(
  source: LogSource,
  params?: LogQueryParams,
): Promise<ApiResponse<LogEntry[]>> {
  const endpoint = LOG_ENDPOINTS[source];
  const response = await get<ApiResponse<unknown>>(endpoint, { params });
  return { ...response, data: normalizeLogEntries(response.data, source) };
}

function splitHostPort(endpoint: string): [string, string] {
  const v6 = /^(.+)\[(\d+)\]$/.exec(endpoint); // pf writes IPv6 as `2001:db8::1[443]`
  if (v6) return [v6[1], v6[2]];
  const i = endpoint.lastIndexOf(':');
  // IPv6 has several colons; only split when the last segment is a port after a v4 host or a bracketed v6 host.
  if (i < 0 || (endpoint.indexOf(':') !== i && !endpoint.includes(']') && endpoint.split(':').length > 2 && !/^\d+\.\d+\.\d+\.\d+:/.test(endpoint))) {
    return [endpoint, ''];
  }
  return [endpoint.slice(0, i).replace(/^\[|\]$/g, ''), endpoint.slice(i + 1)];
}

export function normalizeFirewallState(raw: Record<string, unknown>): FirewallState {
  const [source, sourcePort] = splitHostPort(String(raw.source ?? ''));
  const [destination, destPort] = splitHostPort(String(raw.destination ?? ''));
  return {
    id: String(raw.id),
    protocol: String(raw.protocol ?? ''),
    source,
    'source-port': sourcePort,
    destination,
    'dest-port': destPort,
    state: String(raw.state ?? ''),
    age: raw.age as number,
    expiry: (raw.expires_in ?? raw.expiry) as number,
    bytes: raw.bytes_total as number | undefined,
    packets: raw.packets_total as number | undefined,
    endpoints: { source: String(raw.source ?? ''), destination: String(raw.destination ?? '') },
  };
}

export async function fetchFirewallStates(
  params?: StateTableQueryParams,
): Promise<PaginatedResponse<FirewallState>> {
  const page = params?.page ?? 1;
  const perPage = params?.perPage ?? 25;
  // Neither the real API nor the mock sends `total`, so the size is needed every time: ask for it
  // alongside the page instead of after it, saving a whole round trip per load.
  const currentStates = get<ApiResponse<{ currentstates?: number }>>('/firewall/states/size').then(
    (size) => size.data?.currentstates,
    () => undefined, // keep page length
  );
  const response = await get<unknown>('/firewall/states', {
    params: { ...params, limit: perPage, offset: (page - 1) * perPage },
  });
  const body = response as { data?: unknown; total?: number };
  const rows = (Array.isArray(body.data) ? body.data : []) as Record<string, unknown>[];
  let total = body.total ?? rows.length;
  if (body.total === undefined) total = (await currentStates) ?? total;
  return {
    ...(response as ApiResponse<unknown>),
    data: rows.map(normalizeFirewallState),
    total,
    page,
    perPage,
  } as PaginatedResponse<FirewallState>;
}

/** The API cuts the address at the first `:`, so killing an IPv6 state would act on another address. */
export function canKillFirewallState({ endpoints: { source, destination } }: FirewallState): boolean {
  return [source, destination].every((e) => /^\d+\.\d+\.\d+\.\d+(:|$)/.test(e));
}

/**
 * Kills every state between the source and destination addresses of `state` (pfSense has no narrower call).
 * Never by id: ids are positions in a table that is read again on delete, so they point at other states by then.
 */
export async function killFirewallState(state: FirewallState): Promise<ApiResponse<null>> {
  if (!canKillFirewallState(state)) throw new Error('This pfSense REST API cannot kill IPv6 states.');
  return del<ApiResponse<null>>('/firewall/states', { params: state.endpoints });
}

export async function fetchStateTableSize(): Promise<ApiResponse<StateTableSize>> {
  return get<ApiResponse<StateTableSize>>('/firewall/states/size');
}

/** API: `srcip`, `monitorip`, `delay` (ms), `loss`, `status`, `substatus`; same verdict as the dashboard. */
export function normalizeGateway(raw: Record<string, unknown>): GatewayStatus {
  const health = gatewayHealth(raw);
  return {
    name: String(raw.name ?? ''),
    address: String(raw.srcip ?? ''),
    status: health !== 'warning' ? health : String(raw.substatus).includes('loss') ? 'lossy' : 'latency',
    latency: Number(raw.delay) || 0,
    loss: parseFloat(String(raw.loss ?? 0)) || 0,
    monitor: String(raw.monitorip ?? ''),
  };
}

export async function fetchGateways(): Promise<ApiResponse<GatewayStatus[]>> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/status/gateways');
  const rows = Array.isArray(response.data) ? response.data : [];
  return { ...response, data: rows.map(normalizeGateway) };
}
