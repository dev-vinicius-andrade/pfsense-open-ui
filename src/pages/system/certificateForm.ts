import type { KeyAndSubject } from '@/api/modules/certificates';
import { checkCsr, toCsrInput, EMPTY_CSR, type CsrForm } from './csrForm';

/** What the generate dialogs edit: the fields of a signing request plus a lifetime in days. */
export type KeyForm = CsrForm & { lifetime: string };

export const EMPTY_KEY_FORM: KeyForm = { ...EMPTY_CSR, lifetime: '3650' };

export const words = (text: string) => text.split(/[\s,]+/).filter(Boolean);

export function checkLifetime(value: string): string | undefined {
  const days = Number(value);
  return Number.isInteger(days) && days >= 1 && days <= 12000 ? undefined : 'A number of days from 1 to 12000';
}

export function checkKeyForm(form: KeyForm): Partial<Record<keyof KeyForm, string>> {
  const errors: Partial<Record<keyof KeyForm, string>> = checkCsr(form);
  const lifetime = checkLifetime(form.lifetime);
  if (lifetime) errors.lifetime = lifetime;
  return errors;
}

const PLACE = ['dn_country', 'dn_state', 'dn_city', 'dn_organization', 'dn_organizationalunit'] as const;

/**
 * An authority needs every name field: the REST API hands the empty ones to OpenSSL, which refuses them.
 * Certificates and signing requests do not.
 */
export function checkAuthorityForm(form: KeyForm): Partial<Record<keyof KeyForm, string>> {
  const errors = checkKeyForm(form);
  for (const name of PLACE) if (!form[name].trim()) errors[name] ??= 'Required for an authority';
  return errors;
}

export function toKeyAndSubject(form: KeyForm): KeyAndSubject {
  const { type: _type, dn_dns_sans: _dns, dn_ip_sans: _ips, ...rest } = toCsrInput(form);
  return { ...(rest as Omit<KeyAndSubject, 'lifetime'>), lifetime: Number(form.lifetime) };
}
