/**
 * Source and destination values of firewall and NAT rules as the REST API writes them: an address, a subnet, an
 * alias, `any`, `(self)`, `pppoe`, `l2tp`, an interface id (its subnets) or `<id>:ip` (its address). A leading `!`
 * inverts the match.
 */
export interface AddressOption {
  value: string;
  label: string;
}

export interface AddressChoices {
  /** `(self)`: every address of the firewall. */
  self?: boolean;
  /** PPPoE and L2TP clients. */
  clients?: boolean;
  subnets?: boolean;
  addresses?: boolean;
}

export function splitInvert(value: string): { invert: boolean; value: string } {
  return value.startsWith('!') ? { invert: true, value: value.slice(1) } : { invert: false, value };
}

/** `any` cannot be inverted, and neither can nothing. */
export function withInvert(invert: boolean, value: string): string {
  const v = value.trim();
  return invert && v !== '' && v !== 'any' ? `!${v}` : v;
}

export const isBuiltinAddress = (value: string) => /^(\(self\)|pppoe|l2tp|(wan|lan|opt\d+)(:ip)?)$/.test(value);

export function builtinAddressOptions(
  interfaces: { id: string; descr?: string }[],
  { self, clients, subnets, addresses }: AddressChoices,
): AddressOption[] {
  const name = (i: { id: string; descr?: string }) => i.descr || i.id.toUpperCase();
  return [
    ...(self ? [{ value: '(self)', label: 'This firewall (self)' }] : []),
    ...(clients ? [{ value: 'pppoe', label: 'PPPoE clients' }, { value: 'l2tp', label: 'L2TP clients' }] : []),
    ...(subnets ? interfaces.map((i) => ({ value: i.id, label: `${name(i)} subnets` })) : []),
    ...(addresses ? interfaces.map((i) => ({ value: `${i.id}:ip`, label: `${name(i)} address` })) : []),
  ];
}

/** The words the pfSense web interface uses for a built-in value; anything else is returned as it is. */
export function describeAddress(value: string, interfaces: { id: string; descr?: string }[] = []): string {
  const all = builtinAddressOptions(interfaces, { self: true, clients: true, subnets: true, addresses: true });
  const found = all.find((o) => o.value === value);
  if (found) return found.label;
  if (!isBuiltinAddress(value)) return value;
  return value.endsWith(':ip') ? `${value.slice(0, -3).toUpperCase()} address` : `${value.toUpperCase()} subnets`;
}
