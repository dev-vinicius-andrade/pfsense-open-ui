/**
 * The OpenVPN and IPsec settings the forms draw from a list. Keys are the REST API's own field names, so reading
 * and writing them needs no mapping beyond the value's type.
 */
import type { Field } from '@/components/shared/SpecForm';
import type { FormValues } from './openui';

type Raw = Record<string, unknown>;

/**
 * `int` left blank is not sent (the API keeps its default); `int?` and `text?` are sent as null;
 * `lines` is a list, one entry per line; `secret` is write only and blank keeps what is stored.
 */
export type Kind = 'text' | 'text?' | 'int' | 'int?' | 'bool' | 'lines' | 'multi' | 'secret';

export interface Spec {
  key: string;
  label: string;
  kind: Kind;
  group: string;
  /** Value on a new object, the API's own default. */
  init?: FormValues[string];
  options?: [string, string][];
  /** `values` also carries the main form's fields the condition looks at. */
  show?: (values: FormValues) => boolean;
  required?: boolean;
  help?: string;
}

const emptyOf = (kind: Kind): FormValues[string] => (kind === 'bool' ? false : kind === 'multi' ? [] : '');

/** Form values for a stored object, or the defaults for a new one. */
export function readSettings(specs: Spec[], raw?: Raw): FormValues {
  return Object.fromEntries(specs.map((s): [string, FormValues[string]] => {
    if (!raw) return [s.key, s.init ?? emptyOf(s.kind)];
    const v = raw[s.key];
    if (s.kind === 'secret') return [s.key, ''];
    if (s.kind === 'bool') return [s.key, v === true];
    // A choice or a required setting with nothing stored starts at the API's default.
    if ((v == null || v === '') && (s.options || s.required) && s.init !== undefined && !s.options?.some(([o]) => o === '')) return [s.key, s.init];
    const list = Array.isArray(v) ? v.map(String) : v == null || v === '' ? [] : [String(v)];
    if (s.kind === 'multi') return [s.key, list];
    if (s.kind === 'lines') return [s.key, list.join('\n')];
    return [s.key, v == null ? '' : String(v)];
  }));
}

/** The wire form of the fields that are shown. `context` holds the main form's values for the conditions. */
export function writeSettings(specs: Spec[], values: FormValues, context: FormValues = {}): Raw {
  const all = { ...context, ...values };
  const wire: Raw = {};
  for (const s of specs) {
    if (!(s.key in values) || (s.show && !s.show(all))) continue;
    const v = values[s.key];
    const text = typeof v === 'string' ? v.trim() : v;
    if (s.kind === 'bool') wire[s.key] = v === true;
    else if (s.kind === 'multi') wire[s.key] = v;
    else if (s.kind === 'lines') wire[s.key] = String(v).split(s.key === 'custom_options' ? /[\n;]/ : /[\n,]/).map((x) => x.trim()).filter(Boolean);
    else if (s.kind === 'int' || s.kind === 'int?') {
      if (text !== '') wire[s.key] = Number(text);
      else if (s.kind === 'int?') wire[s.key] = null;
    } else if (s.kind === 'secret') {
      if (text !== '') wire[s.key] = text;
    } else wire[s.key] = s.kind === 'text?' && text === '' ? null : text;
  }
  return wire;
}

/** The first problem of the shown fields, or null. */
export function settingsProblem(specs: Spec[], values: FormValues, context: FormValues = {}): string | null {
  const all = { ...context, ...values };
  for (const s of specs) {
    if (s.show && !s.show(all)) continue;
    const v = values[s.key];
    if (s.required && (v === undefined || v === '' || (Array.isArray(v) && v.length === 0))) return `${s.label} is required`;
    if ((s.kind === 'int' || s.kind === 'int?') && v !== '' && v !== undefined && !/^\d+$/.test(String(v).trim())) {
      return `${s.label} must be a whole number`;
    }
  }
  return null;
}

/** The fields of one group, as SpecForm takes them. */
export function formFields(specs: Spec[], group: string, context: FormValues): Field[] {
  return specs.filter((s) => s.group === group).map((s): Field => ({
    key: s.key,
    label: s.label,
    help: s.help,
    required: s.required,
    options: s.options,
    type: s.options ? (s.kind === 'multi' ? 'multi' : 'select') : s.kind === 'bool' ? 'check' : s.kind === 'lines' ? 'lines' : s.kind === 'secret' ? 'password' : 'text',
    show: s.show && ((values) => s.show!({ ...context, ...values })),
  }));
}

export const groupsOf = (specs: Spec[]) => [...new Set(specs.map((s) => s.group))];

// --- OpenVPN ---

const same = (values: string[]): [string, string][] => values.map((v) => [v, v]);

export const CIPHER_NAMES = ['AES-256-GCM', 'AES-192-GCM', 'AES-128-GCM', 'CHACHA20-POLY1305', 'AES-256-CBC', 'AES-192-CBC', 'AES-128-CBC'];

/** Both ciphers fields, with whatever the appliance already stores kept selectable. */
export function cipherSpecs(stored: string[]): Spec[] {
  const options = same([...new Set([...CIPHER_NAMES, ...stored.filter(Boolean)])]);
  return [
    { key: 'data_ciphers', label: 'Data Ciphers', kind: 'multi', group: 'Ciphers', init: ['AES-256-GCM', 'AES-128-GCM', 'CHACHA20-POLY1305'], options, required: true, help: 'Offered in this order' },
    { key: 'data_ciphers_fallback', label: 'Fallback Data Cipher', kind: 'text', group: 'Ciphers', init: 'AES-256-CBC', options, required: true },
  ];
}

// The package stores the client settings (DNS, NTP, WINS) for the modes with user authentication only.
const remoteAccess = (v: FormValues) => String(v.mode).startsWith('server_');
const userAuth = (v: FormValues) => v.mode === 'server_user' || v.mode === 'server_tls_user';
const tap = (v: FormValues) => v.dev_mode === 'tap';
const keepalive = (v: FormValues) => v.ping_method !== 'ping';
const ping = (v: FormValues) => v.ping_method === 'ping';
const tlsOn = (v: FormValues) => v.tlsauth_enable === true;
const bridged = (v: FormValues) => tap(v) && v.serverbridge_dhcp === true;

const DEV_MODE: Spec = { key: 'dev_mode', label: 'Device Mode', kind: 'text', group: 'Cryptography', init: 'tun', options: [['tun', 'tun (layer 3)'], ['tap', 'tap (layer 2)']] };
const KEY_DIR: Spec = { key: 'tlsauth_keydir', label: 'TLS Key Direction', kind: 'text', group: 'Cryptography', init: 'default', options: [['default', 'Default'], ['0', '0'], ['1', '1'], ['2', 'Both directions']], show: tlsOn };

const pingSpecs = (server: boolean): Spec[] => [
  { key: 'inactive_seconds', label: 'Inactivity Timeout (seconds)', kind: 'int', group: 'Keepalive', init: '300' },
  { key: 'ping_method', label: 'Ping Method', kind: 'text', group: 'Keepalive', init: 'keepalive', options: [['keepalive', 'keepalive'], ['ping', 'ping']] },
  { key: 'keepalive_interval', label: 'Keepalive Interval', kind: 'int', group: 'Keepalive', init: '10', show: keepalive },
  { key: 'keepalive_timeout', label: 'Keepalive Timeout', kind: 'int', group: 'Keepalive', init: '60', show: keepalive },
  { key: 'ping_seconds', label: 'Ping Interval (seconds)', kind: 'int', group: 'Keepalive', init: '10', show: ping },
  ...(server ? [{ key: 'ping_push', label: 'Push ping to clients', kind: 'bool', group: 'Keepalive', show: ping } as Spec] : []),
  { key: 'ping_action', label: 'Ping Restart or Exit', kind: 'text', group: 'Keepalive', init: 'ping_restart', options: [['ping_restart', 'ping-restart'], ['ping_exit', 'ping-exit']], show: ping },
  { key: 'ping_action_seconds', label: 'Restart or Exit After (seconds)', kind: 'int', group: 'Keepalive', init: '60', show: ping },
  ...(server ? [{ key: 'ping_action_push', label: 'Push restart or exit to clients', kind: 'bool', group: 'Keepalive', show: ping } as Spec] : []),
];

const advancedSpecs: Spec[] = [
  { key: 'allow_compression', label: 'Allow Compression', kind: 'text', group: 'Advanced', init: 'no', options: [['no', 'Refuse compression (safest)'], ['asym', 'Decompress only'], ['yes', 'Compress both ways']] },
  { key: 'passtos', label: 'Keep the Type-of-Service bits', kind: 'bool', group: 'Advanced' },
  { key: 'sndrcvbuf', label: 'Send/Receive Buffer', kind: 'int?', group: 'Advanced', options: [['', 'Default'], ...same(['65536', '131072', '262144', '524288', '1048576', '2097152'])] },
  { key: 'create_gw', label: 'Gateway Creation', kind: 'text', group: 'Advanced', init: 'both', options: [['both', 'IPv4 and IPv6'], ['v4only', 'IPv4 only'], ['v6only', 'IPv6 only']] },
  { key: 'verbosity_level', label: 'Verbosity Level', kind: 'int', group: 'Advanced', init: '1', options: same(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11']) },
  { key: 'custom_options', label: 'Custom Options', kind: 'lines', group: 'Advanced', help: 'One per line' },
];

const TOPOLOGY: Spec = { key: 'topology', label: 'Topology', kind: 'text', group: 'Tunnel', init: 'subnet', options: [['subnet', 'Subnet (one address per client)'], ['net30', 'net30 (isolated /30 per client)']], show: (v) => !tap(v) };

export const OPENVPN_SERVER_SPECS: Spec[] = [
  DEV_MODE,
  { key: 'tls', label: 'TLS Key', kind: 'secret', group: 'Cryptography', show: tlsOn, help: 'Blank: keep the current key, or make one' },
  { key: 'tls_type', label: 'TLS Key Usage', kind: 'text', group: 'Cryptography', init: 'auth', options: [['auth', 'Authentication'], ['crypt', 'Encryption and Authentication']], show: tlsOn },
  KEY_DIR,
  { key: 'dh_length', label: 'DH Parameter Length', kind: 'text', group: 'Cryptography', init: '2048', options: [['none', 'ECDH only'], ...same(['1024', '2048', '3072', '4096', '6144', '7680', '8192', '15360', '16384'])] },
  { key: 'ecdh_curve', label: 'ECDH Curve', kind: 'text', group: 'Cryptography', init: 'prime256v1', options: [['none', 'Default'], ...same(['prime256v1', 'secp384r1', 'secp521r1'])] },
  { key: 'cert_depth', label: 'Certificate Depth', kind: 'int?', group: 'Cryptography', init: '1', options: [['', 'Do not check'], ...same(['1', '2', '3', '4', '5'])] },
  { key: 'remote_cert_tls', label: 'Require the client certificate usage', kind: 'bool', group: 'Cryptography', init: true },
  { key: 'authmode', label: 'Authentication Backends', kind: 'lines', group: 'Authentication', init: 'Local Database', required: true, show: userAuth, help: 'Server names, one per line' },
  { key: 'strictusercn', label: 'Username must match the certificate name', kind: 'bool', group: 'Authentication', show: userAuth },
  { key: 'username_as_common_name', label: 'Use the username as common name', kind: 'bool', group: 'Authentication', show: userAuth },
  { key: 'tunnel_networkv6', label: 'IPv6 Tunnel Network', kind: 'text', group: 'Tunnel' },
  { key: 'gwredir', label: 'Redirect IPv4 Gateway (all traffic through the tunnel)', kind: 'bool', group: 'Tunnel' },
  { key: 'gwredir6', label: 'Redirect IPv6 Gateway', kind: 'bool', group: 'Tunnel' },
  { key: 'local_network', label: 'IPv4 Local Networks', kind: 'lines', group: 'Tunnel', show: (v) => v.gwredir !== true, help: 'Pushed to clients, one CIDR per line' },
  { key: 'local_networkv6', label: 'IPv6 Local Networks', kind: 'lines', group: 'Tunnel', show: (v) => v.gwredir6 !== true },
  { key: 'remote_network', label: 'IPv4 Remote Networks', kind: 'lines', group: 'Tunnel', help: 'Networks behind the other side (site-to-site), one CIDR per line' },
  { key: 'remote_networkv6', label: 'IPv6 Remote Networks', kind: 'lines', group: 'Tunnel' },
  TOPOLOGY,
  { key: 'serverbridge_dhcp', label: 'Bridge DHCP', kind: 'bool', group: 'Tunnel', show: tap },
  { key: 'serverbridge_interface', label: 'Bridge Interface', kind: 'text', group: 'Tunnel', show: bridged, required: true, help: 'e.g. lan' },
  { key: 'serverbridge_routegateway', label: 'Push the bridge as route gateway', kind: 'bool', group: 'Tunnel', show: bridged },
  { key: 'serverbridge_dhcp_start', label: 'Bridge DHCP Start', kind: 'text', group: 'Tunnel', show: bridged, required: true },
  { key: 'serverbridge_dhcp_end', label: 'Bridge DHCP End', kind: 'text', group: 'Tunnel', show: bridged, required: true },
  { key: 'client2client', label: 'Client-to-client traffic', kind: 'bool', group: 'Clients', show: remoteAccess },
  { key: 'duplicate_cn', label: 'Allow one certificate to connect more than once', kind: 'bool', group: 'Clients', show: remoteAccess },
  { key: 'connlimit', label: 'Connections per Certificate', kind: 'int?', group: 'Clients', show: (v) => remoteAccess(v) && v.duplicate_cn === true },
  { key: 'dynamic_ip', label: 'Clients may change address while connected', kind: 'bool', group: 'Clients' },
  { key: 'dns_domain', label: 'DNS Default Domain', kind: 'text', group: 'Client settings', show: userAuth },
  ...[1, 2, 3, 4].map((n): Spec => ({ key: `dns_server${n}`, label: `DNS Server ${n}`, kind: 'text', group: 'Client settings', show: userAuth })),
  { key: 'push_blockoutsidedns', label: 'Block DNS outside the tunnel (Windows)', kind: 'bool', group: 'Client settings', show: userAuth },
  { key: 'push_register_dns', label: 'Force DNS cache update (Windows)', kind: 'bool', group: 'Client settings', show: userAuth },
  { key: 'ntp_server1', label: 'NTP Server 1', kind: 'text', group: 'Client settings', show: userAuth },
  { key: 'ntp_server2', label: 'NTP Server 2', kind: 'text', group: 'Client settings', show: userAuth },
  { key: 'netbios_enable', label: 'NetBIOS over TCP/IP', kind: 'bool', group: 'Client settings', show: userAuth },
  { key: 'netbios_ntype', label: 'NetBIOS Node Type', kind: 'int', group: 'Client settings', init: '0', options: [['0', 'None'], ['1', 'b-node'], ['2', 'p-node'], ['4', 'm-node'], ['8', 'h-node']], show: (v) => v.netbios_enable === true },
  { key: 'netbios_scope', label: 'NetBIOS Scope', kind: 'text', group: 'Client settings', show: (v) => v.netbios_enable === true },
  { key: 'wins_server1', label: 'WINS Server 1', kind: 'text', group: 'Client settings', show: userAuth },
  { key: 'wins_server2', label: 'WINS Server 2', kind: 'text', group: 'Client settings', show: userAuth },
  ...pingSpecs(true),
  ...advancedSpecs,
];

const proxied = (v: FormValues) => v.proxy_authtype !== 'none';

export const OPENVPN_CLIENT_SPECS: Spec[] = [
  DEV_MODE,
  KEY_DIR,
  { key: 'remote_cert_tls', label: 'Require the server certificate usage', kind: 'bool', group: 'Cryptography', init: true },
  { key: 'auth_retry_none', label: 'Do not retry after a failed sign-in', kind: 'bool', group: 'Authentication' },
  { key: 'tunnel_networkv6', label: 'IPv6 Tunnel Network', kind: 'text', group: 'Tunnel' },
  { key: 'remote_network', label: 'IPv4 Remote Networks', kind: 'lines', group: 'Tunnel', help: 'Networks behind the server (site-to-site), one CIDR per line' },
  { key: 'remote_networkv6', label: 'IPv6 Remote Networks', kind: 'lines', group: 'Tunnel' },
  TOPOLOGY,
  { key: 'route_no_pull', label: "Don't pull routes", kind: 'bool', group: 'Tunnel' },
  { key: 'route_no_exec', label: "Don't add or remove routes", kind: 'bool', group: 'Tunnel' },
  { key: 'dns_add', label: 'Use the DNS servers the server pushes', kind: 'bool', group: 'Tunnel' },
  { key: 'local_port', label: 'Local Port', kind: 'text?', group: 'Connection', help: 'Blank: random' },
  { key: 'proxy_addr', label: 'Proxy Host or Address', kind: 'text?', group: 'Connection' },
  { key: 'proxy_port', label: 'Proxy Port', kind: 'text?', group: 'Connection' },
  { key: 'proxy_authtype', label: 'Proxy Authentication', kind: 'text', group: 'Connection', init: 'none', options: [['none', 'None'], ['basic', 'Basic'], ['ntlm', 'NTLM']] },
  { key: 'proxy_user', label: 'Proxy Username', kind: 'text', group: 'Connection', show: proxied, required: true },
  { key: 'proxy_passwd', label: 'Proxy Password', kind: 'secret', group: 'Connection', show: proxied, help: 'Blank: keep the current password' },
  { key: 'udp_fast_io', label: 'UDP fast I/O', kind: 'bool', group: 'Connection' },
  { key: 'exit_notify', label: 'Exit Notify', kind: 'text', group: 'Connection', init: 'none', options: [['none', 'Disabled'], ['1', 'Retry 1x'], ['2', 'Retry 2x'], ['3', 'Retry 3x'], ['4', 'Retry 4x'], ['5', 'Retry 5x']] },
  { key: 'use_shaper', label: 'Limit Outgoing Bandwidth (bytes per second)', kind: 'int?', group: 'Connection' },
  ...pingSpecs(false),
  ...advancedSpecs,
];

// --- IPsec ---

const ID_TYPES: [string, string][] = [
  ['address', 'IP address'], ['fqdn', 'Fully qualified domain name'], ['user_fqdn', 'User FQDN / e-mail'],
  ['asn1dn', 'ASN.1 distinguished name'], ['keyid tag', 'KeyID tag'], ['dyn_dns', 'Dynamic DNS'], ['auto', 'Automatic based on content'],
];
const anyPeer = (v: FormValues) => v.peerid_type === 'any' || v.peerid_type === 'peeraddress';

export const PHASE1_SPECS: Spec[] = [
  { key: 'myid_type', label: 'My Identifier', kind: 'text', group: 'Identifiers', init: 'myaddress', options: [['myaddress', 'My IP address'], ...ID_TYPES] },
  { key: 'myid_data', label: 'My Identifier Value', kind: 'text', group: 'Identifiers', required: true, show: (v) => v.myid_type !== 'myaddress' },
  { key: 'peerid_type', label: 'Peer Identifier', kind: 'text', group: 'Identifiers', init: 'peeraddress', options: [['peeraddress', 'Peer IP address'], ['any', 'Any'], ...ID_TYPES] },
  { key: 'peerid_data', label: 'Peer Identifier Value', kind: 'text', group: 'Identifiers', required: true, show: (v) => !anyPeer(v) },
  { key: 'rekey_time', label: 'Rekey Time (seconds)', kind: 'int', group: 'Expiration', help: 'Blank: default. Shortened when not below the lifetime' },
  { key: 'reauth_time', label: 'Reauth Time (seconds)', kind: 'int', group: 'Expiration', help: 'Blank: default. 0 turns it off' },
  { key: 'rand_time', label: 'Rand Time (seconds)', kind: 'int', group: 'Expiration', help: 'Blank: default' },
  { key: 'startaction', label: 'Child SA Start Action', kind: 'text', group: 'Advanced', init: '', options: [['', 'Default'], ['none', 'None (responder only)'], ['start', 'Initiate at start'], ['trap', 'Initiate on demand']] },
  { key: 'closeaction', label: 'Child SA Close Action', kind: 'text', group: 'Advanced', init: '', options: [['', 'Default'], ['none', 'Close and clear the SA'], ['start', 'Restart/reconnect'], ['trap', 'Close and reconnect on demand']] },
  { key: 'nat_traversal', label: 'NAT Traversal', kind: 'text', group: 'Advanced', init: 'on', options: [['on', 'Auto'], ['force', 'Force']] },
  { key: 'mobike', label: 'MOBIKE', kind: 'bool', group: 'Advanced' },
  { key: 'gw_duplicates', label: 'Allow other phase 1 entries with the same gateway', kind: 'bool', group: 'Advanced' },
  { key: 'splitconn', label: 'Split connections (one traffic selector per child SA)', kind: 'bool', group: 'Advanced' },
  { key: 'prfselect_enable', label: 'Choose the PRF of each proposal', kind: 'bool', group: 'Advanced' },
  { key: 'ikeport', label: 'Remote IKE Port', kind: 'text', group: 'Advanced', init: '500', required: true },
  { key: 'nattport', label: 'Remote NAT-T Port', kind: 'text', group: 'Advanced', init: '4500', required: true },
  { key: 'dpd_delay', label: 'DPD Delay (seconds)', kind: 'int?', group: 'Dead peer detection', init: '10', help: 'Blank: dead peer detection off' },
  { key: 'dpd_maxfail', label: 'DPD Max Failures', kind: 'int?', group: 'Dead peer detection', init: '5' },
];

const natType = (v: FormValues) => String(v.natlocalid_type ?? '');
const notRouted = (v: FormValues) => v.mode !== 'transport' && v.mode !== 'vti';

export function phase2Specs(interfaces: [string, string][]): Spec[] {
  return [
    { key: 'natlocalid_type', label: 'NAT/BINAT Translation', kind: 'text?', group: 'Translation', init: '', options: [['', 'None'], ['network', 'Network'], ['address', 'Address'], ...interfaces], show: notRouted },
    { key: 'natlocalid_address', label: 'Translation Address', kind: 'text', group: 'Translation', required: true, show: (v) => notRouted(v) && (natType(v) === 'network' || natType(v) === 'address') },
    { key: 'natlocalid_netbits', label: 'Translation Prefix Length', kind: 'int', group: 'Translation', required: true, show: (v) => notRouted(v) && natType(v) === 'network' },
    { key: 'rekey_time', label: 'Rekey Time (seconds)', kind: 'int', group: 'Expiration and keep alive', help: 'Blank: default. Shortened when not below the lifetime' },
    { key: 'rand_time', label: 'Rand Time (seconds)', kind: 'int', group: 'Expiration and keep alive', help: 'Blank: default' },
    { key: 'pinghost', label: 'Ping Host', kind: 'text', group: 'Expiration and keep alive', help: 'An address on the other side' },
    { key: 'keepalive', label: 'Check periodically that the tunnel is up (keep alive)', kind: 'bool', group: 'Expiration and keep alive' },
  ];
}
