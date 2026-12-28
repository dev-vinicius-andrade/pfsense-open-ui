/** Traffic shaper (ALTQ queues) and limiters (dummynet) of REST API v2, plus queue status from `companion/`. */
import { get, post, patch, del } from '../client';
import type { ApiResponse } from '../types';

export const SCHEDULERS = ['HFSC', 'CBQ', 'FAIRQ', 'CODELQ', 'PRIQ'] as const;
export type Scheduler = (typeof SCHEDULERS)[number];
export const BANDWIDTH_TYPES = ['%', 'b', 'Kb', 'Mb', 'Gb'] as const;

/** A queue under an interface. Which fields apply depends on the interface's scheduler. */
export interface ShaperQueue {
  id: number;
  name: string;
  enabled: boolean;
  priority: number | null;
  qlimit: number | null;
  description: string;
  default: boolean;
  red: boolean;
  rio: boolean;
  ecn: boolean;
  codel: boolean;
  bandwidth: number | null;
  bandwidthtype: string | null;
  buckets: number | null;
  hogs: number | null;
  borrow: boolean;
  upperlimit: boolean;
  upperlimit_m1: string | null;
  upperlimit_d: number | null;
  upperlimit_m2: string | null;
  realtime: boolean;
  realtime_m1: string | null;
  realtime_d: number | null;
  realtime_m2: string | null;
  linkshare: boolean;
  linkshare_m1: string | null;
  linkshare_d: number | null;
  linkshare_m2: string | null;
}

export interface Shaper {
  id: number;
  enabled: boolean;
  interface: string;
  scheduler: Scheduler;
  bandwidth: number;
  bandwidthtype: string;
  qlimit: number | null;
  tbrconfig: number | null;
  queue: ShaperQueue[] | null;
}

export interface LimiterBandwidth {
  bw: number;
  bwscale: 'b' | 'Kb' | 'Mb';
  bwsched: string;
}

export const LIMITER_MASKS = ['none', 'srcaddress', 'dstaddress'] as const;
export const LIMITER_AQMS = ['droptail', 'codel', 'pie', 'red', 'gred'] as const;
export const LIMITER_SCHEDULERS = ['wf2q+', 'fifo', 'qfq', 'rr', 'prio', 'fq_codel', 'fq_pie'] as const;

/** Parameters of an AQM or scheduler, named `param_<key>_<name>` by the API. */
export const AQM_PARAMS: Record<string, string[]> = {
  codel: ['target', 'interval'],
  pie: ['target', 'tupdate', 'alpha', 'beta', 'max_burst', 'max_ecnth'],
  red: ['w_q', 'min_th', 'max_th', 'max_p'],
  gred: ['w_q', 'min_th', 'max_th', 'max_p'],
};
export const SCHEDULER_PARAMS: Record<string, string[]> = {
  fq_codel: ['target', 'interval', 'quantum', 'limit', 'flows'],
  fq_pie: ['target', 'tupdate', 'alpha', 'beta', 'max_burst', 'max_ecnth', 'quantum', 'limit', 'flows'],
};
export const PIE_FLAGS: [key: string, label: string][] = [
  ['pie_onoff', 'Turn on and off with queue load'], ['pie_capdrop', 'Cap drop adjustment'],
  ['pie_qdelay', 'Queue delay from timestamps'], ['pie_pderand', 'Drop probability de-randomisation'],
];

/** A limiter, or a queue of one (which has a `weight` instead of bandwidth, scheduler and delay). */
export interface LimiterQueue {
  id: number;
  name: string;
  enabled: boolean;
  description: string;
  mask: string;
  maskbits: number | null;
  maskbitsv6: number | null;
  qlimit: number | null;
  ecn: boolean;
  aqm: string;
  plr: number | null;
  buckets: number | null;
  weight?: number | null;
  /** `param_*` and `pie_*` fields. */
  [extra: string]: unknown;
}

export interface Limiter extends LimiterQueue {
  sched: string;
  delay: number | null;
  bandwidth: LimiterBandwidth[];
  queue: LimiterQueue[] | null;
}

export interface QueueStatus {
  id: number;
  interface: string;
  name: string;
  parent: string | null;
  packets: number;
  bytes: number;
  dropped: number;
  queue_length: number;
  queue_limit: number;
  borrows: number;
  suspends: number;
}

export type Body = Record<string, unknown>;

export const shaperQueryKeys = {
  shapers: ['firewall', 'shapers'] as const,
  limiters: ['firewall', 'limiters'] as const,
  status: ['firewall', 'queueStatus'] as const,
};

const SHAPER = '/firewall/traffic_shaper';
const LIMITER = '/firewall/traffic_shaper/limiter';

export const fetchShapers = async (): Promise<Shaper[]> => (await get<ApiResponse<Shaper[]>>('/firewall/traffic_shapers')).data ?? [];
export const fetchLimiters = async (): Promise<Limiter[]> => (await get<ApiResponse<Limiter[]>>('/firewall/traffic_shaper/limiters')).data ?? [];
export const fetchQueueStatus = async (): Promise<QueueStatus[]> => (await get<ApiResponse<QueueStatus[]>>('/openui/status/queues')).data ?? [];

/** `id` set: change that shaper, else add one. */
export const saveShaper = (body: Body, id?: number) => (id === undefined ? post(SHAPER, body) : patch(SHAPER, { ...body, id }));
// DELETE carries the id in the JSON body: the REST API answers 500 to `?id=` on these array-backed models.
export const deleteShaper = (id: number) => del(SHAPER, { data: { id } });

export const saveShaperQueue = (parentId: number, body: Body, id?: number) =>
  id === undefined
    ? post(`${SHAPER}/queue`, { ...body, parent_id: parentId })
    : patch(`${SHAPER}/queue`, { ...body, parent_id: parentId, id });
export const deleteShaperQueue = (parentId: number, id: number) => del(`${SHAPER}/queue`, { data: { parent_id: parentId, id } });

export const saveLimiter = (input: Body, id?: number) => {
  // Profiles read from the firewall carry their own ids, which are not sent back.
  const bandwidth = (input.bandwidth as LimiterBandwidth[] | undefined)?.map(({ bw, bwscale, bwsched }) => ({ bw, bwscale, bwsched: bwsched || 'none' }));
  const body = bandwidth ? { ...input, bandwidth } : input;
  return id === undefined ? post(LIMITER, body) : patch(LIMITER, { ...body, id });
};
export const deleteLimiter = (id: number) => del(LIMITER, { data: { id } });

export const saveLimiterQueue = (parentId: number, body: Body, id?: number) =>
  id === undefined
    ? post(`${LIMITER}/queue`, { ...body, parent_id: parentId })
    : patch(`${LIMITER}/queue`, { ...body, parent_id: parentId, id });
export const deleteLimiterQueue = (parentId: number, id: number) => del(`${LIMITER}/queue`, { data: { parent_id: parentId, id } });
