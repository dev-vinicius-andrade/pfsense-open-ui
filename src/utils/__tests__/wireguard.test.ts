import { describe, it, expect } from 'vitest';
import {
  derivePublicKey, generatePrivateKey, generatePresharedKey, isValidWireGuardKey, buildClientConfig, suggestClientAddress,
} from '../wireguard';

const b64 = (hex: string) => btoa(String.fromCharCode(...hex.match(/../g)!.map((h) => parseInt(h, 16))));

describe('wireguard keys', () => {
  it('derives the real X25519 public key (RFC 7748 vector)', () => {
    const priv = b64('77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a');
    expect(derivePublicKey(priv)).toBe(b64('8520f0098930a754748b7ddcb43ef75a0dbf3a0d26381af4eba4a98eaa9b4e6a'));
  });
  it('generates valid clamped keys', () => {
    const k = generatePrivateKey();
    expect(isValidWireGuardKey(k)).toBe(true);
    const bytes = Uint8Array.from(atob(k), (c) => c.charCodeAt(0));
    expect(bytes[0] & 7).toBe(0);
    expect(bytes[31] & 0xc0).toBe(0x40);
    expect(derivePublicKey(k)).toHaveLength(44);
    expect(isValidWireGuardKey(generatePresharedKey())).toBe(true);
  });
  it('rejects garbage', () => {
    expect(isValidWireGuardKey('nope')).toBe(false);
    expect(derivePublicKey('nope')).toBe('');
  });
});

describe('client config', () => {
  it('builds a wg-quick config', () => {
    const text = buildClientConfig({
      privateKey: 'PRIV', addresses: ['10.0.0.2/32'], dns: ['1.1.1.1'], serverPublicKey: 'PUB', presharedKey: 'PSK',
      endpoint: 'vpn.example.com:51820', allowedIps: ['0.0.0.0/0', '::/0'], keepalive: 25, mtu: 1420,
    });
    expect(text).toBe(
      '[Interface]\nPrivateKey = PRIV\nAddress = 10.0.0.2/32\nDNS = 1.1.1.1\nMTU = 1420\n\n[Peer]\nPublicKey = PUB\nPresharedKey = PSK\nAllowedIPs = 0.0.0.0/0, ::/0\nEndpoint = vpn.example.com:51820\nPersistentKeepalive = 25\n',
    );
  });
  it('suggests the next free address', () => {
    expect(suggestClientAddress(['10.0.0.1/24'], [])).toBe('10.0.0.2/32');
    expect(suggestClientAddress(['10.0.0.1/24'], ['10.0.0.2/32', '10.0.0.3/32'])).toBe('10.0.0.4/32');
    expect(suggestClientAddress(['fd00::1/64'], [])).toBe('');
  });
});
