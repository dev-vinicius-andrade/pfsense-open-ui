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
const DhcpRelayPanel = lazy(() =>
  import('./panels/DhcpRelayPanel').then((m) => ({ default: m.DhcpRelayPanel })),
);
const WakeOnLanPanel = lazy(() =>
  import('./panels/WakeOnLanPanel').then((m) => ({ default: m.WakeOnLanPanel })),
);
const CronJobsPanel = lazy(() =>
  import('./panels/CronJobsPanel').then((m) => ({ default: m.CronJobsPanel })),
);

const Dhcp6ServerPanel = lazy(() =>
  import('./panels/Dhcp6ServerPanel').then((m) => ({ default: m.Dhcp6ServerPanel })),
);
const Dhcp6RelayPanel = lazy(() =>
  import('./panels/Dhcp6RelayPanel').then((m) => ({ default: m.Dhcp6RelayPanel })),
);
const RouterAdvertisementPanel = lazy(() =>
  import('./panels/RouterAdvertisementPanel').then((m) => ({ default: m.RouterAdvertisementPanel })),
);
const SnmpPanel = lazy(() =>
  import('./panels/SnmpPanel').then((m) => ({ default: m.SnmpPanel })),
);
const UpnpPanel = lazy(() =>
  import('./panels/UpnpPanel').then((m) => ({ default: m.UpnpPanel })),
);
const IgmpProxyPanel = lazy(() =>
  import('./panels/IgmpProxyPanel').then((m) => ({ default: m.IgmpProxyPanel })),
);
const NtpAclPanel = lazy(() =>
  import('./panels/NtpAclPanel').then((m) => ({ default: m.NtpAclPanel })),
);
const NtpClocksPanel = lazy(() =>
  import('./panels/NtpClocksPanel').then((m) => ({ default: m.NtpClocksPanel })),
);
const PppoeServerPanel = lazy(() =>
  import('./panels/PppoeServerPanel').then((m) => ({ default: m.PppoeServerPanel })),
);
const DynamicDnsPanel = lazy(() =>
  import('./panels/DynamicDnsPanel').then((m) => ({ default: m.DynamicDnsPanel })),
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
      { key: 'showBackend', label: 'Show Server Backend', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'showLeases', label: 'Show Active Leases', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'showStaticMappings', label: 'Show Static Mappings', type: 'boolean', defaultValue: true, section: 'Display' },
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
      { key: 'showDomainOverrides', label: 'Show Domain Overrides', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'showAccessLists', label: 'Show Access Lists', type: 'boolean', defaultValue: true, section: 'Display' },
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
    ],
  },
  {
    id: 'dhcp-relay',
    title: 'DHCP Relay',
    description: 'Forward DHCP requests to another server',
    component: DhcpRelayPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'services',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [],
  },
  {
    id: 'wake-on-lan',
    title: 'Wake-on-LAN',
    description: 'Wake devices over the network',
    component: WakeOnLanPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'services',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showDevices', label: 'Show Known Devices', type: 'boolean', defaultValue: true, section: 'Display' },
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
  {
    id: 'dhcpv6-server',
    title: 'DHCPv6 Server',
    description: 'DHCPv6 server settings, pools and static mappings',
    component: Dhcp6ServerPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'services',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showPools', label: 'Show Additional Pools', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'showStaticMappings', label: 'Show Static Mappings', type: 'boolean', defaultValue: true, section: 'Display' },
    ],
  },
  {
    id: 'dhcpv6-relay',
    title: 'DHCPv6 Relay',
    description: 'Forward DHCPv6 requests to another server',
    component: Dhcp6RelayPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'services',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [],
  },
  {
    id: 'router-advertisement',
    title: 'Router Advertisement',
    description: 'IPv6 router advertisements per interface',
    component: RouterAdvertisementPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'services',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [],
  },
  {
    id: 'snmp',
    title: 'SNMP',
    description: 'SNMP daemon, community and traps',
    component: SnmpPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'services',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [],
  },
  {
    id: 'upnp',
    title: 'UPnP IGD & PCP',
    description: 'Automatic port mapping for local devices',
    component: UpnpPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'services',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [],
  },
  {
    id: 'igmp-proxy',
    title: 'IGMP Proxy',
    description: 'Multicast forwarding between interfaces',
    component: IgmpProxyPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'services',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [],
  },
  {
    id: 'ntp-acls',
    title: 'NTP ACLs',
    description: 'Which networks may use the time server, and how',
    component: NtpAclPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'services',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [],
  },
  {
    id: 'ntp-clocks',
    title: 'NTP GPS & PPS',
    description: 'Serial GPS and pulse-per-second reference clocks',
    component: NtpClocksPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'services',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [],
  },
  {
    id: 'pppoe-server',
    title: 'PPPoE Server',
    description: 'PPPoE servers, users and RADIUS',
    component: PppoeServerPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'services',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [],
  },
  {
    id: 'dynamic-dns',
    title: 'Dynamic DNS',
    description: 'Dynamic DNS, RFC 2136 and check IP clients',
    component: DynamicDnsPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'services',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showInterface', label: 'Show Interface Column', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showCachedIp', label: 'Show Cached IP Column', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showDescription', label: 'Show Description Column', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'compactMode', label: 'Compact Mode', type: 'boolean', defaultValue: false, section: 'Display' },
    ],
  },
];

SERVICES_PANELS.push({
  id: 'service-watchdog',
  title: 'Service Watchdog',
  description: 'Restart services that stop',
  component: lazy(() => import('./panels/ServiceWatchdogPanel').then((m) => ({ default: m.ServiceWatchdogPanel }))),
  defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
  category: 'services',
  minWidth: 300,
  minHeight: 200,
  componentConfigSchema: [],
});

SERVICES_PANELS.push(
  {
    id: 'bind',
    title: 'BIND DNS Server',
    description: 'BIND zones, views, access lists and settings (package)',
    component: lazy(() => import('./panels/BindPanel').then((m) => ({ default: m.BindPanel }))),
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'services',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showViews', label: 'Show Views', type: 'boolean', defaultValue: true, section: 'Tabs' },
      { key: 'showAccessLists', label: 'Show Access Lists', type: 'boolean', defaultValue: true, section: 'Tabs' },
      { key: 'showSync', label: 'Show Sync', type: 'boolean', defaultValue: true, section: 'Tabs' },
      { key: 'compactMode', label: 'Compact Mode', type: 'boolean', defaultValue: false, section: 'Display' },
    ],
  },
  {
    id: 'freeradius',
    title: 'FreeRADIUS',
    description: 'RADIUS users, MACs, clients, interfaces, EAP and LDAP (package)',
    component: lazy(() => import('./panels/FreeRadiusPanel').then((m) => ({ default: m.FreeRadiusPanel }))),
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'services',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showInterfaces', label: 'Show Interfaces', type: 'boolean', defaultValue: true, section: 'Tabs' },
      { key: 'showEap', label: 'Show EAP', type: 'boolean', defaultValue: true, section: 'Tabs' },
      { key: 'showLdap', label: 'Show LDAP', type: 'boolean', defaultValue: true, section: 'Tabs' },
      { key: 'compactMode', label: 'Compact Mode', type: 'boolean', defaultValue: false, section: 'Display' },
    ],
  },
);

SERVICES_PANELS.push({
  id: 'acme',
  title: 'ACME Certificates',
  description: "Let's Encrypt and other ACME certificates (acme package)",
  component: lazy(() => import('./panels/AcmePanel').then((m) => ({ default: m.AcmePanel }))),
  defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
  category: 'services',
  minWidth: 300,
  minHeight: 200,
  componentConfigSchema: [
    { key: 'showSettings', label: 'Show General Settings', type: 'boolean', defaultValue: true, section: 'Display' },
    { key: 'showAccountKeys', label: 'Show Account Keys', type: 'boolean', defaultValue: true, section: 'Display' },
  ],
});

SERVICES_PANELS.push({
  id: 'haproxy',
  title: 'HAProxy',
  description: 'Load balancer and reverse proxy (haproxy package)',
  component: lazy(() => import('./panels/HaproxyPanel').then((m) => ({ default: m.HaproxyPanel }))),
  defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
  category: 'services',
  minWidth: 300,
  minHeight: 200,
  componentConfigSchema: [
    { key: 'showSettings', label: 'Show General Settings', type: 'boolean', defaultValue: true, section: 'Display' },
    { key: 'showFiles', label: 'Show Files', type: 'boolean', defaultValue: true, section: 'Display' },
  ],
});

SERVICES_PANELS.push({
  id: 'captive-portal',
  title: 'Captive Portal',
  description: 'Zones, allowed devices, vouchers and portal pages',
  component: lazy(() => import('./panels/CaptivePortalPanel').then((m) => ({ default: m.CaptivePortalPanel }))),
  defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
  category: 'services',
  minWidth: 300,
  minHeight: 200,
  componentConfigSchema: [{ key: 'compactMode', label: 'Compact Mode', type: 'boolean', defaultValue: false, section: 'Display' }],
});

// Auto-register on module load
registerPanels('services', SERVICES_PANELS);