/** Certificate authorities, issued certificates and revocation lists (REST API v2, `/system/...`). */
import { get, post, patch, del } from '../client';
import type { ApiResponse } from '../types';
import { companion } from '../companion';

export interface CertificateAuthority {
  id: number;
  refid: string;
  descr: string;
  /** The authority that signed this one, for an intermediate. */
  caref?: string | null;
  crt: string;
  trust: boolean;
  randomserial: boolean;
  serial?: number;
}

export interface RevokedCertificate {
  id: number;
  parent_id: number;
  certref?: string | null;
  serial?: string | null;
  reason: number;
  revoke_time: number;
}

export interface RevocationList {
  id: number;
  refid: string;
  descr: string;
  caref: string;
  /** `internal` lists are made and signed by this firewall; `existing` ones were imported. */
  method: 'internal' | 'existing';
  lifetime?: number | null;
  /** The list itself (PEM). */
  text?: string | null;
  cert?: RevokedCertificate[] | null;
}

/** Key and subject of something the firewall generates. */
export interface KeyAndSubject {
  descr: string;
  keytype: 'RSA' | 'ECDSA';
  keylen?: number;
  ecname?: string;
  digest_alg: string;
  lifetime: number;
  dn_commonname: string;
  dn_country?: string;
  dn_state?: string;
  dn_city?: string;
  dn_organization?: string;
  dn_organizationalunit?: string;
}

export interface GenerateAuthorityInput extends KeyAndSubject {
  trust: boolean;
  randomserial: boolean;
  is_intermediate: boolean;
  caref?: string;
}

export interface GenerateCertificateInput extends KeyAndSubject {
  caref: string;
  type: 'server' | 'user';
  dn_dns_sans: string[];
  dn_ip_sans: string[];
}

export interface SignRequestInput {
  descr: string;
  caref: string;
  csr: string;
  digest_alg: string;
  lifetime: number;
  type: 'server' | 'user';
  dn_dns_sans: string[];
  dn_ip_sans: string[];
}

export interface ImportAuthorityInput {
  descr: string;
  crt: string;
  prv?: string;
  trust: boolean;
  randomserial: boolean;
}

export interface RenewOptions {
  reusekey: boolean;
  reuseserial: boolean;
  strictsecurity: boolean;
}

export type NewRevocationList =
  | { descr: string; caref: string; method: 'internal'; lifetime: number }
  | { descr: string; caref: string; method: 'existing'; text: string };

/** The revocation reasons of RFC 5280 that pfSense offers. */
export const REVOCATION_REASONS = [
  { value: 0, label: 'Unspecified' },
  { value: 1, label: 'Key compromise' },
  { value: 2, label: 'CA compromise' },
  { value: 3, label: 'Affiliation changed' },
  { value: 4, label: 'Superseded' },
  { value: 5, label: 'Cessation of operation' },
  { value: 6, label: 'Certificate hold' },
  { value: 9, label: 'Privilege withdrawn' },
];

export const certificateQueryKeys = {
  authorities: ['system', 'authorities'] as const,
  revocationLists: ['system', 'crls'] as const,
};

/** Private keys come back when "expose sensitive fields" is on; they are dropped before anything can keep them. */
function withoutKey<T>(row: T): T {
  const { prv: _prv, ...rest } = row as T & { prv?: unknown };
  return rest as T;
}

export async function fetchAuthorities(): Promise<CertificateAuthority[]> {
  const response = await get<ApiResponse<CertificateAuthority[]>>('/system/certificate_authorities');
  return (response.data ?? []).map(withoutKey);
}

export async function generateAuthority(input: GenerateAuthorityInput): Promise<void> {
  await post('/system/certificate_authority/generate', input);
}

export async function importAuthority(input: ImportAuthorityInput): Promise<void> {
  await post('/system/certificate_authority', input);
}

export async function renewAuthority(caref: string, options: RenewOptions): Promise<void> {
  await post('/system/certificate_authority/renew', { caref, ...options });
}

/** pfSense refuses while the authority is in use. Its revocation lists go with it. */
export async function deleteAuthority(id: number): Promise<void> {
  await del('/system/certificate_authority', { params: { id } });
}

export async function generateCertificate(input: GenerateCertificateInput): Promise<void> {
  await post('/system/certificate/generate', input);
}

export async function signRequest(input: SignRequestInput): Promise<void> {
  await post('/system/certificate/signing_request/sign', input);
}

export async function renewCertificate(certref: string, options: RenewOptions): Promise<void> {
  await post('/system/certificate/renew', { certref, ...options });
}

/** The certificate and its key as a PKCS#12 archive. The key only leaves the firewall inside this file. */
export async function exportPkcs12(certref: string, passphrase: string): Promise<Blob> {
  try {
    const response = await post<unknown>(
      '/system/certificate/pkcs12/export',
      { certref, passphrase, encryption: 'high' },
      { responseType: 'blob', headers: { Accept: 'application/octet-stream' } },
    );
    // The demo answers with JSON.
    return response instanceof Blob ? response : new Blob(['Demo PKCS#12 archive']);
  } catch (error) {
    // A refusal arrives as a blob too: unwrap it so its reason can be shown.
    const response = (error as { response?: { data?: unknown } }).response;
    if (response?.data instanceof Blob) {
      try {
        response.data = JSON.parse(await response.data.text());
      } catch {
        // Not JSON: the transport error stands.
      }
    }
    throw error;
  }
}

export async function fetchRevocationLists(): Promise<RevocationList[]> {
  const response = await get<ApiResponse<RevocationList[]>>('/system/crls');
  return (response.data ?? []).map((list) => ({ ...list, cert: (list.cert ?? []).map(withoutKey) }));
}

export async function createRevocationList(input: NewRevocationList): Promise<void> {
  await post('/system/crl', input);
}

export async function deleteRevocationList(id: number): Promise<void> {
  await del('/system/crl', { params: { id } });
}

export async function revokeCertificate(listId: number, certref: string, reason: number): Promise<void> {
  await post('/system/crl/revoked_certificate', { parent_id: listId, certref, reason });
}

export async function unrevokeCertificate(listId: number, id: number): Promise<void> {
  await del('/system/crl/revoked_certificate', { params: { parent_id: listId, id } });
}

export interface AuthorityChanges {
  descr: string;
  trust: boolean;
  randomserial: boolean;
  /** The next serial number; unused with random serials. */
  serial: number;
  /** Only to replace the certificate or the key. */
  crt?: string;
  prv?: string;
}

export async function updateAuthority(id: number, changes: AuthorityChanges): Promise<void> {
  await patch('/system/certificate_authority', { id, ...changes });
}

/** The data of an imported list is replaced with `replaceRevocationText`; this API cannot change it. */
export async function updateRevocationList(id: number, changes: { descr: string; lifetime?: number }): Promise<void> {
  await patch('/system/crl', { id, ...changes });
}

/** Through `companion/`: PATCH cannot change `text`. */
export async function replaceRevocationText(crlref: string, text: string): Promise<void> {
  await companion(post('/openui/certificate/revocation_list', { crlref, text }));
}

/** Through `companion/`: adds the signed certificate to a pending request and links its authority. */
export async function completeSigningRequest(certref: string, crt: string): Promise<void> {
  await companion(post('/openui/certificate/complete', { certref, crt }));
}
