/** Algorithms pfSense offers for both IPsec phases (`$p1_*` and `$p2_*` in its ipsec.inc). */

export const ENCRYPTION_OPTIONS = [
  { value: 'aes', label: 'AES-CBC' },
  { value: 'aes128gcm', label: 'AES-128-GCM' },
  { value: 'aes192gcm', label: 'AES-192-GCM' },
  { value: 'aes256gcm', label: 'AES-256-GCM' },
  { value: 'chacha20poly1305', label: 'ChaCha20-Poly1305' },
];

export const HASH_OPTIONS = [
  { value: 'sha1', label: 'SHA-1' },
  { value: 'sha256', label: 'SHA-256' },
  { value: 'sha384', label: 'SHA-384' },
  { value: 'sha512', label: 'SHA-512' },
  { value: 'aesxcbc', label: 'AES-XCBC' },
];

export const DH_GROUP_OPTIONS = [
  { value: '1', label: 'Group 1 (768 bit)' },
  { value: '2', label: 'Group 2 (1024 bit)' },
  { value: '5', label: 'Group 5 (1536 bit)' },
  { value: '14', label: 'Group 14 (2048 bit)' },
  { value: '15', label: 'Group 15 (3072 bit)' },
  { value: '16', label: 'Group 16 (4096 bit)' },
  { value: '17', label: 'Group 17 (6144 bit)' },
  { value: '18', label: 'Group 18 (8192 bit)' },
  { value: '19', label: 'Group 19 (ECP 256)' },
  { value: '20', label: 'Group 20 (ECP 384)' },
  { value: '21', label: 'Group 21 (ECP 521)' },
  { value: '22', label: 'Group 22 (MODP 1024+160)' },
  { value: '23', label: 'Group 23 (MODP 2048+224)' },
  { value: '24', label: 'Group 24 (MODP 2048+256)' },
  { value: '25', label: 'Group 25' },
  { value: '26', label: 'Group 26' },
  { value: '27', label: 'Group 27' },
  { value: '28', label: 'Group 28' },
  { value: '29', label: 'Group 29' },
  { value: '30', label: 'Group 30' },
  { value: '31', label: 'Group 31' },
  { value: '32', label: 'Group 32' },
];
