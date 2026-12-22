import type { CustomWidget } from '@/config/schema';
import type { PanelInstance } from '@/layout/types';

/**
 * Custom widgets the starters ship. They are config widgets (data source + display type), so they
 * need no code and read the same API the built-in panels do. A starter lists the ones it places in
 * `widgets` and puts each on a page as a `widget:<id>` panel instance.
 */
export const STARTER_WIDGETS = {
  cpuGauge: {
    id: 'starter-cpu-gauge',
    type: 'config',
    title: 'CPU pressure',
    description: 'CPU as a gauge that turns amber at 70% and red at 90%',
    refreshInterval: 15,
    dataSource: 'system-cpu',
    displayType: 'gauge',
    thresholds: [
      { value: 0, color: '#4caf50', label: 'Fine' },
      { value: 70, color: '#ffb300', label: 'Busy' },
      { value: 90, color: '#f44336', label: 'Hot' },
    ],
  },
  states: {
    id: 'starter-states',
    type: 'config',
    title: 'Connections',
    description: 'Open firewall states',
    refreshInterval: 15,
    dataSource: 'state-table-size',
    displayType: 'stat-card',
    fieldMapping: { value: 'count' },
  },
  leases: {
    id: 'starter-leases',
    type: 'config',
    title: 'Devices on the LAN',
    description: 'DHCP leases currently handed out',
    refreshInterval: 60,
    dataSource: 'dhcp-leases',
    displayType: 'stat-card',
  },
  rules: {
    id: 'starter-rules',
    type: 'config',
    title: 'Rules',
    description: 'Number of firewall rules',
    refreshInterval: 120,
    dataSource: 'firewall-rules-count',
    displayType: 'stat-card',
  },
  vpnServers: {
    id: 'starter-vpn-servers',
    type: 'config',
    title: 'VPN servers',
    description: 'OpenVPN servers configured',
    refreshInterval: 60,
    dataSource: 'openvpn-status',
    displayType: 'stat-card',
  },
} satisfies Record<string, CustomWidget>;

/** Ship-flavoured counters for the Bridge, Reactor and Hangar starters. Same data sources, different names. */
export const SHIP_WIDGETS = {
  reactorOutput: {
    id: 'ship-reactor-output',
    type: 'config',
    title: 'Reactor output',
    description: 'CPU as a gauge that turns amber at 70% and red at 90%',
    refreshInterval: 15,
    dataSource: 'system-cpu',
    displayType: 'gauge',
    thresholds: [
      { value: 0, color: '#3df0ff', label: 'Nominal' },
      { value: 70, color: '#ffab2e', label: 'High' },
      { value: 90, color: '#ff5d4a', label: 'Critical' },
    ],
  },
  plasmaReserve: {
    id: 'ship-plasma-reserve',
    type: 'config',
    title: 'Plasma reserve',
    description: 'Memory in use as a gauge',
    refreshInterval: 15,
    dataSource: 'system-memory',
    displayType: 'gauge',
    thresholds: [
      { value: 0, color: '#3df0ff', label: 'Nominal' },
      { value: 75, color: '#ffab2e', label: 'Low' },
      { value: 90, color: '#ff5d4a', label: 'Critical' },
    ],
  },
  hullStorage: {
    id: 'ship-hull-storage',
    type: 'config',
    title: 'Hull storage',
    description: 'Disk in use as a gauge',
    refreshInterval: 60,
    dataSource: 'system-disk',
    displayType: 'gauge',
    thresholds: [
      { value: 0, color: '#3df0ff', label: 'Nominal' },
      { value: 80, color: '#ffab2e', label: 'Filling' },
      { value: 92, color: '#ff5d4a', label: 'Full' },
    ],
  },
  contacts: {
    id: 'ship-contacts',
    type: 'config',
    title: 'Contacts on scope',
    description: 'Open firewall states',
    refreshInterval: 15,
    dataSource: 'state-table-size',
    displayType: 'stat-card',
    fieldMapping: { value: 'count' },
  },
  crew: {
    id: 'ship-crew',
    type: 'config',
    title: 'Crew aboard',
    description: 'DHCP leases currently handed out',
    refreshInterval: 60,
    dataSource: 'dhcp-leases',
    displayType: 'stat-card',
  },
  protocols: {
    id: 'ship-protocols',
    type: 'config',
    title: 'Defence protocols',
    description: 'Number of firewall rules',
    refreshInterval: 120,
    dataSource: 'firewall-rules-count',
    displayType: 'stat-card',
  },
  warpGates: {
    id: 'ship-warp-gates',
    type: 'config',
    title: 'Warp gates',
    description: 'OpenVPN servers configured',
    refreshInterval: 60,
    dataSource: 'openvpn-status',
    displayType: 'stat-card',
  },
} satisfies Record<string, CustomWidget>;

/** The panel instance that places a starter widget on a page; its layout cell is keyed by the same id. */
export function widgetInstance(widget: CustomWidget, instanceId: string): PanelInstance {
  return { id: instanceId, ref: `widget:${widget.id}`, title: widget.title };
}
