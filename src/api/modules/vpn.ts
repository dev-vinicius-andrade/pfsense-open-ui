import { get, post, patch, del } from '@/api/client';
import type { ApiResponse } from '@/api/types';
import { adviseOnBlank, blankFields, clearBlanks } from '@/api/blankStored';
import { changedFields } from '@/api/wireDiff';
import { derivePublicKey } from '@/utils/wireguard';
import type { FormValues } from './openui';
import { OPENVPN_CLIENT_SPECS, OPENVPN_SERVER_SPECS, PHASE1_SPECS, cipherSpecs, phase2Specs, readSettings, writeSettings } from './vpnFields';

// --- Certificates ---

export interface Certificate {
  refid: string;
  descr: string;
  caref?: string;
  crt: string;
  prv?: string;
  type: 'user' | 'server' | 'CA';
}

// --- OpenVPN ---

export type OpenVpnMode = 'server_tls' | 'server_tls_user' | 'server_user' | 'p2p_tls';
/** `udp` / `tcp` listen on every interface, IPv4 and IPv6; the API has no interface for them. */
export type OpenVpnProtocol = 'udp4' | 'tcp4' | 'udp6' | 'tcp6' | 'udp' | 'tcp';
export type OpenVpnCipher = 'AES-256-GCM' | 'AES-128-GCM' | 'AES-256-CBC' | 'AES-128-CBC' | 'CHACHA20-POLY1305';
export type OpenVpnAuthDigest = 'SHA512' | 'SHA384' | 'SHA256' | 'SHA1' | 'MD5';

export interface OpenVpnServer {
  /** Position in the API's list: what PATCH and DELETE take. Not the same as `vpnid`. */
  id: number;
  /** Number pfSense gives the instance (1-based); only used to match its status. */
  vpnid: number;
  mode: OpenVpnMode;
  protocol: OpenVpnProtocol;
  interface: string;
  local_port: number;
  description: string;
  enabled: boolean;
  /** Every cipher the instance offers; `cipher` is the first. */
  data_ciphers: string[];
  cipher: OpenVpnCipher;
  auth_digest: OpenVpnAuthDigest;
  tlsauth_enable: boolean;
  certref: string;
  caref?: string;
  crlref?: string;
  maxclients?: number | null;
  topology?: 'subnet' | 'net30';
  server?: string;
  remote_network?: string;
  /** The remaining settings as form values, keyed by the API's field names. */
  settings?: FormValues;
  created_at?: string;
  updated_at?: string;
}

export interface OpenVpnServerCreateInput {
  mode: OpenVpnMode;
  protocol: OpenVpnProtocol;
  interface: string;
  local_port: number;
  description: string;
  enabled?: boolean;
  cipher: OpenVpnCipher;
  auth_digest: OpenVpnAuthDigest;
  tlsauth_enable?: boolean;
  certref: string;
  caref?: string;
  crlref?: string;
  maxclients?: number | null;
  topology?: 'subnet' | 'net30';
  server?: string;
  remote_network?: string;
  /** Wire values of the other settings; they win over the fields above. */
  extra?: Raw;
}

export interface OpenVpnServerUpdateInput extends Partial<OpenVpnServerCreateInput> {}

/** `auth` signs the control channel with the TLS key, `crypt` also encrypts it. */
export type OpenVpnTlsType = 'auth' | 'crypt';

export interface OpenVpnClient {
  /** Position in the API's list: what PATCH and DELETE take. Not the same as `vpnid`. */
  id: number;
  vpnid: number;
  /** The API only has `p2p_tls` for clients. */
  mode: OpenVpnMode;
  protocol: OpenVpnProtocol;
  interface: string;
  remote_addr: string;
  remote_port: number;
  description: string;
  enabled: boolean;
  /** Every cipher the instance offers; `cipher` is the first. */
  data_ciphers: string[];
  cipher: OpenVpnCipher;
  auth_digest: OpenVpnAuthDigest;
  /** Whether there is a TLS key. The API returns the key itself, which is dropped when the answer is read. */
  tlsauth_enable: boolean;
  tls_type?: OpenVpnTlsType;
  certref: string;
  caref?: string;
  auth_user?: string;
  tunnel_network?: string;
  settings?: FormValues;
  /** API fields stored as `''` that the API refuses to save again; see `updateOpenVpnClient`. */
  blank_fields: string[];
  created_at?: string;
  updated_at?: string;
}

export interface OpenVpnClientCreateInput {
  protocol: OpenVpnProtocol;
  interface: string;
  remote_addr: string;
  remote_port: number;
  description: string;
  enabled?: boolean;
  cipher: OpenVpnCipher;
  auth_digest: OpenVpnAuthDigest;
  tlsauth_enable?: boolean;
  /** Static key of the server. Blank on an edit means "keep the current key". */
  tls_key?: string;
  tls_type?: OpenVpnTlsType;
  /** Optional: a server may ask for a user name and password only. */
  certref?: string;
  caref: string;
  auth_user?: string;
  /** Never returned by the API. Blank on an edit means "keep the current password". */
  auth_pass?: string;
  tunnel_network?: string;
  extra?: Raw;
}

export interface OpenVpnClientUpdateInput extends Partial<OpenVpnClientCreateInput> {}

/** Derived from `/status/openvpn/servers`, which has no status field of its own. */
export interface OpenVpnServerStatus {
  vpnid: number;
  status: 'up' | 'down';
  connected_clients: number;
}

// --- WireGuard ---

export interface WireGuardTunnel {
  id: number;
  /** pfSense interface name of the tunnel (`tun_wg0`); peers reference it. */
  ifname?: string;
  name: string;
  enabled: boolean;
  listen_port: number;
  private_key: string;
  public_key: string;
  addresses: string[];
  dns_servers?: string[];
  mtu?: number;
  description: string;
  created_at?: string;
  updated_at?: string;
}

export interface WireGuardTunnelCreateInput {
  name: string;
  enabled?: boolean;
  listen_port: number;
  private_key: string;
  addresses: string[];
  dns_servers?: string[];
  mtu?: number;
  description?: string;
}

export interface WireGuardTunnelUpdateInput extends Partial<WireGuardTunnelCreateInput> {}

export interface WireGuardPeer {
  id: number;
  tunnel_id: number;
  name: string;
  enabled: boolean;
  public_key: string;
  preshared_key?: string;
  endpoint_address?: string;
  endpoint_port?: number;
  allowed_ips: string[];
  keepalive_interval?: number;
  description: string;
  created_at?: string;
  updated_at?: string;
}

export interface WireGuardPeerCreateInput {
  tunnel_id: number;
  name: string;
  enabled?: boolean;
  public_key: string;
  preshared_key?: string;
  endpoint_address?: string;
  endpoint_port?: number;
  allowed_ips: string[];
  keepalive_interval?: number;
  description?: string;
}

export interface WireGuardPeerUpdateInput extends Partial<WireGuardPeerCreateInput> {}

export interface WireGuardTunnelStatus {
  /** Interface name (`tun_wg0`), the tunnel's `ifname`. The status has no id. */
  name: string;
  status: 'up' | 'down';
}

// --- IPsec ---

/** Real API only knows `pre_shared_key` and `cert`; the UI's `rsa_signature` maps to `cert`. */
export type IpsecAuthMethod = 'pre_shared_key' | 'rsa_signature';
export type IpsecEncryption = 'aes' | 'aes128gcm' | 'aes192gcm' | 'aes256gcm' | 'chacha20poly1305';
export type IpsecHash = 'sha1' | 'sha256' | 'sha384' | 'sha512' | 'aesxcbc';
export type IpsecDhGroup = '1' | '2' | '5' | '14' | '15' | '16' | '17' | '18' | '19' | '20' | '21' | '22' | '23' | '24' | '25' | '26' | '27' | '28' | '29' | '30' | '31' | '32';
/** `tunnel_ipv6` is `tunnel6` in the API; the other names are the same. */
export type IpsecPhase2Mode = 'tunnel' | 'tunnel_ipv6' | 'transport' | 'vti';
export type IpsecPhase2Protocol = 'esp' | 'ah';
/** Key group for perfect forward secrecy; `0` turns it off. */
export type IpsecPfsGroup = '0' | IpsecDhGroup;

export type IpsecNegotiationMode = 'main' | 'aggressive';

export interface IpsecPhase1 {
  /** Position in the API's list: what PATCH and DELETE take. Not the same as `ikeid`. */
  id: number;
  /** Number pfSense gives the tunnel (1-based); phase 2 entries and the status refer to it. */
  ikeid: number;
  iketype: 'auto' | 'ikev1' | 'ikev2';
  /** Only used by IKEv1 and auto. */
  mode?: IpsecNegotiationMode;
  protocol: 'inet' | 'inet6' | 'both';
  interface: string;
  remotegw: string;
  authentication_method: IpsecAuthMethod;
  encryption_algorithm: IpsecEncryption;
  hash_algorithm: IpsecHash;
  dhgroup: IpsecDhGroup;
  /** The whole proposal list as stored; the three fields above are its first entry. */
  encryption: Raw[];
  lifetime: number;
  rekey_time?: number;
  reauth_time?: number;
  pre_shared_key?: string;
  certref?: string;
  caref?: string;
  description: string;
  enabled: boolean;
  disabled?: boolean;
  nattport?: number;
  nat_traversal?: boolean;
  settings?: FormValues;
  created_at?: string;
  updated_at?: string;
}

/** One entry of a phase 1's proposal list. */
export interface IpsecProposal {
  encryption_algorithm: IpsecEncryption;
  /** AES-CBC key bits, or the ICV length of AES-GCM; none for ChaCha20. */
  keylen?: number;
  hash_algorithm: IpsecHash;
  dhgroup: IpsecDhGroup;
  prf_algorithm: IpsecHash;
}

export interface IpsecPhase1CreateInput {
  iketype?: 'auto' | 'ikev1' | 'ikev2';
  mode?: IpsecNegotiationMode;
  protocol?: 'inet' | 'inet6' | 'both';
  interface: string;
  remotegw: string;
  authentication_method: IpsecAuthMethod;
  encryption_algorithm: IpsecEncryption;
  hash_algorithm: IpsecHash;
  dhgroup: IpsecDhGroup;
  lifetime?: number;
  pre_shared_key?: string;
  certref?: string;
  caref?: string;
  description: string;
  enabled?: boolean;
  nattport?: number;
  nat_traversal?: boolean;
  /** The whole proposal list; replaces the three single algorithm fields. */
  proposals?: IpsecProposal[];
  extra?: Raw;
}

export interface IpsecPhase1UpdateInput extends Partial<IpsecPhase1CreateInput> {}

export interface IpsecPhase2 {
  /** Position in the API's list: what PATCH and DELETE take. */
  uniqid: number;
  /** `ikeid` (not `id`) of the phase 1 it belongs to. */
  ikeid: number;
  mode: IpsecPhase2Mode;
  protocol: IpsecPhase2Protocol;
  encryption_algorithm: IpsecEncryption;
  hash_algorithm: IpsecHash;
  /** The whole lists as stored; the two fields above are their first entries. */
  encryption_options?: Raw[];
  hash_options?: string[];
  dhgroup?: IpsecPfsGroup;
  lifetime?: number;
  rekey_time?: number;
  /** `address`, `network` or the id of an interface (`lan`), which stands for its network. */
  localid_type: string;
  localid_address?: string;
  remoteid_type: 'address' | 'network';
  remoteid_address?: string;
  description: string;
  enabled: boolean;
  disabled?: boolean;
  settings?: FormValues;
  created_at?: string;
  updated_at?: string;
}

export interface IpsecPhase2CreateInput {
  ikeid: number;
  mode: IpsecPhase2Mode;
  protocol: IpsecPhase2Protocol;
  encryption_algorithm: IpsecEncryption;
  hash_algorithm: IpsecHash;
  dhgroup?: IpsecPfsGroup;
  lifetime?: number;
  localid_type: string;
  localid_address?: string;
  remoteid_type: 'address' | 'network';
  remoteid_address?: string;
  description: string;
  enabled?: boolean;
  /** Every encryption algorithm and hash offered; replace the single fields. */
  ciphers?: { name: IpsecEncryption; keylen?: number }[];
  hashes?: IpsecHash[];
  extra?: Raw;
}

export interface IpsecPhase2UpdateInput extends Partial<IpsecPhase2CreateInput> {}

export interface IpsecSaStatus {
  ikeid: number;
  phase: 1 | 2;
  status: 'established' | 'connecting' | 'disconnected';
  spi_in?: string;
  spi_out?: string;
  bytes_in?: number;
  bytes_out?: number;
  established_time?: string;
}


// --- Real pfSense REST API v2 mapping (read: normalize*, write: toWire*) ---

type Raw = Record<string, unknown>;
const asList = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : []);
const optStr = (v: unknown): string | undefined => (v == null || v === '' ? undefined : String(v));

/** Key length the real API wants next to an IPsec algorithm: AES-CBC key bits, or the ICV length (128) for AEAD ciphers. */
function ipsecKeyLen(name: string): number {
  return name === 'aes' ? 256 : 128;
}

/**
 * Puts an edited first proposal back into the stored list. The form edits only that one, so the
 * others stay, and so do its key length and PRF unless the algorithm they belong to changed.
 */
function replaceFirstProposal(stored: Raw[], edited: Raw): Raw[] {
  const [first = {}, ...others] = stored;
  const sameAlgorithm = first.encryption_algorithm_name === edited.encryption_algorithm_name;
  const sameHash = first.hash_algorithm === edited.hash_algorithm;
  return [
    {
      ...edited,
      encryption_algorithm_keylen: sameAlgorithm ? first.encryption_algorithm_keylen : edited.encryption_algorithm_keylen,
      prf_algorithm: sameHash && first.prf_algorithm ? first.prf_algorithm : edited.prf_algorithm,
    },
    ...others,
  ];
}

/** Real phase 1 lists its algorithms in `encryption[]`; the UI edits only the first entry. */
export function normalizeIpsecPhase1(raw: Raw): IpsecPhase1 {
  const encryption = (Array.isArray(raw.encryption) ? raw.encryption : []) as Raw[];
  const enc = encryption[0] as Raw | undefined;
  const auth = raw.authentication_method === 'cert' ? 'rsa_signature' : 'pre_shared_key';
  return {
    id: Number(raw.id),
    ikeid: Number(raw.ikeid),
    iketype: (raw.iketype as IpsecPhase1['iketype']) ?? 'auto',
    mode: raw.mode === 'main' || raw.mode === 'aggressive' ? raw.mode : undefined,
    protocol: raw.protocol === 'inet6' || raw.protocol === 'both' ? raw.protocol : 'inet',
    interface: String(raw.interface ?? ''),
    remotegw: String(raw.remote_gateway ?? ''),
    authentication_method: auth,
    encryption_algorithm: (enc?.encryption_algorithm_name as IpsecEncryption) ?? 'aes',
    hash_algorithm: (enc?.hash_algorithm as IpsecHash) ?? 'sha256',
    dhgroup: String(enc?.dhgroup ?? '14') as IpsecDhGroup,
    encryption,
    lifetime: Number(raw.lifetime ?? 28800),
    rekey_time: raw.rekey_time != null ? Number(raw.rekey_time) : undefined,
    reauth_time: raw.reauth_time != null ? Number(raw.reauth_time) : undefined,
    certref: optStr(raw.certref),
    caref: optStr(raw.caref),
    description: String(raw.descr ?? ''),
    enabled: !raw.disabled,
    disabled: Boolean(raw.disabled),
    nattport: raw.nattport != null ? Number(raw.nattport) : undefined,
    nat_traversal: raw.nat_traversal === 'on' || raw.nat_traversal === 'force',
    settings: readSettings(PHASE1_SPECS, raw),
  };
}

export const readProposals = (encryption: Raw[]): IpsecProposal[] =>
  encryption.map((e) => ({
    encryption_algorithm: String(e.encryption_algorithm_name ?? 'aes') as IpsecEncryption,
    keylen: e.encryption_algorithm_keylen == null || e.encryption_algorithm_keylen === '' ? undefined : Number(e.encryption_algorithm_keylen),
    hash_algorithm: String(e.hash_algorithm ?? 'sha256') as IpsecHash,
    dhgroup: String(e.dhgroup ?? 14) as IpsecDhGroup,
    prf_algorithm: String(e.prf_algorithm || e.hash_algorithm || 'sha256') as IpsecHash,
  }));

const wireProposal = (p: IpsecProposal): Raw => ({
  encryption_algorithm_name: p.encryption_algorithm,
  ...(p.encryption_algorithm !== 'chacha20poly1305' && p.keylen ? { encryption_algorithm_keylen: p.keylen } : {}),
  hash_algorithm: p.hash_algorithm,
  dhgroup: Number(p.dhgroup),
  prf_algorithm: p.prf_algorithm,
});

/**
 * pfSense refuses a lifetime that is not longer than the rekey and reauthentication times, which the
 * form does not show. Pull them down with it, in the proportions of the API's defaults.
 */
function fitTimers(wire: Raw, storedRekey = 25920, storedReauth = 0, lifetime = Number(wire.lifetime)): Raw {
  if (!lifetime) return wire;
  const rekeyTime = wire.rekey_time != null ? Number(wire.rekey_time) : storedRekey;
  const reauthTime = wire.reauth_time != null ? Number(wire.reauth_time) : storedReauth;
  if (rekeyTime >= lifetime) {
    wire.rekey_time = Math.floor(lifetime * 0.9);
    wire.rand_time = Math.floor(lifetime * 0.1);
  }
  if (reauthTime >= lifetime) wire.reauth_time = Math.floor(lifetime * 0.9);
  return wire;
}

export function toWireIpsecPhase1(input: Partial<IpsecPhase1CreateInput>): Raw {
  const wire: Raw = {};
  if (input.iketype !== undefined) wire.iketype = input.iketype;
  // `mode` does not exist for IKEv2 and is required for the other two.
  if (input.iketype === 'ikev1' || input.iketype === 'auto') wire.mode = input.mode ?? 'main';
  if (input.protocol !== undefined) wire.protocol = input.protocol;
  if (input.interface !== undefined) wire.interface = input.interface;
  if (input.remotegw !== undefined) wire.remote_gateway = input.remotegw;
  if (input.authentication_method !== undefined) {
    wire.authentication_method = input.authentication_method === 'pre_shared_key' ? 'pre_shared_key' : 'cert';
  }
  // The API never returns the key and refuses an empty one: blank means "keep the current key".
  if (input.pre_shared_key) wire.pre_shared_key = input.pre_shared_key;
  if (input.certref) wire.certref = input.certref;
  if (input.caref) wire.caref = input.caref;
  if (input.lifetime !== undefined) wire.lifetime = input.lifetime;
  if (input.description !== undefined) wire.descr = input.description;
  if (input.enabled !== undefined) wire.disabled = !input.enabled;
  if (input.nat_traversal !== undefined) wire.nat_traversal = input.nat_traversal ? 'on' : undefined;
  if (input.nattport !== undefined) wire.nattport = String(input.nattport);
  if (input.encryption_algorithm !== undefined || input.hash_algorithm !== undefined || input.dhgroup !== undefined) {
    const name = input.encryption_algorithm ?? 'aes';
    wire.encryption = [
      {
        encryption_algorithm_name: name,
        encryption_algorithm_keylen: ipsecKeyLen(name),
        hash_algorithm: input.hash_algorithm ?? 'sha256',
        dhgroup: Number(input.dhgroup ?? 14),
        prf_algorithm: input.hash_algorithm ?? 'sha256',
      },
    ];
  }
  if (input.proposals) wire.encryption = input.proposals.map(wireProposal);
  Object.assign(wire, input.extra);
  return wire;
}

const joinNet = (addr: unknown, bits: unknown) =>
  addr == null || addr === '' ? undefined : bits == null || bits === '' ? String(addr) : `${String(addr)}/${String(bits)}`;
const splitNet = (v: string | undefined): { address?: string; netbits?: number } => {
  if (!v) return {};
  const [address, bits] = v.split('/');
  return bits ? { address, netbits: Number(bits) } : { address };
};

export function normalizeIpsecPhase2(raw: Raw): IpsecPhase2 {
  const enc = (Array.isArray(raw.encryption_algorithm_option) ? raw.encryption_algorithm_option[0] : undefined) as Raw | undefined;
  const hash = asList(raw.hash_algorithm_option)[0] ?? 'hmac_sha256';
  const modeMap: Record<string, IpsecPhase2Mode> = { tunnel: 'tunnel', tunnel6: 'tunnel_ipv6', transport: 'transport', vti: 'vti' };
  // Transport mode has no networks: null when created, but `''` once the API has saved an edit.
  const lt = String(raw.localid_type || 'network');
  const rt = String(raw.remoteid_type || 'network') as IpsecPhase2['remoteid_type'];
  return {
    uniqid: Number(raw.id ?? 0),
    ikeid: Number(raw.ikeid ?? 0),
    mode: modeMap[String(raw.mode)] ?? 'tunnel',
    protocol: raw.protocol === 'ah' ? 'ah' : 'esp',
    encryption_algorithm: (enc?.name as IpsecEncryption) ?? 'aes',
    hash_algorithm: hash.replace(/^hmac_/, '') as IpsecHash,
    encryption_options: (Array.isArray(raw.encryption_algorithm_option) ? raw.encryption_algorithm_option : []) as Raw[],
    hash_options: asList(raw.hash_algorithm_option),
    dhgroup: raw.pfsgroup != null ? (String(raw.pfsgroup) as IpsecPfsGroup) : undefined,
    lifetime: raw.lifetime != null ? Number(raw.lifetime) : undefined,
    rekey_time: raw.rekey_time != null ? Number(raw.rekey_time) : undefined,
    localid_type: lt,
    localid_address: joinNet(raw.localid_address, raw.localid_netbits),
    remoteid_type: rt,
    remoteid_address: joinNet(raw.remoteid_address, raw.remoteid_netbits),
    description: String(raw.descr ?? ''),
    enabled: !raw.disabled,
    disabled: Boolean(raw.disabled),
    settings: readSettings(phase2Specs([]), raw),
  };
}

export function toWireIpsecPhase2(input: Partial<IpsecPhase2CreateInput>): Raw {
  const wire: Raw = {};
  if (input.ikeid !== undefined) wire.ikeid = input.ikeid;
  if (input.mode !== undefined) wire.mode = input.mode === 'tunnel_ipv6' ? 'tunnel6' : input.mode;
  if (input.protocol !== undefined) wire.protocol = input.protocol;
  if (input.description !== undefined) wire.descr = input.description;
  if (input.enabled !== undefined) wire.disabled = !input.enabled;
  if (input.lifetime !== undefined) wire.lifetime = input.lifetime;
  if (input.dhgroup !== undefined) wire.pfsgroup = Number(input.dhgroup);
  // Authentication Header does not encrypt: the field does not exist for it.
  if (input.encryption_algorithm !== undefined && input.protocol !== 'ah') {
    const name = input.encryption_algorithm;
    // ChaCha20 has one key length, so the API has no `keylen` for it.
    wire.encryption_algorithm_option = [name === 'chacha20poly1305' ? { name } : { name, keylen: ipsecKeyLen(name) }];
  }
  if (input.hash_algorithm !== undefined) {
    wire.hash_algorithm_option = [input.hash_algorithm === 'aesxcbc' ? 'aesxcbc' : `hmac_${input.hash_algorithm}`];
  }
  // Transport mode protects the traffic between the two gateways, so it has no networks.
  if (input.mode !== 'transport') {
    Object.assign(wire, phase2Side('localid', input.localid_type, input.localid_address));
    Object.assign(wire, phase2Side('remoteid', input.remoteid_type, input.remoteid_address));
  }
  if (input.ciphers && input.protocol !== 'ah') {
    wire.encryption_algorithm_option = input.ciphers.map(({ name, keylen }) => (name === 'chacha20poly1305' || !keylen ? { name } : { name, keylen }));
  }
  if (input.hashes) wire.hash_algorithm_option = input.hashes.map((h) => (h === 'aesxcbc' ? h : `hmac_${h}`));
  Object.assign(wire, input.extra);
  return wire;
}

/** One end of the tunnel. Only `network` has a prefix length, and an interface has no address either. */
function phase2Side(side: 'localid' | 'remoteid', type: string | undefined, value: string | undefined): Raw {
  const wire: Raw = {};
  if (type !== undefined) wire[`${side}_type`] = type;
  if (value === undefined || (type !== undefined && type !== 'network' && type !== 'address')) return wire;
  const { address, netbits } = splitNet(value);
  wire[`${side}_address`] = address;
  if (netbits !== undefined && type !== 'address') wire[`${side}_netbits`] = netbits;
  return wire;
}

function normalizeOpenVpnCommon(raw: Raw) {
  const ciphers = asList(raw.data_ciphers);
  const proto = String(raw.protocol ?? 'UDP4').toLowerCase();
  return {
    id: Number(raw.id),
    vpnid: Number(raw.vpnid),
    mode: (raw.mode as OpenVpnMode) ?? 'server_tls',
    protocol: proto as OpenVpnProtocol,
    interface: String(raw.interface ?? ''),
    description: String(raw.description ?? ''),
    enabled: !raw.disable,
    data_ciphers: ciphers,
    cipher: (ciphers[0] ?? raw.data_ciphers_fallback ?? 'AES-256-GCM') as OpenVpnCipher,
    auth_digest: String(raw.digest ?? 'SHA256') as OpenVpnAuthDigest,
    certref: String(raw.certref ?? ''),
    caref: optStr(raw.caref),
  };
}

export function normalizeOpenVpnServer(raw: Raw): OpenVpnServer {
  return {
    ...normalizeOpenVpnCommon(raw),
    // `tls` (the key) is never returned; `use_tls` says whether there is one.
    tlsauth_enable: Boolean(raw.use_tls),
    local_port: Number(raw.local_port ?? 1194),
    maxclients: raw.maxclients != null ? Number(raw.maxclients) : undefined,
    topology: raw.topology === 'net30' ? 'net30' : 'subnet',
    server: optStr(raw.tunnel_network),
    remote_network: asList(raw.remote_network).join(', ') || undefined,
    settings: readSettings([...cipherSpecs([]), ...OPENVPN_SERVER_SPECS], raw),
  };
}

/**
 * Client fields that take null but not `''`. `auth_pass` only counts when the API is set to expose sensitive
 * fields; normally it is missing from the answer, and null would erase a password that may be there.
 */
const OPENVPN_CLIENT_NULLABLE = ['local_port', 'proxy_addr', 'proxy_port', 'auth_user', 'auth_pass', 'tls', 'certref'];

export function normalizeOpenVpnClient(raw: Raw): OpenVpnClient {
  return {
    ...normalizeOpenVpnCommon(raw),
    // Clients have no `use_tls`, and their key is not hidden by the API: only note that there is one.
    tlsauth_enable: Boolean(raw.tls),
    tls_type: raw.tls_type === 'auth' || raw.tls_type === 'crypt' ? raw.tls_type : undefined,
    remote_addr: String(raw.server_addr ?? ''),
    remote_port: Number(raw.server_port ?? 1194),
    auth_user: optStr(raw.auth_user),
    tunnel_network: optStr(raw.tunnel_network),
    settings: readSettings([...cipherSpecs([]), ...OPENVPN_CLIENT_SPECS], raw),
    blank_fields: blankFields(raw, OPENVPN_CLIENT_NULLABLE),
  };
}

function toWireOpenVpnCommon(input: Raw): Raw {
  const wire: Raw = {};
  if (input.mode !== undefined) wire.mode = input.mode;
  if (input.protocol !== undefined) wire.protocol = String(input.protocol).toUpperCase();
  if (input.interface) wire.interface = input.interface;
  if (input.description !== undefined) wire.description = input.description;
  if (input.enabled !== undefined) wire.disable = !input.enabled;
  if (input.cipher !== undefined) {
    wire.data_ciphers = [input.cipher];
    wire.data_ciphers_fallback = input.cipher;
  }
  if (input.auth_digest !== undefined) wire.digest = input.auth_digest;
  if (input.certref !== undefined) wire.certref = input.certref;
  if (input.caref !== undefined) wire.caref = input.caref;
  return wire;
}

export function toWireOpenVpnServer(input: Partial<OpenVpnServerCreateInput>): Raw {
  const wire = toWireOpenVpnCommon(input as Raw);
  if (input.tlsauth_enable !== undefined) {
    wire.use_tls = input.tlsauth_enable;
    // The API makes a key when none is sent. Only sent with the switch, so `tls-crypt` setups are left alone.
    if (input.tlsauth_enable) wire.tls_type = 'auth';
  }
  if (input.local_port !== undefined) wire.local_port = String(input.local_port);
  if (input.maxclients !== undefined) wire.maxclients = input.maxclients;
  if (input.topology !== undefined) wire.topology = input.topology;
  if (input.server !== undefined) wire.tunnel_network = input.server;
  if (input.remote_network !== undefined) {
    wire.remote_network = input.remote_network.split(',').map((x) => x.trim()).filter(Boolean);
  }
  Object.assign(wire, input.extra);
  return wire;
}

export function toWireOpenVpnClient(input: Partial<OpenVpnClientCreateInput>): Raw {
  const wire = toWireOpenVpnCommon(input as Raw);
  if (input.remote_addr !== undefined) wire.server_addr = input.remote_addr;
  if (input.remote_port !== undefined) wire.server_port = String(input.remote_port);
  // These take null when there is none, never `''`.
  if (input.certref !== undefined) wire.certref = input.certref || null;
  if (input.auth_user !== undefined) wire.auth_user = input.auth_user || null;
  // Without a user name the API drops the password.
  if (input.auth_pass) wire.auth_pass = input.auth_pass;
  if (input.tlsauth_enable === false) wire.tls = null;
  if (input.tlsauth_enable) {
    // Unlike for a server the API makes no key: it has to be the one of the server.
    if (input.tls_key) wire.tls = input.tls_key;
    wire.tls_type = input.tls_type ?? 'auth';
  }
  if (input.tunnel_network !== undefined) wire.tunnel_network = input.tunnel_network;
  Object.assign(wire, input.extra);
  return wire;
}


// --- WireGuard (real API: tunnel `descr`/`listenport`/`privatekey`/`addresses[{address,mask}]`,
//     peer `tun`/`endpoint`/`port`/`publickey`/`allowedips[{address,mask}]`) ---

const netList = (v: unknown): string[] =>
  Array.isArray(v)
    ? v.map((n) => {
        const o = n as Raw;
        return o.mask != null && o.mask !== '' ? `${String(o.address)}/${String(o.mask)}` : String(o.address);
      })
    : [];

const toNetList = (cidrs: string[]) =>
  cidrs.map((c) => {
    const [address, mask] = c.split('/');
    return mask ? { address, mask: Number(mask) } : { address };
  });

export function normalizeWireGuardTunnel(raw: Raw): WireGuardTunnel {
  if ('listen_port' in raw) return raw as unknown as WireGuardTunnel;
  const privateKey = String(raw.privatekey ?? '');
  const descr = String(raw.descr ?? '');
  return {
    id: Number(raw.id ?? 0),
    ifname: optStr(raw.name),
    name: descr || String(raw.name ?? ''),
    enabled: Boolean(raw.enabled ?? true),
    listen_port: Number(raw.listenport ?? 51820),
    private_key: privateKey,
    public_key: String(raw.publickey ?? derivePublicKey(privateKey)),
    addresses: netList(raw.addresses),
    mtu: raw.mtu != null ? Number(raw.mtu) : undefined,
    description: descr,
  };
}

export function toWireWireGuardTunnel(input: Partial<WireGuardTunnelCreateInput>): Raw {
  const wire: Raw = {};
  if (input.name !== undefined || input.description !== undefined) wire.descr = input.description || input.name || '';
  if (input.enabled !== undefined) wire.enabled = input.enabled;
  if (input.listen_port !== undefined) wire.listenport = String(input.listen_port);
  // The API never returns the private key, so an edit that leaves it blank must not overwrite it.
  if (input.private_key) wire.privatekey = input.private_key;
  if (input.mtu !== undefined) wire.mtu = input.mtu;
  if (input.addresses !== undefined) wire.addresses = toNetList(input.addresses);
  return wire;
}

export function normalizeWireGuardPeer(raw: Raw, tunnels: WireGuardTunnel[] = []): WireGuardPeer {
  if ('tunnel_id' in raw) return raw as unknown as WireGuardPeer;
  const tunnel = tunnels.find((t) => t.ifname === raw.tun);
  const descr = String(raw.descr ?? '');
  return {
    id: Number(raw.id ?? 0),
    tunnel_id: tunnel?.id ?? -1,
    name: descr || String(raw.publickey ?? '').slice(0, 8),
    enabled: Boolean(raw.enabled ?? true),
    public_key: String(raw.publickey ?? ''),
    preshared_key: optStr(raw.presharedkey),
    endpoint_address: optStr(raw.endpoint),
    endpoint_port: raw.port != null && raw.port !== '' ? Number(raw.port) : undefined,
    allowed_ips: netList(raw.allowedips),
    keepalive_interval: raw.persistentkeepalive != null ? Number(raw.persistentkeepalive) : undefined,
    description: descr,
  };
}

export function toWireWireGuardPeer(input: Partial<WireGuardPeerCreateInput>, tunnels: WireGuardTunnel[] = []): Raw {
  const wire: Raw = {};
  if (input.tunnel_id !== undefined) {
    const ifname = tunnels.find((t) => t.id === input.tunnel_id)?.ifname;
    if (ifname) wire.tun = ifname;
  }
  if (input.name !== undefined || input.description !== undefined) wire.descr = input.description || input.name || '';
  if (input.enabled !== undefined) wire.enabled = input.enabled;
  if (input.public_key !== undefined) wire.publickey = input.public_key;
  if (input.preshared_key !== undefined) wire.presharedkey = input.preshared_key;
  // The API rejects '' for endpoint/port; null clears them.
  if (input.endpoint_address !== undefined) {
    wire.endpoint = input.endpoint_address || null;
    wire.port = input.endpoint_address && input.endpoint_port != null ? String(input.endpoint_port) : null;
  } else if (input.endpoint_port !== undefined) {
    wire.port = String(input.endpoint_port);
  }
  if (input.allowed_ips !== undefined) wire.allowedips = toNetList(input.allowed_ips);
  if (input.keepalive_interval !== undefined) wire.persistentkeepalive = input.keepalive_interval;
  return wire;
}

// --- Query Keys ---

export const vpnQueryKeys = {
  openvpnServers: ['vpn', 'openvpn', 'servers'] as const,
  openvpnServer: (id: number) => ['vpn', 'openvpn', 'server', id] as const,
  openvpnClients: ['vpn', 'openvpn', 'clients'] as const,
  openvpnClient: (id: number) => ['vpn', 'openvpn', 'client', id] as const,
  openvpnStatus: ['vpn', 'openvpn', 'status'] as const,
  wireguardTunnels: ['vpn', 'wireguard', 'tunnels'] as const,
  wireguardTunnel: (id: number) => ['vpn', 'wireguard', 'tunnel', id] as const,
  wireguardPeers: ['vpn', 'wireguard', 'peers'] as const,
  wireguardPeer: (id: number) => ['vpn', 'wireguard', 'peer', id] as const,
  wireguardStatus: ['vpn', 'wireguard', 'status'] as const,
  ipsecPhase1s: ['vpn', 'ipsec', 'phase1s'] as const,
  ipsecPhase1: (id: number) => ['vpn', 'ipsec', 'phase1', id] as const,
  ipsecPhase2s: ['vpn', 'ipsec', 'phase2s'] as const,
  ipsecPhase2: (id: number) => ['vpn', 'ipsec', 'phase2', id] as const,
  ipsecSaStatus: ['vpn', 'ipsec', 'sa-status'] as const,
  certificates: ['system', 'certificates'] as const,
  certificateAuthorities: ['system', 'certificate-authorities'] as const,
};

// --- Certificate API ---

export async function fetchCertificates(): Promise<ApiResponse<Certificate[]>> {
  return get<ApiResponse<Certificate[]>>('/system/certificates');
}

export type CertificateAuthority = Pick<Certificate, 'refid' | 'descr'>;

export async function fetchCertificateAuthorities(): Promise<ApiResponse<CertificateAuthority[]>> {
  return get<ApiResponse<CertificateAuthority[]>>('/system/certificate_authorities');
}

/** What an edit changes on the wire. The cipher the form shows is the first of a list; the rest of it stays. */
function openVpnChanges(stored: { data_ciphers: string[] }, before: Raw, after: Raw, wholeList: boolean): Raw {
  const changes = changedFields(before, after);
  // A form that shows both cipher fields sends them as they are.
  if (wholeList) return changes;
  if (changes.data_ciphers) {
    changes.data_ciphers = [...new Set([...(changes.data_ciphers as string[]), ...stored.data_ciphers.slice(1)])];
  }
  // Without an input for the fallback cipher it only gets a value on create.
  delete changes.data_ciphers_fallback;
  return changes;
}

/** The stored object with its other settings in wire form, to compare an edit that carries them against. */
const stored = <T extends { settings?: FormValues }>(object: T, specs: Parameters<typeof writeSettings>[0], context: object) => ({
  ...object,
  extra: object.settings && writeSettings([...cipherSpecs([]), ...specs], object.settings, context as FormValues),
});

// --- OpenVPN Server API ---

/** Optional in the pfSense web interface, where blank means the DHCP of the bridged network is used. */
const BRIDGE_RANGE_ADVICE =
  'This server bridges DHCP without an address range, and the REST API cannot save it like that. In the pfSense web interface, ' +
  'open VPN > OpenVPN > Servers and fill in "Server Bridge DHCP Start" and "Server Bridge DHCP End", or make this change there.';

export async function fetchOpenVpnServers(): Promise<ApiResponse<OpenVpnServer[]>> {
  const response = await get<ApiResponse<Raw[]>>('/vpn/openvpn/servers');
  return { ...response, data: (response.data ?? []).map(normalizeOpenVpnServer) };
}

export async function fetchOpenVpnServer(id: number): Promise<ApiResponse<OpenVpnServer>> {
  const response = await get<ApiResponse<Raw>>('/vpn/openvpn/server', { params: { id } });
  return { ...response, data: normalizeOpenVpnServer(response.data) };
}

export async function createOpenVpnServer(
  input: OpenVpnServerCreateInput,
): Promise<ApiResponse<OpenVpnServer>> {
  return post<ApiResponse<OpenVpnServer>>('/vpn/openvpn/server', {
    dev_mode: 'tun',
    dh_length: '2048',
    ecdh_curve: 'prime256v1',
    ...toWireOpenVpnServer(input),
  });
}

export async function updateOpenVpnServer(
  server: OpenVpnServer,
  input: OpenVpnServerUpdateInput,
): Promise<ApiResponse<OpenVpnServer>> {
  const request = patch<ApiResponse<OpenVpnServer>>('/vpn/openvpn/server', {
    id: server.id,
    ...openVpnChanges(server, toWireOpenVpnServer(input.extra ? stored(server, OPENVPN_SERVER_SPECS, server) : server), toWireOpenVpnServer(input), Boolean(input.extra?.data_ciphers)),
  });
  return adviseOnBlank(request, { serverbridge_dhcp_start: BRIDGE_RANGE_ADVICE, serverbridge_dhcp_end: BRIDGE_RANGE_ADVICE });
}

export async function deleteOpenVpnServer(id: number): Promise<ApiResponse<null>> {
  return del<ApiResponse<null>>('/vpn/openvpn/server', { params: { id } });
}

// --- OpenVPN Client API ---

export async function fetchOpenVpnClients(): Promise<ApiResponse<OpenVpnClient[]>> {
  const response = await get<ApiResponse<Raw[]>>('/vpn/openvpn/clients');
  return { ...response, data: (response.data ?? []).map(normalizeOpenVpnClient) };
}

export async function fetchOpenVpnClient(id: number): Promise<ApiResponse<OpenVpnClient>> {
  const response = await get<ApiResponse<Raw>>('/vpn/openvpn/client', { params: { id } });
  return { ...response, data: normalizeOpenVpnClient(response.data) };
}

/** The answer to a write holds the TLS key in clear text, so it is read like a list entry. */
const savedOpenVpnClient = (response: ApiResponse<Raw>): ApiResponse<OpenVpnClient> => ({
  ...response,
  data: normalizeOpenVpnClient(response.data ?? {}),
});

export async function createOpenVpnClient(
  input: OpenVpnClientCreateInput,
): Promise<ApiResponse<OpenVpnClient>> {
  return savedOpenVpnClient(
    await post<ApiResponse<Raw>>('/vpn/openvpn/client', { mode: 'p2p_tls', dev_mode: 'tun', ...toWireOpenVpnClient(input) }),
  );
}

export async function updateOpenVpnClient(
  client: OpenVpnClient,
  input: OpenVpnClientUpdateInput,
): Promise<ApiResponse<OpenVpnClient>> {
  const before = toWireOpenVpnClient(input.extra ? stored(client, OPENVPN_CLIENT_SPECS, client) : client);
  // The stored key is not known here; it only has to differ from null for "off" to count as a change.
  if (client.tlsauth_enable) before.tls = 'stored';
  const request = patch<ApiResponse<Raw>>('/vpn/openvpn/client', {
    id: client.id,
    // Besides the pfSense web interface, the API itself writes `''` for a client without TLS key.
    ...clearBlanks(client.blank_fields),
    ...openVpnChanges(client, before, toWireOpenVpnClient(input), Boolean(input.extra?.data_ciphers)),
  });
  return savedOpenVpnClient(
    await adviseOnBlank(request, {
      auth_pass:
        'The stored password of this client is empty, and the REST API cannot save a username without one. ' +
        'Enter the password, or clear the username if the server does not ask for it.',
    }),
  );
}

export async function deleteOpenVpnClient(id: number): Promise<ApiResponse<null>> {
  return del<ApiResponse<null>>('/vpn/openvpn/client', { params: { id } });
}

// --- OpenVPN Status API ---

/**
 * The API lists the enabled multi-client servers only. When pfSense cannot reach a server's daemon, it answers a
 * single connection named `[error]` instead of the connections.
 */
export function normalizeOpenVpnServerStatus(raw: Raw): OpenVpnServerStatus {
  const connections = (Array.isArray(raw.conns) ? raw.conns : []) as Raw[];
  const failed = connections.some((c) => c.common_name === '[error]');
  return {
    vpnid: Number(raw.vpnid),
    status: failed ? 'down' : 'up',
    connected_clients: failed ? 0 : connections.length,
  };
}

export async function fetchOpenVpnServerStatus(): Promise<ApiResponse<OpenVpnServerStatus[]>> {
  const response = await get<ApiResponse<Raw[]>>('/status/openvpn/servers');
  return { ...response, data: (response.data ?? []).map(normalizeOpenVpnServerStatus) };
}

// --- WireGuard Tunnel API ---

export async function fetchWireGuardTunnels(): Promise<ApiResponse<WireGuardTunnel[]>> {
  const response = await get<ApiResponse<Raw[]>>('/vpn/wireguard/tunnels');
  return { ...response, data: (response.data ?? []).map(normalizeWireGuardTunnel) };
}

export async function fetchWireGuardTunnel(id: number): Promise<ApiResponse<WireGuardTunnel>> {
  const response = await get<ApiResponse<Raw>>('/vpn/wireguard/tunnel', { params: { id } });
  return { ...response, data: normalizeWireGuardTunnel(response.data) };
}

export async function createWireGuardTunnel(
  input: WireGuardTunnelCreateInput,
): Promise<ApiResponse<WireGuardTunnel>> {
  return post<ApiResponse<WireGuardTunnel>>('/vpn/wireguard/tunnel', toWireWireGuardTunnel(input));
}

export async function updateWireGuardTunnel(
  id: number,
  input: WireGuardTunnelUpdateInput,
): Promise<ApiResponse<WireGuardTunnel>> {
  return patch<ApiResponse<WireGuardTunnel>>('/vpn/wireguard/tunnel', { id, ...toWireWireGuardTunnel(input) });
}

export async function deleteWireGuardTunnel(id: number): Promise<ApiResponse<null>> {
  return del<ApiResponse<null>>('/vpn/wireguard/tunnel', { params: { id } });
}

// --- WireGuard Peer API ---

export async function fetchWireGuardPeers(): Promise<ApiResponse<WireGuardPeer[]>> {
  const [response, tunnels] = await Promise.all([
    get<ApiResponse<Raw[]>>('/vpn/wireguard/peers'),
    fetchWireGuardTunnels(),
  ]);
  return { ...response, data: (response.data ?? []).map((p) => normalizeWireGuardPeer(p, tunnels.data)) };
}

export async function fetchWireGuardPeer(id: number): Promise<ApiResponse<WireGuardPeer>> {
  const [response, tunnels] = await Promise.all([
    get<ApiResponse<Raw>>('/vpn/wireguard/peer', { params: { id } }),
    fetchWireGuardTunnels(),
  ]);
  return { ...response, data: normalizeWireGuardPeer(response.data, tunnels.data) };
}

export async function createWireGuardPeer(
  input: WireGuardPeerCreateInput,
): Promise<ApiResponse<WireGuardPeer>> {
  const tunnels = await fetchWireGuardTunnels();
  return post<ApiResponse<WireGuardPeer>>('/vpn/wireguard/peer', toWireWireGuardPeer(input, tunnels.data));
}

export async function updateWireGuardPeer(
  id: number,
  input: WireGuardPeerUpdateInput,
): Promise<ApiResponse<WireGuardPeer>> {
  const tunnels = await fetchWireGuardTunnels();
  return patch<ApiResponse<WireGuardPeer>>('/vpn/wireguard/peer', { id, ...toWireWireGuardPeer(input, tunnels.data) });
}

export async function deleteWireGuardPeer(id: number): Promise<ApiResponse<null>> {
  return del<ApiResponse<null>>('/vpn/wireguard/peer', { params: { id } });
}

export async function applyWireGuardChanges(): Promise<ApiResponse<null>> {
  return post<ApiResponse<null>>('/vpn/wireguard/apply');
}

// --- WireGuard Status API ---

export async function fetchWireGuardTunnelStatus(): Promise<ApiResponse<WireGuardTunnelStatus[]>> {
  const response = await get<ApiResponse<WireGuardTunnelStatus[]>>('/status/wireguard/tunnels');
  // The answer nests the peers with their pre-shared keys; only what is shown is kept.
  return { ...response, data: (response.data ?? []).map(({ name, status }) => ({ name, status })) };
}

// --- IPsec Phase 1 API ---

export async function fetchIpsecPhase1s(): Promise<ApiResponse<IpsecPhase1[]>> {
  const response = await get<ApiResponse<Raw[]>>('/vpn/ipsec/phase1s');
  return { ...response, data: (response.data ?? []).map(normalizeIpsecPhase1) };
}

export async function fetchIpsecPhase1(id: number): Promise<ApiResponse<IpsecPhase1>> {
  const response = await get<ApiResponse<Raw>>('/vpn/ipsec/phase1', { params: { id } });
  return { ...response, data: normalizeIpsecPhase1(response.data) };
}

export async function createIpsecPhase1(
  input: IpsecPhase1CreateInput,
): Promise<ApiResponse<IpsecPhase1>> {
  return post<ApiResponse<IpsecPhase1>>('/vpn/ipsec/phase1', fitTimers({
    myid_type: 'myaddress',
    peerid_type: 'peeraddress',
    ...toWireIpsecPhase1(input),
  }));
}

const identifierAdvice = (label: string) =>
  `This tunnel has no value for "${label}", and the REST API cannot save it like that. In the pfSense web interface, ` +
  'open VPN > IPsec, edit the phase 1 and enter one, or make this change there.';

export async function updateIpsecPhase1(
  phase1: IpsecPhase1,
  input: IpsecPhase1UpdateInput,
): Promise<ApiResponse<IpsecPhase1>> {
  const before = toWireIpsecPhase1({
    ...phase1,
    proposals: input.proposals && readProposals(phase1.encryption),
    extra: input.extra && phase1.settings && writeSettings(PHASE1_SPECS, phase1.settings),
  });
  const changes = changedFields(before, toWireIpsecPhase1(input));
  if (changes.encryption && !input.proposals) {
    changes.encryption = replaceFirstProposal(phase1.encryption, (changes.encryption as Raw[])[0]);
  }
  fitTimers(changes, phase1.rekey_time, phase1.reauth_time);
  return adviseOnBlank(patch<ApiResponse<IpsecPhase1>>('/vpn/ipsec/phase1', { id: phase1.id, ...changes }), {
    myid_data: identifierAdvice('My identifier'),
    peerid_data: identifierAdvice('Peer identifier'),
  });
}

export async function deleteIpsecPhase1(id: number): Promise<ApiResponse<null>> {
  return del<ApiResponse<null>>('/vpn/ipsec/phase1', { params: { id } });
}

// --- IPsec Phase 2 API ---

/** What the API assumes for a phase 2 without a rekey time (its default lifetime is 3600). */
const PHASE2_REKEY_TIME = 3240;

export async function fetchIpsecPhase2s(): Promise<ApiResponse<IpsecPhase2[]>> {
  const response = await get<ApiResponse<Raw[]>>('/vpn/ipsec/phase2s');
  return { ...response, data: (response.data ?? []).map(normalizeIpsecPhase2) };
}

export async function fetchIpsecPhase2(id: number): Promise<ApiResponse<IpsecPhase2>> {
  const response = await get<ApiResponse<Raw>>('/vpn/ipsec/phase2', { params: { id } });
  return { ...response, data: normalizeIpsecPhase2(response.data) };
}

export async function createIpsecPhase2(
  input: IpsecPhase2CreateInput,
): Promise<ApiResponse<IpsecPhase2>> {
  // Unset settings are left out of a create; the API's defaults are the same.
  const extra = Object.fromEntries(Object.entries(input.extra ?? {}).filter(([, v]) => v !== null && v !== '' && v !== false));
  return post<ApiResponse<IpsecPhase2>>('/vpn/ipsec/phase2', fitTimers(toWireIpsecPhase2({ ...input, extra }), PHASE2_REKEY_TIME));
}

export async function updateIpsecPhase2(
  phase2: IpsecPhase2,
  input: IpsecPhase2UpdateInput,
): Promise<ApiResponse<IpsecPhase2>> {
  const before = toWireIpsecPhase2({
    ...phase2,
    ciphers: input.ciphers && (phase2.encryption_options ?? []).map((o) => ({ name: o.name as IpsecEncryption, keylen: o.keylen == null ? undefined : Number(o.keylen) })),
    hashes: input.hashes && (phase2.hash_options ?? []).map((h) => h.replace(/^hmac_/, '') as IpsecHash),
    extra: input.extra && phase2.settings && writeSettings(phase2Specs([]), phase2.settings, { mode: phase2.mode }),
  });
  // The stock GUI stores no hash next to a GCM cipher, but the API refuses to save without one.
  if (phase2.hash_options?.length === 0) delete before.hash_algorithm_option;
  const changes = changedFields(before, toWireIpsecPhase2(input));
  // Without the whole lists only the first algorithm of each is edited; the others stay.
  if (changes.encryption_algorithm_option && !input.ciphers) {
    const [first] = changes.encryption_algorithm_option as Raw[];
    changes.encryption_algorithm_option = [first, ...(phase2.encryption_options ?? []).slice(1).filter((o) => o.name !== first.name)];
  }
  if (changes.hash_algorithm_option && !input.hashes) {
    const [first] = changes.hash_algorithm_option as string[];
    changes.hash_algorithm_option = [first, ...(phase2.hash_options ?? []).slice(1).filter((h) => h !== first)];
  }
  // The API checks the stored timers on every save, also when the lifetime stays as it is.
  fitTimers(changes, phase2.rekey_time ?? PHASE2_REKEY_TIME, 0, input.lifetime ?? phase2.lifetime ?? 3600);
  // A PATCH of an entry without NAT/BINAT makes the API store `''` as its NAT type, which it refuses on the next
  // PATCH; null means the same and is accepted. Read now, because the list on screen may be from before the last
  // save, and null would also remove NAT that was set in the stock GUI since.
  const { data: stored } = await get<ApiResponse<Raw>>('/vpn/ipsec/phase2', { params: { id: phase2.uniqid } });
  if (stored.natlocalid_type === '' && !('natlocalid_type' in changes)) changes.natlocalid_type = null;
  return patch<ApiResponse<IpsecPhase2>>('/vpn/ipsec/phase2', { id: phase2.uniqid, ...changes });
}

export async function deleteIpsecPhase2(id: number): Promise<ApiResponse<null>> {
  return del<ApiResponse<null>>('/vpn/ipsec/phase2', { params: { id } });
}

// --- IPsec Apply ---

export async function applyIpsecChanges(): Promise<ApiResponse<null>> {
  return post<ApiResponse<null>>('/vpn/ipsec/apply');
}

// --- IPsec SA Status API ---

/**
 * The API lists IKE SAs named `con<ikeid>`, each with its child SAs; the tabs and badges want one row per phase.
 * Rows that already have an `ikeid` are passed through.
 */
export function normalizeIpsecSas(raw: Raw[]): IpsecSaStatus[] {
  return raw.flatMap((sa): IpsecSaStatus[] => {
    if (typeof sa.ikeid === 'number') return [sa as unknown as IpsecSaStatus];
    const ikeid = Number(/^con(\d+)/.exec(String(sa.con_id ?? ''))?.[1]);
    if (!ikeid) return [];
    const state = String(sa.state ?? '').toUpperCase();
    const phase1: IpsecSaStatus = { ikeid, phase: 1, status: state === 'ESTABLISHED' ? 'established' : state === 'CONNECTING' ? 'connecting' : 'disconnected' };
    const children = (Array.isArray(sa.child_sas) ? (sa.child_sas as Raw[]) : [])
      .filter((child) => String(child.state).toUpperCase() === 'INSTALLED')
      .map((): IpsecSaStatus => ({ ikeid, phase: 2, status: 'established' }));
    return [phase1, ...children];
  });
}

export async function fetchIpsecSaStatus(): Promise<ApiResponse<IpsecSaStatus[]>> {
  const response = await get<ApiResponse<Raw[]>>('/status/ipsec/sas');
  return { ...response, data: normalizeIpsecSas(response.data ?? []) };
}