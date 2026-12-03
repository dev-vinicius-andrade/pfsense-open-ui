import { lazy } from 'react';
import { registerPanels } from '@/layout/panelRegistry';
import type { PanelDefinition } from '@/layout/types';

const DhcpServerPanel = lazy(() =>
  import('./panels/DhcpServerPanel').then((m) => ({ default: m.DhcpServerPanel })),
);
const DnsResolverPanel = lazy(() =>
  import('./panels/DnsResolverPanel').then((m) => ({ default: m.DnsResolverPanel })),
);
const DnsForwarderPanel = lazy(() =>
  import('./panels/DnsForwarderPanel').then((m) => ({ default: m.DnsForwarderPanel })),
);
const NtpPanel = lazy(() =>
  import('./panels/NtpPanel').then((m) => ({ default: m.NtpPanel })),
);
const SshPanel = lazy(() =>
  import('./panels/SshPanel').then((m) => ({ default: m.SshPanel })),
);
const CronJobsPanel = lazy(() =>
  import('./panels/CronJobsPanel').then((m) => ({ default: m.CronJobsPanel })),
);

// Canvas-based default layout (pixels).
// All panels stacked vertically, full width.
const FULL_WIDTH = '100%';
const ROW_HEIGHT = 480;
// Only the first panel is visible by default; others are hidden.
// Users toggle visibility via edit mode. This provides tab-like
// mutually exclusive behavior on the canvas LayoutBuilder.
export const SERVICES_PANELS: PanelDefinition[] = [
  {
    id: 'dhcp-server',
    title: 'DHCP Server',
    description: 'DHCP server configuration and static mappings',
    component: DhcpServerPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'services',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showLeases', label: 'Show Active Leases', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'showStaticMappings', label: 'Show Static Mappings', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'showPoolRange', label: 'Show Pool Range', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'compactMode', label: 'Compact Mode', type: 'boolean', defaultValue: false, section: 'Display' },
    ],
  },
  {
    id: 'dns-resolver',
    title: 'DNS Resolver',
    description: 'Unbound DNS resolver settings',
    component: DnsResolverPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'services',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showHostOverrides', label: 'Show Host Overrides', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'showDomainOverrides', label: 'Show Domain Overrides', type: 'boolean', defaultValue: false, section: 'Display' },
      { key: 'showAccessLists', label: 'Show Access Lists', type: 'boolean', defaultValue: false, section: 'Display' },
      { key: 'compactMode', label: 'Compact Mode', type: 'boolean', defaultValue: false, section: 'Display' },
    ],
  },
  {
    id: 'dns-forwarder',
    title: 'DNS Forwarder',
    description: 'DNS forwarder settings and host overrides',
    component: DnsForwarderPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'services',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showHostOverrides', label: 'Show Host Overrides', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'showDomainOverrides', label: 'Show Domain Overrides', type: 'boolean', defaultValue: false, section: 'Display' },
      { key: 'compactMode', label: 'Compact Mode', type: 'boolean', defaultValue: false, section: 'Display' },
    ],
  },
  {
    id: 'ntp',
    title: 'NTP',
    description: 'Network Time Protocol settings',
    component: NtpPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'services',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showTimeServers', label: 'Show Time Servers', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'showStatus', label: 'Show Sync Status', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'showAdvanced', label: 'Show Advanced Settings', type: 'boolean', defaultValue: false, section: 'Display' },
    ],
  },
  {
    id: 'ssh',
    title: 'SSH',
    description: 'Secure Shell server settings',
    component: SshPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'services',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showAuthorizedKeys', label: 'Show Authorized Keys', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'showAdvanced', label: 'Show Advanced Settings', type: 'boolean', defaultValue: false, section: 'Display' },
    ],
  },
  {
    id: 'cron-jobs',
    title: 'Cron Jobs',
    description: 'Scheduled task management',
    component: CronJobsPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'services',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showSchedule', label: 'Show Schedule Column', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showUser', label: 'Show User Column', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showCommand', label: 'Show Command Column', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'compactMode', label: 'Compact Mode', type: 'boolean', defaultValue: false, section: 'Display' },
    ],
  },
];

// Auto-register on module load
registerPanels('services', SERVICES_PANELS);