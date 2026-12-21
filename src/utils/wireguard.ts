import { x25519 } from '@noble/curves/ed25519.js';

const toBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
};

const fromBase64 = (value: string): Uint8Array | null => {
  try {
    const binary = atob(value.trim());
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return bytes.length === 32 ? bytes : null;
  } catch {
    return null;
  }
};

/** A WireGuard key is 32 bytes, base64 encoded (44 chars ending in `=`). */
export function isValidWireGuardKey(value: string | undefined): boolean {
  return !!value && fromBase64(value) !== null;
}

/** Random Curve25519 private key, clamped the way `wg genkey` does. */
export function generatePrivateKey(): string {
  const key = x25519.utils.randomSecretKey();
  key[0] &= 248;
  key[31] &= 127;
  key[31] |= 64;
  return toBase64(key);
}

export function generatePresharedKey(): string {
  const key = new Uint8Array(32);
  crypto.getRandomValues(key);
  return toBase64(key);
}

/** Real X25519 public key for a private key; '' when the private key is not valid. */
export function derivePublicKey(privateKey: string | undefined): string {
  const bytes = privateKey ? fromBase64(privateKey) : null;
  return bytes ? toBase64(x25519.getPublicKey(bytes)) : '';
}

export interface ClientConfigInput {
  privateKey: string;
  addresses: string[];
  dns?: string[];
  mtu?: number;
  serverPublicKey: string;
  presharedKey?: string;
  endpoint?: string;
  allowedIps: string[];
  keepalive?: number;
}

/** wg-quick / WireGuard mobile app config text for a client of a pfSense tunnel. */
export function buildClientConfig(c: ClientConfigInput): string {
  const lines = ['[Interface]', `PrivateKey = ${c.privateKey}`, `Address = ${c.addresses.join(', ')}`];
  if (c.dns?.length) lines.push(`DNS = ${c.dns.join(', ')}`);
  if (c.mtu) lines.push(`MTU = ${c.mtu}`);
  lines.push('', '[Peer]', `PublicKey = ${c.serverPublicKey}`);
  if (c.presharedKey) lines.push(`PresharedKey = ${c.presharedKey}`);
  lines.push(`AllowedIPs = ${c.allowedIps.join(', ')}`);
  if (c.endpoint) lines.push(`Endpoint = ${c.endpoint}`);
  if (c.keepalive) lines.push(`PersistentKeepalive = ${c.keepalive}`);
  return `${lines.join('\n')}\n`;
}

/** Next free host address in a tunnel's subnet (e.g. 10.0.0.1/24 with 10.0.0.2/32 used -> 10.0.0.3/32). IPv4 only. */
export function suggestClientAddress(tunnelAddresses: string[], usedAllowedIps: string[]): string {
  const base = tunnelAddresses.find((a) => /^\d+\.\d+\.\d+\.\d+\/\d+$/.test(a));
  if (!base) return '';
  const [ip, maskStr] = base.split('/');
  const mask = Number(maskStr);
  if (mask < 8 || mask > 30) return '';
  const toInt = (a: string) => a.split('.').reduce((n, o) => n * 256 + Number(o), 0);
  const toIp = (n: number) => [24, 16, 8, 0].map((s) => Math.floor(n / 2 ** s) % 256).join('.');
  const size = 2 ** (32 - mask);
  const network = Math.floor(toInt(ip) / size) * size;
  const used = new Set([toInt(ip), ...usedAllowedIps.filter((a) => /^\d+\.\d+\.\d+\.\d+/.test(a)).map((a) => toInt(a.split('/')[0]))]);
  for (let n = network + 1; n < network + size - 1; n++) {
    if (!used.has(n)) return `${toIp(n)}/32`;
  }
  return '';
}
