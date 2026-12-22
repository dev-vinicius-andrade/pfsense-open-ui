import type { InterfaceConfig } from '@/api/modules/interfaces';
import type { Gateway, InterfaceStatus as InterfaceStatusRow } from '@/api/modules/status';

/** Placeholder for any value the API did not provide. */
export const MISSING = '—';

/** Interfaces that are never deletable from this page: removing them locks the user out of the firewall. */
const PROTECTED_IDS = ['wan', 'lan'];

export const PROTECTED_DELETE_REASON = 'WAN/LAN cannot be deleted here';

/** Returns why the interface cannot be deleted here, or null when deleting is allowed. */
export function deleteBlockedReason(iface: Pick<InterfaceConfig, 'id' | 'descr'>): string | null {
  const id = String(iface.id ?? '').toLowerCase();
  const descr = String(iface.descr ?? '').toLowerCase();
  return PROTECTED_IDS.includes(id) || PROTECTED_IDS.includes(descr) ? PROTECTED_DELETE_REASON : null;
}

/** Confirmation text for deleting an interface: names it and says what it affects. */
export function deleteConfirmMessage(iface: Pick<InterfaceConfig, 'id' | 'descr' | 'if'>): string {
  const name = iface.descr || iface.id;
  const assigned = iface.if || MISSING;
  return (
    `Delete interface "${name}" (${iface.id})? Assigned: ${assigned}. ` +
    'Firewall rules, NAT, DHCP and other settings that reference this interface stop working, ' +
    `and traffic on ${assigned} is cut once changes are applied.`
  );
}

/** Byte count as B/KB/MB/GB/TB (1024 based); anything that is not a finite, non-negative number is '—'. */
export function formatBytes(bytes: unknown): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return MISSING;
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, i);
  return `${i === 0 ? value : value.toFixed(1)} ${units[i]}`;
}

/** Gateway round-trip time in ms; missing or invalid values are '—'. */
export function formatLatency(ms: unknown): string {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) return MISSING;
  return `${ms.toFixed(1)} ms`;
}

export type LinkKind = 'up' | 'down' | 'unknown';

export interface LinkState {
  kind: LinkKind;
  label: string;
}

/** Link state shown on a card; 'no carrier' counts as down (the cable is out). */
export function linkState(status?: string): LinkState {
  if (status === 'up') return { kind: 'up', label: 'Up' };
  if (status === 'down') return { kind: 'down', label: 'Down' };
  if (status === 'no carrier') return { kind: 'down', label: 'No carrier' };
  return { kind: 'unknown', label: 'Unknown' };
}

/**
 * The `/status/interfaces` row for an assigned interface. The mock API keys rows by id ('wan'); the
 * real API's normalized id is an index, so fall back to the description ('WAN'), case-insensitive.
 */
export function findStatusRow(
  iface: Pick<InterfaceConfig, 'id' | 'descr'>,
  rows: InterfaceStatusRow[] | undefined,
): InterfaceStatusRow | undefined {
  if (!rows) return undefined;
  const id = iface.id.toLowerCase();
  const descr = (iface.descr || '').toLowerCase();
  return (
    rows.find((r) => r.id.toLowerCase() === id) ??
    (descr ? rows.find((r) => r.descr.toLowerCase() === descr) : undefined)
  );
}

/**
 * The gateway status for an interface: the gateway named in its config, otherwise one following the
 * pfSense naming convention `<IFACE>_<suffix>` (e.g. WAN_DHCP, WAN_GW), IPv4 before IPv6.
 */
export function findGateway(
  iface: Pick<InterfaceConfig, 'id' | 'descr' | 'ipv4_gateway'>,
  gateways: Gateway[] | undefined,
): Gateway | undefined {
  if (!gateways || gateways.length === 0) return undefined;
  if (iface.ipv4_gateway) {
    const named = gateways.find((g) => g.name === iface.ipv4_gateway);
    if (named) return named;
  }
  const prefixes = [iface.descr, iface.id].filter(Boolean).map((p) => `${p.toUpperCase()}_`);
  const matches = gateways.filter((g) => prefixes.some((p) => g.name.toUpperCase().startsWith(p)));
  return matches.find((g) => !/v6$/i.test(g.name)) ?? matches[0];
}

/** Link speed/media from the status row, falling back to the configured speed/duplex. */
export function linkMedia(
  iface: Pick<InterfaceConfig, 'speed_duplex'>,
  row: InterfaceStatusRow | undefined,
): string {
  return row?.media || row?.speed || iface.speed_duplex || MISSING;
}
