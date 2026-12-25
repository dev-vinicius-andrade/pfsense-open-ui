import { z } from 'zod';
import type { IpFamily } from '@/api/modules/routing';

const isIpv4 = (value: string) => z.ipv4().safeParse(value).success;
// pfSense writes link-local addresses with their interface (`fe80::1%em0`).
const isIpv6 = (value: string) => z.ipv6().safeParse(value.replace(/%[\w.]+$/, '')).success;

/** The family of an IP address, or null when it is not one. */
export function addressFamily(value: string): IpFamily | null {
  if (isIpv4(value)) return 'inet';
  return isIpv6(value) ? 'inet6' : null;
}

/** The family of a subnet in CIDR notation, or null when it is not one. */
export function subnetFamily(value: string): IpFamily | null {
  if (z.cidrv4().safeParse(value).success) return 'inet';
  return z.cidrv6().safeParse(value).success ? 'inet6' : null;
}

export const FAMILY_LABELS: Record<IpFamily, string> = { inet: 'IPv4', inet6: 'IPv6' };
