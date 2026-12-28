/** Bulk import of aliases: the parsing and checks of pfSense's `firewall_aliases_import.php`. */
import type { AliasInput, AliasType } from '@/api/modules/firewall';

export type ImportKind = 'ip' | 'port';

export interface ImportResult {
  input?: AliasInput;
  errors: string[];
}

const ipv4ToNumber = (ip: string): number | null => {
  const parts = ip.split('.');
  if (parts.length !== 4 || !parts.every((p) => /^\d{1,3}$/.test(p) && Number(p) <= 255)) return null;
  return parts.reduce((sum, p) => sum * 256 + Number(p), 0);
};
const numberToIpv4 = (n: number) => [24, 16, 8, 0].map((s) => Math.floor(n / 2 ** s) % 256).join('.');

/** The fewest subnets that cover exactly `from`..`to`. */
export function rangeToSubnets(from: number, to: number): string[] {
  const subnets: string[] = [];
  let start = Math.min(from, to);
  const end = Math.max(from, to);
  while (start <= end) {
    let bits = 32;
    while (bits > 0 && start % 2 ** (33 - bits) === 0 && start + 2 ** (33 - bits) - 1 <= end) bits -= 1;
    subnets.push(`${numberToIpv4(start)}/${bits}`);
    start += 2 ** (32 - bits);
  }
  return subnets;
}

const isIpv6 = (v: string) => v.includes(':') && /^[0-9a-f:.]+$/i.test(v);
const isAddress = (v: string) => ipv4ToNumber(v) !== null || isIpv6(v);
const isSubnet = (v: string) => {
  const [address, bits, ...rest] = v.split('/');
  return rest.length === 0 && /^\d{1,3}$/.test(bits ?? '') && isAddress(address) && Number(bits) <= (isIpv6(address) ? 128 : 32);
};
const isHostname = (v: string) => /^([a-z0-9_]([a-z0-9_-]*[a-z0-9_])?\.)*[a-z0-9_]([a-z0-9_-]*[a-z0-9_])?\.?$/i.test(v) && !/^[\d.]+$/.test(v);
const isPortOrRange = (v: string) => {
  const ports = v.split(':');
  return ports.length <= 2 && ports.every((p) => /^\d+$/.test(p) && Number(p) >= 1 && Number(p) <= 65535);
};

export function parseAliasImport(kind: ImportKind, name: string, description: string, text: string, existing: string[]): ImportResult {
  const errors: string[] = [];
  if (!/^[A-Za-z0-9_]+$/.test(name)) errors.push('The name may only have letters, numbers and _.');
  if (existing.includes(name)) errors.push('An alias with this name already exists.');

  const entries: [address: string, detail: string][] = [];
  let network = false;
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const space = trimmed.search(/\s/);
    const value = space < 0 ? trimmed : trimmed.slice(0, space);
    const detail = space < 0 ? '' : trimmed.slice(space).trim();
    if (detail.length >= 200) errors.push(`Descriptions must be shorter than 200 characters (line of ${value}).`);
    else if (detail.includes('||') || detail.startsWith('|') || detail.endsWith('|')) {
      errors.push(`A description cannot start or end with | or contain || (line of ${value}).`);
    } else if (kind === 'port') {
      if (isPortOrRange(value)) entries.push([value, detail]);
      else errors.push(`${value} is not a valid port or port range.`);
    } else {
      const ends = value.split('-');
      const from = ipv4ToNumber(ends[0]);
      const to = ipv4ToNumber(ends[1] ?? '');
      if (ends.length === 2 && from !== null && to !== null) {
        for (const subnet of rangeToSubnets(from, to)) entries.push([subnet, detail]);
        network = true;
      } else if (ends.length === 2 && isIpv6(ends[0]) && isIpv6(ends[1])) {
        errors.push(`IPv6 address ranges are not supported (${value}).`);
      } else if (isSubnet(value)) {
        entries.push([value, detail]);
        network = true;
      } else if (isAddress(value) || isHostname(value)) {
        entries.push([value, detail]);
      } else {
        errors.push(`${value} is not an IP address.`);
      }
    }
  }
  if (entries.length === 0 && errors.length === 0) errors.push('There is nothing to import.');
  if (errors.length > 0) return { errors };

  const type: AliasType = kind === 'port' ? 'port' : network ? 'network' : 'host';
  // The REST API takes only subnets and FQDNs in a network alias, so a lone address gets a full mask.
  const content = entries.map(([v]) => (type === 'network' && isAddress(v) ? `${v}/${isIpv6(v) ? 128 : 32}` : v));
  return { errors, input: { name, type, description, content, details: entries.map(([, d]) => d) } };
}
