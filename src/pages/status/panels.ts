import { lazy, type ComponentType } from 'react';
import { registerPanels } from '@/layout/panelRegistry';
import type { ComponentConfigField, PanelDefinition } from '@/layout/types';

const load = (name: keyof typeof import('./panels/index')): PanelDefinition['component'] =>
  lazy(() => import('./panels/index').then((m) => ({ default: m[name] as ComponentType<{ panelId: string }> })));

const compact: ComponentConfigField = { key: 'compactMode', label: 'Compact Mode', type: 'boolean', defaultValue: false, section: 'Display' };
const toggle = (key: string, label: string): ComponentConfigField => ({ key, label, type: 'boolean', defaultValue: true, section: 'Display' });

const panel = (row: number, id: string, title: string, description: string, component: PanelDefinition['component'], componentConfigSchema: ComponentConfigField[]): PanelDefinition => ({
  id,
  title,
  description,
  component,
  defaultLayout: { x: 0, y: row * 420, width: '100%', height: 400 },
  category: 'monitoring',
  minWidth: 300,
  minHeight: 200,
  componentConfigSchema,
});

export const STATUS_PANELS: PanelDefinition[] = [
  panel(0, 'carp', 'CARP', 'CARP virtual IPs and maintenance mode', load('CarpPanel'), [toggle('showSync', 'Show State Synchronization'), compact]),
  panel(1, 'openvpn-status', 'OpenVPN', 'OpenVPN connections and routes', load('OpenVpnStatusPanel'), [toggle('showRoutes', 'Show Routing Table'), compact]),
  panel(2, 'ipsec-status', 'IPsec', 'IPsec security associations', load('IpsecStatusPanel'), [toggle('showChildren', 'Show Child SAs'), compact]),
  panel(3, 'wireguard-status', 'WireGuard', 'WireGuard peers', load('WireGuardStatusPanel'), [toggle('showKeys', 'Show Public Keys'), compact]),
  panel(4, 'ntp-status', 'NTP', 'NTP peers', load('NtpStatusPanel'), [compact]),
  panel(5, 'resolver-status', 'DNS Resolver', 'Infrastructure cache', load('ResolverStatusPanel'), [compact]),
  panel(6, 'filter-reload', 'Filter Reload', 'Reload the firewall rules', load('FilterReloadPanel'), [toggle('showSync', 'Show Force Config Sync')]),
  panel(7, 'log-settings', 'Log Settings', 'Logging and remote syslog', load('LogSettingsPanel'), [toggle('showRemote', 'Show Remote Logging')]),
];

STATUS_PANELS.push(panel(8, 'captive-portal-status', 'Captive Portal', 'Logged in users and vouchers', load('CaptivePortalStatusPanel'), [toggle('showMac', 'Show MAC Address Column'), toggle('showTraffic', 'Show Traffic Column'), compact]));
STATUS_PANELS.push(
  panel(9, 'ipsec-tables', 'IPsec Leases, SADs and SPDs', 'Mobile leases and the kernel tables', load('IpsecTablesPanel'), [toggle('showLeases', 'Show Leases'), toggle('showSad', 'Show SADs'), toggle('showSpd', 'Show SPDs'), compact]),
  panel(10, 'wireless-status', 'Wireless', 'Nearby networks and associated peers', load('WirelessStatusPanel'), [compact]),
  panel(11, 'package-logs', 'Package Logs', 'Logs of installed packages', load('PackageLogsPanel'), [{ key: 'lines', label: 'Lines Shown', type: 'number', defaultValue: 500, min: 50, max: 2000, step: 50, section: 'Display' }]),
);

registerPanels('status', STATUS_PANELS);
