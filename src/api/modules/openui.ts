/** Settings and status through our own endpoints (`companion/`), all shaped alike: JSON in `data`, JSON in `input`. */
import { get, patch } from '../client';
import type { ApiResponse } from '../types';

export { isMissingEndpoint } from './backup';

type Wrapped = ApiResponse<{ data: string }>;

export async function readOpenUi<T>(path: string): Promise<T> {
  const response = await get<Wrapped>(`/openui/${path}`);
  return JSON.parse(response.data.data) as T;
}

export async function writeOpenUi<T>(path: string, input: Record<string, unknown>): Promise<T> {
  // Saving IPsec or L2TP settings restarts daemons, which can take a while.
  const response = await patch<Wrapped>(`/openui/${path}`, { input: JSON.stringify(input) }, { timeout: 120_000 });
  return JSON.parse(response.data.data) as T;
}

export type FormValues = Record<string, string | number | boolean | string[]>;

export interface IpsecMobile {
  settings: FormValues;
  groups: string[];
  auth_servers: string[];
  has_phase1: boolean;
}

export interface IpsecMobileTunnel {
  /** Settings by their config names, and `proposals`. */
  phase1: Record<string, unknown> | null;
  has_psk: boolean;
  phase2s: {
    uniqid: string;
    descr: string;
    disabled: boolean;
    mode: string;
    localid_type: string;
    localid_address: string;
    localid_netbits: string;
    protocol: string;
    ciphers: { name: string; keylen: string }[];
    hashes: string[];
    pfsgroup: string;
    lifetime: string;
  }[];
  interfaces: { value: string; label: string }[];
  certificates: { value: string; label: string }[];
  authorities: { value: string; label: string }[];
}

export interface IpsecKey {
  id: number;
  ident: string;
  type: string;
  ident_type: string;
  pool_address: string;
  pool_netbits: string;
  dns_address: string;
}

export interface L2tpState {
  settings: FormValues;
  has_secret: boolean;
  has_radiussecret: boolean;
  users: { id: number; name: string; ip: string }[];
  interfaces: { value: string; label: string }[];
}

export interface CarpDetails {
  vips: { interface: string; vhid: string; addresses: string[]; description: string; status: string }[];
  demotion: number;
  host_ids: string[];
  this_host_id: string;
}

export interface NtpStatus {
  enabled: boolean;
  queries_allowed: boolean;
  peers: Record<string, string>[];
  gps?: null | { ok: boolean; latitude: number; longitude: number; altitude: string; satellites: string };
}

export interface ResolverStatus {
  running: boolean;
  hosts: Record<string, string>[];
}
