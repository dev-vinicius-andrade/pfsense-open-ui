import type { Gre, GreInput, InterfaceConfig, LaggHash, LaggProtocol } from '@/api/modules/interfaces';
import { FAMILY_LABELS, addressFamily } from '@/pages/system/routing/ipFamily';

// Rules of the API models `InterfaceLAGG`, `InterfaceGRE` and `InterfaceGroup`, plus the ones only the stock GUI has
// (marked), so most refusals show at the field before anything is sent.

export const LAGG_PROTOCOLS: { value: LaggProtocol; label: string }[] = [
  { value: 'lacp', label: 'LACP' },
  { value: 'failover', label: 'Failover' },
  { value: 'loadbalance', label: 'Load balance' },
  { value: 'roundrobin', label: 'Round robin' },
  { value: 'none', label: 'None (no traffic)' },
];

export const LAGG_HASHES: { value: LaggHash; label: string }[] = [
  { value: 'l2', label: 'Layer 2 (MAC addresses)' },
  { value: 'l3', label: 'Layer 3 (IP addresses)' },
  { value: 'l4', label: 'Layer 4 (ports)' },
  { value: 'l2,l3', label: 'Layers 2 and 3' },
  { value: 'l2,l4', label: 'Layers 2 and 4' },
  { value: 'l3,l4', label: 'Layers 3 and 4' },
  { value: 'l2,l3,l4', label: 'Layers 2, 3 and 4' },
];

/** What the GRE form holds: numbers as typed, `''` for "not set". */
export interface GreForm {
  if: string;
  remote: string;
  descr: string;
  staticRoute: boolean;
  local4: string;
  remote4: string;
  bits4: string;
  local6: string;
  remote6: string;
  bits6: string;
}

export const greForm = (gre: Gre | null): GreForm => ({
  if: gre?.if ?? '',
  remote: gre?.remote_addr ?? '',
  descr: gre?.descr ?? '',
  staticRoute: gre?.add_static_route ?? false,
  local4: gre?.tunnel_local_addr ?? '',
  remote4: gre?.tunnel_remote_addr ?? '',
  bits4: String(gre?.tunnel_remote_net ?? 32),
  local6: gre?.tunnel_local_addr6 ?? '',
  remote6: gre?.tunnel_remote_addr6 ?? '',
  bits6: String(gre?.tunnel_remote_net6 ?? 128),
});

export const greInput = (form: GreForm): GreInput => ({
  if: form.if,
  remote_addr: form.remote.trim(),
  descr: form.descr,
  add_static_route: form.staticRoute,
  tunnel_local_addr: form.local4.trim(),
  tunnel_remote_addr: form.remote4.trim(),
  tunnel_remote_net: Number(form.bits4),
  tunnel_local_addr6: form.local6.trim(),
  tunnel_remote_addr6: form.remote6.trim(),
  tunnel_remote_net6: Number(form.bits6),
});

const isWhole = (value: string, max: number) => /^\d+$/.test(value.trim()) && Number(value) >= 1 && Number(value) <= max;

export function greProblems(form: GreForm, parent?: InterfaceConfig): Partial<Record<keyof GreForm, string>> {
  const problems: Partial<Record<keyof GreForm, string>> = {};
  const outer = addressFamily(form.remote.trim());
  if (!outer) problems.remote = 'Must be an IP address';
  if (!form.if) problems.if = 'Parent interface is required';
  // The API saves such a tunnel without a word, but pfSense cannot create its device.
  else if (outer && parent && (outer === 'inet' ? parent.ipv4_type : parent.ipv6_type) === 'none') {
    problems.if = `${parent.descr} has no ${FAMILY_LABELS[outer]} address to reach the remote address from`;
  }

  // A remote address without a local one would be dropped by the API without a word.
  const used4 = Boolean(form.local4.trim() || form.remote4.trim());
  const used6 = Boolean(form.local6.trim() || form.remote6.trim());
  if (used4) {
    if (addressFamily(form.local4.trim()) !== 'inet') problems.local4 = 'Must be an IPv4 address';
    if (addressFamily(form.remote4.trim()) !== 'inet') problems.remote4 = 'Must be an IPv4 address';
    if (!isWhole(form.bits4, 32)) problems.bits4 = 'Must be 1-32';
  }
  if (used6) {
    if (addressFamily(form.local6.trim()) !== 'inet6') problems.local6 = 'Must be an IPv6 address';
    if (addressFamily(form.remote6.trim()) !== 'inet6') problems.remote6 = 'Must be an IPv6 address';
    if (!isWhole(form.bits6, 128)) problems.bits6 = 'Must be 1-128';
  }
  if (!used4 && !used6) problems.local4 = 'Enter the tunnel addresses for IPv4, IPv6 or both';
  return problems;
}

/** `taken` holds the ids and names of the interfaces and the names of the other groups and the aliases (stock GUI only). */
export function groupNameProblem(name: string, taken: string[]): string {
  if (!name) return 'Name is required';
  if (name.length > 15) return 'Must be 15 characters or less';
  if (!/^\w+$/.test(name)) return 'Only letters, digits and _ are allowed';
  if (name.startsWith('pkg_')) return 'Must not start with pkg_';
  // Stock GUI only: FreeBSD does not take an interface group whose name ends in a digit, and the API does not check it.
  if (/^\d|\d$/.test(name)) return 'Must not start or end with a digit';
  return taken.some((other) => other.toLowerCase() === name.toLowerCase()) ? 'This name is already used by an interface, a group or an alias' : '';
}
