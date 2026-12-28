/** VPN extras and status pages that the REST API offers itself. */
import { del, get, patch, post } from '../client';
import type { ApiResponse } from '../types';

type Raw = Record<string, unknown>;

const list = async <T>(url: string): Promise<T[]> => (await get<ApiResponse<T[]>>(url)).data ?? [];
const one = async <T>(url: string): Promise<T> => (await get<ApiResponse<T>>(url)).data;

// --- OpenVPN client specific overrides ---

export interface OpenVpnCso {
  id: number;
  common_name: string;
  [field: string]: unknown;
}

export const fetchCsos = () => list<OpenVpnCso>('/vpn/openvpn/csos');

export async function saveCso(id: number | undefined, fields: Raw): Promise<void> {
  if (id === undefined) await post('/vpn/openvpn/cso', fields);
  else await patch('/vpn/openvpn/cso', { id, ...fields });
}

export async function deleteCso(id: number): Promise<void> {
  await del('/vpn/openvpn/cso', { params: { id } });
}

// --- OpenVPN client export (package pfSense-pkg-openvpn-client-export) ---

export const EXPORT_TYPES: [value: string, label: string][] = [
  ['confinline', 'Inline configuration: most clients'],
  ['confinlinedroid', 'Inline configuration: Android'],
  ['confinlineconnect', 'Inline configuration: OpenVPN Connect (iOS / Android)'],
  ['confinlinevisc', 'Inline configuration: Viscosity'],
  ['confzip', 'Bundled configuration (zip)'],
  ['visc', 'Viscosity bundle'],
  ['inst-x64-current', 'Windows installer, 64-bit (current)'],
  ['inst-x86-current', 'Windows installer, 32-bit (current)'],
  ['inst-x64-previous', 'Windows installer, 64-bit (previous)'],
  ['inst-x86-previous', 'Windows installer, 32-bit (previous)'],
  ['inst-Win10', 'Windows 10 installer (legacy)'],
  ['inst-Win7', 'Windows 7 installer (legacy)'],
  ['conf_yealink_t28', 'Yealink T28'],
  ['conf_yealink_t38g', 'Yealink T38G (1)'],
  ['conf_yealink_t38g2', 'Yealink T38G (2)'],
  ['conf_snom', 'SNOM'],
];

export function exportFilename(type: string, server: unknown): string {
  const extension = type.startsWith('confinline') ? 'ovpn' : type.startsWith('inst-') ? 'exe' : type.startsWith('conf_') ? 'tar' : 'zip';
  return `openvpn-server${String(server)}-${type}.${extension}`;
}

/** The request: fields that do not apply are left out, the port is a number, the options are base64. */
export function exportRequest(values: Record<string, unknown>): Record<string, unknown> & { type: string } {
  const wire: Record<string, unknown> = { ...values, server: Number(values.server) };
  for (const key of ['username', 'certref', 'advancedoptions']) if (!wire[key]) delete wire[key];
  if (values.useaddr !== 'other') delete wire.useaddr_hostname;
  if (values.usepass !== true) delete wire.pass;
  if (values.useproxy !== true) for (const key of ['useproxytype', 'proxyaddr', 'proxyport', 'useproxypass']) delete wire[key];
  if (values.useproxy !== true || values.useproxypass === 'none') for (const key of ['proxyuser', 'proxypass']) delete wire[key];
  if (wire.proxyport) wire.proxyport = String(wire.proxyport);
  if (wire.advancedoptions) wire.advancedoptions = btoa(String.fromCharCode(...new TextEncoder().encode(String(wire.advancedoptions))));
  return wire as Record<string, unknown> & { type: string };
}

/** Inline configurations are text and come in JSON; the other types only as a binary download. */
export async function exportClient(fields: Raw & { type: string }): Promise<Blob | string> {
  const url = '/vpn/openvpn/client_export';
  if (fields.type.startsWith('confinline')) {
    return (await post<ApiResponse<{ binary_data: string }>>(url, fields, { timeout: 300_000 })).data.binary_data;
  }
  try {
    const answer = await post<Blob | ApiResponse<{ binary_data: string }>>(url, fields, {
      headers: { Accept: 'application/octet-stream' },
      responseType: 'blob',
      timeout: 300_000,
    });
    return answer instanceof Blob ? answer : answer.data.binary_data;
  } catch (error) {
    // With responseType blob the reason for a refusal is inside a blob too.
    const data = (error as { response?: { data?: unknown } }).response?.data;
    if (data instanceof Blob) (error as { response: { data: unknown } }).response.data = JSON.parse(await data.text().catch(() => '{}'));
    throw error;
  }
}

// --- WireGuard ---

export const fetchWireGuardSettings = () => one<Raw>('/vpn/wireguard/settings');

export async function saveWireGuardSettings(changes: Raw): Promise<void> {
  await patch('/vpn/wireguard/settings', changes);
  await post('/vpn/wireguard/apply');
}

export interface WireGuardPeerStatus {
  tunnel_device: string;
  descr: string;
  public_key: string;
  endpoint: string;
  allowed_ips: string[] | null;
  latest_handshake: number | string | null;
  transfer_rx: number | null;
  transfer_tx: number | null;
}

/** The API also answers the pre-shared key of each peer; it is dropped here and never kept or shown. */
export async function fetchWireGuardPeerStatus(): Promise<WireGuardPeerStatus[]> {
  const peers = await list<WireGuardPeerStatus & { preshared_key?: unknown }>('/status/wireguard/peers');
  return peers.map(({ preshared_key: _secret, ...peer }) => peer);
}

// --- OpenVPN status ---

export interface OpenVpnConnection {
  common_name: string;
  user_name: string;
  remote_host: string;
  virtual_addr: string;
  virtual_addr6: string;
  bytes_recv: number;
  bytes_sent: number;
  connect_time: string;
  cipher: string;
}

export interface OpenVpnServerState {
  id: number;
  name: string;
  mode: string;
  conns: OpenVpnConnection[] | null;
  routes: { common_name: string; remote_host: string; virtual_addr: string; last_time: string }[] | null;
}

export interface OpenVpnClientState {
  name: string;
  status: string;
  state_detail: string;
  connect_time: string;
  remote_host: string;
  virtual_addr: string;
}

export const fetchOpenVpnServerStates = () => list<OpenVpnServerState>('/status/openvpn/servers');
export const fetchOpenVpnClientStates = () => list<OpenVpnClientState>('/status/openvpn/clients');

export async function disconnectOpenVpnClient(server: number, connection: number): Promise<void> {
  await del('/status/openvpn/server/connection', { params: { parent_id: server, id: connection } });
}

// --- IPsec status ---

export interface IpsecChildSa {
  name: string;
  state: string;
  protocol: string;
  local_ts: string[] | null;
  remote_ts: string[] | null;
  encr_alg: string;
  integ_alg: string;
  bytes_in: number;
  bytes_out: number;
  rekey_time: number;
  life_time: number;
}

export interface IpsecSa {
  con_id: string;
  uniqueid: number;
  version: number;
  state: string;
  local_host: string;
  local_id: string;
  remote_host: string;
  remote_id: string;
  established: number;
  rekey_time: number;
  child_sas: IpsecChildSa[] | null;
}

export const fetchIpsecSas = () => list<IpsecSa>('/status/ipsec/sas');

// --- CARP and log settings ---

export interface CarpSwitches {
  enable: boolean;
  maintenance_mode: boolean;
}

export const fetchCarpSwitches = () => one<CarpSwitches>('/status/carp');

export async function saveCarpSwitches(value: CarpSwitches): Promise<void> {
  await patch('/status/carp', value);
}

export const fetchLogSettings = () => one<Raw>('/status/logs/settings');

export async function saveLogSettings(changes: Raw): Promise<void> {
  await patch('/status/logs/settings', changes);
}
