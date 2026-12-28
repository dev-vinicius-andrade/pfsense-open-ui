/** Dynamic DNS, RFC 2136 and check IP clients, through the endpoint install.sh adds to the REST API (`companion/`). */
import { get, post } from '../client';
import type { ApiResponse } from '../types';

export interface Choice {
  value: string;
  label: string;
}

export interface DynDnsClient {
  index: number;
  enabled: boolean;
  type: string;
  interface: string;
  requestif: string;
  check_ip_mode: string;
  host: string;
  domainname: string;
  /** What pfSense shows: the host, or host and domain for providers that take them apart. */
  hostname: string;
  username: string;
  has_password: boolean;
  zoneid: string;
  ttl: string;
  maxcacheage: string;
  updateurl: string;
  resultmatch: string;
  mx: string;
  wildcard: boolean;
  proxied: boolean;
  verboselog: boolean;
  curl_ipresolve_v4: boolean;
  curl_ssl_verifypeer: boolean;
  curl_proxy: boolean;
  descr: string;
  cached_ip: string | null;
  /** `null` while nothing has been sent yet. */
  up_to_date: boolean | null;
}

export interface Rfc2136Client {
  index: number;
  enabled: boolean;
  interface: string;
  host: string;
  zone: string;
  ttl: string;
  keyname: string;
  keyalgorithm: string;
  server: string;
  usetcp: boolean;
  usepublicip: boolean;
  updatesource: string;
  updatesourcefamily: string;
  recordtype: string;
  descr: string;
  has_key: boolean;
  cached_ipv4: string | null;
  cached_ipv6: string | null;
  ipv4_current: boolean | null;
  ipv6_current: boolean | null;
}

export interface CheckIpService {
  index: number;
  enabled: boolean;
  name: string;
  url: string;
  username: string;
  has_password: boolean;
  verifysslpeer: boolean;
  curl_proxy: boolean;
  descr: string;
  /** The built-in service: it can only be switched on and off. */
  is_default: boolean;
}

export interface DynamicDnsState {
  clients: DynDnsClient[];
  rfc2136: Rfc2136Client[];
  checkip: CheckIpService[];
  providers: Choice[];
  /** Interfaces and gateway groups. */
  interfaces: Choice[];
  /** RFC 2136 update sources. */
  sources: Choice[];
  /** A proxy is set under System > Advanced. */
  has_proxy: boolean;
}

export type DynamicDnsKind = 'client' | 'rfc2136' | 'checkip';

export interface DynamicDnsChange {
  kind: DynamicDnsKind;
  action: 'save' | 'delete' | 'toggle' | 'force';
  /** -1 adds a new one. */
  index: number;
  /** The hostname or name at `index`, so a list that changed meanwhile is not modified. */
  expect: string;
  entry?: Record<string, unknown>;
}

const PATH = '/openui/services/dynamic_dns';

export const dynamicDnsQueryKey = ['services', 'dynamicDns'] as const;

export async function fetchDynamicDns(): Promise<DynamicDnsState> {
  const response = await get<ApiResponse<{ state: DynamicDnsState }>>(PATH, { timeout: 120_000 });
  return response.data.state;
}

/** Saving and updating wait for the provider to answer. */
export async function changeDynamicDns(change: DynamicDnsChange): Promise<DynamicDnsState> {
  const response = await post<ApiResponse<{ state: DynamicDnsState }>>(PATH, change, { timeout: 300_000 });
  return response.data.state;
}
