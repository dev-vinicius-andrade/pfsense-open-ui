import type { IpsecEncryption, IpsecProposal } from '@/api/modules/vpn';

/** AES-CBC takes key bits; AES-GCM takes the ICV length; ChaCha20 has neither. */
export const keylensOf = (name: IpsecEncryption): number[] =>
  name === 'aes' ? [128, 192, 256] : name === 'chacha20poly1305' ? [] : [128, 96, 64];

export const DEFAULT_KEYLEN: Record<IpsecEncryption, number | undefined> = {
  aes: 256,
  aes128gcm: 128,
  aes192gcm: 128,
  aes256gcm: 128,
  chacha20poly1305: undefined,
};

export const NEW_PROPOSAL: IpsecProposal = {
  encryption_algorithm: 'aes',
  keylen: 256,
  hash_algorithm: 'sha256',
  dhgroup: '14',
  prf_algorithm: 'sha256',
};
