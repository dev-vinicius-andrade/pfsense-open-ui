import type { CertificateSigningRequestInput } from '@/api/modules/system';

/** pfSense marks these curves as usable by its own services; the API takes every curve of OpenSSL. */
export const CURVES = [
  { value: 'prime256v1', label: 'prime256v1 (P-256)' },
  { value: 'secp384r1', label: 'secp384r1 (P-384)' },
  { value: 'secp521r1', label: 'secp521r1 (P-521)' },
];
export const KEY_LENGTHS = [2048, 3072, 4096];
export const DIGESTS = ['sha256', 'sha384', 'sha512'];

export const EMPTY_CSR = {
  descr: '',
  type: 'server' as 'server' | 'user',
  keytype: 'RSA' as 'RSA' | 'ECDSA',
  keylen: 2048,
  ecname: 'prime256v1',
  digest_alg: 'sha256',
  dn_commonname: '',
  dns: '',
  ips: '',
  dn_country: '',
  dn_state: '',
  dn_city: '',
  dn_organization: '',
  dn_organizationalunit: '',
};
export type CsrForm = typeof EMPTY_CSR;

const words = (text: string) => text.split(/[\s,]+/).filter(Boolean);

/** What pfSense would refuse, said before the request is sent. The firewall checks the names and addresses. */
export function checkCsr(form: CsrForm): Partial<Record<keyof CsrForm, string>> {
  const errors: Partial<Record<keyof CsrForm, string>> = {};
  if (!form.descr.trim()) errors.descr = 'Name is required';
  else if (/[?><&/"']/.test(form.descr)) errors.descr = 'Cannot contain ? > < & / " or \'';
  if (!form.dn_commonname.trim()) errors.dn_commonname = 'Common name is required';
  if (words(form.dns).some((name) => name.includes('*'))) errors.dns = 'The API does not accept wildcard names';
  if (form.dn_country.trim() && !/^[a-z]{2}$/i.test(form.dn_country.trim())) errors.dn_country = 'Two letters, such as US';
  return errors;
}

/** Empty optional parts are left out: the API refuses an empty text. */
export function toCsrInput(form: CsrForm): CertificateSigningRequestInput {
  const optional = (text: string) => text.trim() || undefined;
  return {
    descr: form.descr.trim(),
    type: form.type,
    digest_alg: form.digest_alg,
    dn_commonname: form.dn_commonname.trim(),
    dn_dns_sans: words(form.dns),
    dn_ip_sans: words(form.ips),
    dn_country: optional(form.dn_country)?.toUpperCase(),
    dn_state: optional(form.dn_state),
    dn_city: optional(form.dn_city),
    dn_organization: optional(form.dn_organization),
    dn_organizationalunit: optional(form.dn_organizationalunit),
    ...(form.keytype === 'RSA' ? { keytype: 'RSA', keylen: form.keylen } : { keytype: 'ECDSA', ecname: form.ecname }),
  };
}
