/** Choices shared by the OpenVPN server and client forms. */

/** The API has no interface for these: they use all of them. */
export const usesEveryInterface = (protocol: string) => protocol === 'udp' || protocol === 'tcp';

export const PROTOCOL_OPTIONS = [
  { value: 'udp4', label: 'UDP on IPv4' },
  { value: 'tcp4', label: 'TCP on IPv4' },
  { value: 'udp6', label: 'UDP on IPv6' },
  { value: 'tcp6', label: 'TCP on IPv6' },
  { value: 'udp', label: 'UDP on IPv4 and IPv6, all interfaces' },
  { value: 'tcp', label: 'TCP on IPv4 and IPv6, all interfaces' },
];

export const CIPHER_OPTIONS = [
  { value: 'AES-256-GCM', label: 'AES-256-GCM' },
  { value: 'AES-128-GCM', label: 'AES-128-GCM' },
  { value: 'AES-256-CBC', label: 'AES-256-CBC' },
  { value: 'AES-128-CBC', label: 'AES-128-CBC' },
  { value: 'CHACHA20-POLY1305', label: 'ChaCha20-Poly1305' },
];

export const AUTH_DIGEST_OPTIONS = [
  { value: 'SHA512', label: 'SHA-512' },
  { value: 'SHA384', label: 'SHA-384' },
  { value: 'SHA256', label: 'SHA-256' },
  { value: 'SHA1', label: 'SHA-1' },
  { value: 'MD5', label: 'MD5' },
];

/** The appliance knows more algorithms than the forms offer; keep the stored one selectable. */
export const withCurrent = (options: { value: string; label: string }[], current: string) =>
  options.some((o) => o.value === current) ? options : [{ value: current, label: current }, ...options];

export const TUNNEL_NETWORK_PATTERN = /^(\d{1,3}(\.\d{1,3}){3}\/\d{1,2})?$/;
export const TUNNEL_NETWORK_HINT = 'Use an IPv4 network, e.g. 10.8.0.0/24';
