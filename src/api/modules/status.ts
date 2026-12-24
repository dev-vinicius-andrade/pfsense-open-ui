import { get } from '../client';
import type { ApiResponse, SystemVersion } from '../types';

// --- System Status ---

export interface SystemStatus {
  cpu_usage: number;
  memory_usage: number;
  disk_usage: number;
  uptime: number;
  load_average: [number, number, number];
  temp?: number;
  /** CPU cores (real API `cpu_count`); absent on the demo/mock API. */
  cpu_count?: number;
}

/** "01 Day 02 Hours 03 Minutes 04 Seconds" (pfSense REST API v2) -> seconds. */
export function parseUptime(value: unknown): number {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string') return 0;
  const units: Record<string, number> = { day: 86400, hour: 3600, minute: 60, second: 1 };
  let total = 0;
  for (const m of value.matchAll(/(\d+)\s*(day|hour|minute|second)s?/gi)) {
    total += Number(m[1]) * units[m[2].toLowerCase()];
  }
  return total;
}

/**
 * pfSense REST API v2 reports `mem_usage`, `cpu_load_avg`, `temp_c` and a
 * human-readable `uptime` string; the demo/mock API uses the UI's own names.
 * Accept both.
 *
 * The real API's `cpu_usage` reads ~100% on an idle box, so when the real
 * shape is present (`cpu_load_avg`) CPU is derived from the 1-minute load
 * average divided by `cpu_count` (1 core if missing), clamped to 0-100.
 * The demo/mock shape (no `cpu_load_avg`) keeps its `cpu_usage` as-is.
 */
export function normalizeSystemStatus(raw: Record<string, unknown>): SystemStatus {
  const num = (v: unknown, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
  const load = (raw.load_average ?? raw.cpu_load_avg) as number[] | undefined;
  const temp = raw.temp ?? raw.temp_c;
  const cores = num(raw.cpu_count);
  const realLoad = raw.cpu_load_avg;
  const cpuUsage =
    Array.isArray(realLoad) && typeof realLoad[0] === 'number' && Number.isFinite(realLoad[0])
      ? Math.min(100, Math.max(0, (realLoad[0] / (cores > 0 ? cores : 1)) * 100))
      : num(raw.cpu_usage);
  return {
    cpu_usage: cpuUsage,
    cpu_count: cores > 0 ? cores : undefined,
    memory_usage: num(raw.memory_usage ?? raw.mem_usage),
    disk_usage: num(raw.disk_usage),
    uptime: parseUptime(raw.uptime),
    load_average: (Array.isArray(load) && load.length === 3 ? load : [0, 0, 0]) as [number, number, number],
    temp: typeof temp === 'number' ? temp : undefined,
  };
}

export async function fetchSystemStatus(): Promise<SystemStatus> {
  const response = await get<ApiResponse<Record<string, unknown>>>('/status/system');
  return normalizeSystemStatus(response.data);
}

// --- Gateway Status ---

export interface Gateway {
  name: string;
  address: string;
  status: 'online' | 'offline' | 'warning' | 'unknown';
  latency: number;
  loss: number;
  monitor: string;
  description: string;
}

/**
 * pfSense reports only `online` or `down`; trouble on a gateway that still answers is in `substatus`
 * (`delay`, `loss`, `highdelay`, `highloss`). Every view of a gateway must go through this.
 */
export function gatewayHealth(raw: Record<string, unknown>): Gateway['status'] {
  const substatus = String(raw.substatus ?? '');
  if (raw.status === 'down' || raw.status === 'offline' || substatus === 'force_down') return 'offline';
  if (raw.status !== 'online') return 'unknown';
  return substatus && substatus !== 'none' ? 'warning' : 'online';
}

/** API: `srcip`, `monitorip`, `delay` (ms), `loss` (%), `status`, `substatus`. */
export function normalizeGateway(raw: Record<string, unknown>): Gateway {
  return {
    name: String(raw.name ?? ''),
    address: String(raw.srcip ?? ''),
    status: gatewayHealth(raw),
    latency: Number(raw.delay ?? 0),
    loss: Number(raw.loss ?? 0),
    monitor: String(raw.monitorip ?? ''),
    description: String(raw.name ?? ''),
  };
}

export async function fetchGateways(): Promise<Gateway[]> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/status/gateways');
  return response.data.map(normalizeGateway);
}

// --- Interface Status ---

export interface InterfaceStatus {
  id: string;
  descr: string;
  status: 'up' | 'down' | 'no carrier' | 'unknown';
  ipaddr: string;
  ipaddrv6?: string;
  macaddr: string;
  mtu: number;
  in_bytes: number;
  out_bytes: number;
  in_packets: number;
  out_packets: number;
  speed?: string;
  media?: string;
}

/** Real API: `name`/`inbytes`/`outbytes`/`inpkts`/`outpkts`, string `mtu`; mock API: snake_case `in_bytes`... */
export function normalizeInterface(raw: Record<string, unknown>): InterfaceStatus {
  const status = String(raw.status ?? 'unknown');
  return {
    id: String(raw.id ?? raw.name ?? ''),
    descr: String(raw.descr ?? raw.name ?? ''),
    status: (['up', 'down', 'no carrier'].includes(status) ? status : 'unknown') as InterfaceStatus['status'],
    ipaddr: String(raw.ipaddr ?? ''),
    ipaddrv6: raw.ipaddrv6 ? String(raw.ipaddrv6) : undefined,
    macaddr: String(raw.macaddr ?? ''),
    mtu: Number(raw.mtu ?? 0),
    in_bytes: Number(raw.in_bytes ?? raw.inbytes ?? 0),
    out_bytes: Number(raw.out_bytes ?? raw.outbytes ?? 0),
    in_packets: Number(raw.in_packets ?? raw.inpkts ?? 0),
    out_packets: Number(raw.out_packets ?? raw.outpkts ?? 0),
    speed: raw.speed ? String(raw.speed) : undefined,
    media: raw.media ? String(raw.media) : undefined,
  };
}

export async function fetchInterfaces(): Promise<InterfaceStatus[]> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/status/interfaces');
  return response.data.map(normalizeInterface);
}

// --- Services Status ---

export interface Service {
  id: string;
  name: string;
  status: 'running' | 'stopped' | 'unknown';
  category: string;
  description: string;
}

/** Real API: boolean `status` (running) and no `category`; mock API: 'running' | 'stopped'. */
export function normalizeService(raw: Record<string, unknown>): Service {
  const st = raw.status;
  const status: Service['status'] =
    st === true || st === 'running' ? 'running' : st === false || st === 'stopped' ? 'stopped' : 'unknown';
  return {
    id: String(raw.id ?? raw.name ?? ''),
    name: String(raw.name ?? ''),
    status,
    category: String(raw.category ?? 'system'),
    description: String(raw.description ?? ''),
  };
}

export async function fetchServices(): Promise<Service[]> {
  const response = await get<ApiResponse<Record<string, unknown>[]>>('/status/services');
  return response.data.map(normalizeService);
}

// --- System Version ---

/** Real API: `{version, base, patch, buildtime}`; mock API: `{version, build_date, platform, branch}`. */
export function normalizeSystemVersion(raw: Record<string, unknown>): SystemVersion {
  return {
    version: String(raw.version ?? ''),
    build_date: String(raw.build_date ?? raw.buildtime ?? ''),
    platform: String(raw.platform ?? ''),
    branch: String(raw.branch ?? raw.base ?? ''),
  };
}

export async function fetchSystemVersion(): Promise<SystemVersion> {
  const response = await get<ApiResponse<Record<string, unknown>>>('/system/version');
  const version = normalizeSystemVersion(response.data);
  if (!version.platform) {
    // The real /system/version has no platform; /status/system does (e.g. "QEMU Guest", "Netgate 4100").
    try {
      const sys = await get<ApiResponse<Record<string, unknown>>>('/status/system');
      if (sys.data?.platform) version.platform = String(sys.data.platform);
    } catch {
      /* leave blank */
    }
  }
  return version;
}

// --- Firewall States Size ---

export interface StateTableSize {
  count: number;
  max: number;
  usage_percent: number;
}

/** Real API: `{maximumstates, currentstates}`; mock API: `{count, max, usage_percent}`. */
export function normalizeStateTableSize(raw: Record<string, unknown>): StateTableSize {
  const count = Number(raw.count ?? raw.currentstates ?? 0);
  const max = Number(raw.max ?? raw.maximumstates ?? 0);
  const pct = raw.usage_percent ?? (max > 0 ? (count / max) * 100 : 0);
  return { count, max, usage_percent: Number(pct) };
}

export async function fetchStateTableSize(): Promise<StateTableSize> {
  const response = await get<ApiResponse<Record<string, unknown>>>('/firewall/states/size');
  return normalizeStateTableSize(response.data);
}