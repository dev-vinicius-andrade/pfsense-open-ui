/**
 * Ports in pfSense rules: a number, a range or a port alias. The API writes a range as `80:443` and
 * refuses `80-443`, which is what people type, so the forms take both and send the first.
 */
const RANGE = /^(\d{1,5})\s*[-:]\s*(\d{1,5})$/;
const NUMBER = /^\d{1,5}$/;
/** pfSense alias names: letters, digits and `_`, not only digits. */
const ALIAS = /^(?!\d+$)\w{1,31}$/;

const inRange = (port: string) => Number(port) >= 1 && Number(port) <= 65535;

export function isPortValue(value: string, { range = true, alias = true } = {}): boolean {
  const v = value.trim();
  if (NUMBER.test(v)) return inRange(v);
  const parts = RANGE.exec(v);
  if (parts) return range && inRange(parts[1]) && inRange(parts[2]) && Number(parts[1]) <= Number(parts[2]);
  return alias && ALIAS.test(v);
}

/** Wire value of an optional port field: null means any, and clears a stored port on update. */
export function portToWire(value: string): string | null {
  const v = value.trim();
  if (v === '') return null;
  const parts = RANGE.exec(v);
  return parts ? `${parts[1]}:${parts[2]}` : v;
}

/** Only these protocols have ports; on others the API ignores or refuses port fields. */
export function hasPorts(protocol: string): boolean {
  return ['tcp', 'udp', 'tcp/udp'].includes(protocol);
}
