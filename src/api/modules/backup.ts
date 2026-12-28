/** Configuration backup and restore, through the endpoints install.sh adds to the REST API (`companion/`). */
import { post } from '../client';
import type { ApiResponse } from '../types';

export interface BackupOptions {
  area: string;
  passphrase: string;
  skip_packages: boolean;
  skip_rrd: boolean;
  ssh_keys: boolean;
  extra_data: boolean;
}

/** The areas of Diagnostics > Backup & Restore. */
export const BACKUP_AREAS: [value: string, label: string][] = [
  ['', 'Everything'], ['aliases', 'Aliases'], ['captiveportal', 'Captive Portal'], ['voucher', 'Captive Portal Vouchers'],
  ['widgets', 'Dashboard Widgets'], ['dnsmasq', 'DNS Forwarder'], ['unbound', 'DNS Resolver'], ['dhcpd', 'DHCP Server'],
  ['dhcpdv6', 'DHCPv6 Server'], ['dyndnses', 'Dynamic DNS'], ['filter', 'Firewall Rules'], ['interfaces', 'Interfaces'],
  ['ipsec', 'IPsec'], ['dnshaper', 'Limiters'], ['nat', 'NAT'], ['openvpn', 'OpenVPN'], ['installedpackages', 'Package Manager'],
  ['rrddata', 'Graph Data'], ['cron', 'Scheduled Tasks'], ['syslog', 'Syslog'], ['system', 'System'],
  ['staticroutes', 'Static Routes'], ['sysctl', 'System Tunables'], ['snmpd', 'SNMP Server'], ['shaper', 'Traffic Shaper'],
  ['vlans', 'VLANs'], ['wol', 'Wake-on-LAN'],
];

export async function downloadConfigBackup(options: BackupOptions): Promise<{ filename: string; data: Uint8Array<ArrayBuffer> }> {
  const response = await post<ApiResponse<{ filename: string; content: string }>>(
    '/openui/config/backup', options, { timeout: 300_000 },
  );
  const binary = atob(response.data.content);
  return { filename: response.data.filename, data: Uint8Array.from(binary, (c) => c.charCodeAt(0)) };
}

/**
 * `rebooting`: the firewall restarts by itself. `unfinished`: the firewall ended the request without an answer, which
 * it does when the interfaces in the file do not match its hardware.
 */
export type RestoreOutcome = 'rebooting' | 'restored' | 'unfinished';

export async function restoreConfig(content: string, passphrase: string, area: string): Promise<RestoreOutcome> {
  const response = await post<ApiResponse<{ rebooting?: boolean }> | string>(
    '/openui/config/restore', { content, passphrase, area }, { timeout: 600_000 },
  );
  if (typeof response !== 'object' || !response?.data) return 'unfinished';
  return response.data.rebooting ? 'rebooting' : 'restored';
}

/** The endpoints are missing: an older install, or a pfSense upgrade reinstalled the REST API package. */
export const isMissingEndpoint = (error: unknown) =>
  (error as { response?: { status?: number } } | null)?.response?.status === 404;
