import { lazy } from 'react';
import { registerPanels } from '@/layout/panelRegistry';
import type { PanelDefinition } from '@/layout/types';

// System panels
const GeneralSetupPanel = lazy(() =>
  import('./panels/GeneralSetupPanel').then((m) => ({ default: m.GeneralSetupPanel })),
);
const UsersPanel = lazy(() =>
  import('./panels/UsersPanel').then((m) => ({ default: m.UsersPanel })),
);
const BackupPanel = lazy(() =>
  import('./panels/BackupPanel').then((m) => ({ default: m.BackupPanel })),
);
const ConfigHistoryPanel = lazy(() =>
  import('./panels/ConfigHistoryPanel').then((m) => ({ default: m.ConfigHistoryPanel })),
);
const AutoConfigBackupPanel = lazy(() =>
  import('./panels/AutoConfigBackupPanel').then((m) => ({ default: m.AutoConfigBackupPanel })),
);
const FactoryResetPanel = lazy(() =>
  import('./panels/FactoryResetPanel').then((m) => ({ default: m.FactoryResetPanel })),
);
const CertificatesPanel = lazy(() =>
  import('./panels/CertificatesPanel').then((m) => ({ default: m.CertificatesPanel })),
);
const FirmwarePanel = lazy(() =>
  import('./panels/FirmwarePanel').then((m) => ({ default: m.FirmwarePanel })),
);
const PackagesPanel = lazy(() =>
  import('./panels/PackagesPanel').then((m) => ({ default: m.PackagesPanel })),
);
const TunablesPanel = lazy(() =>
  import('./panels/TunablesPanel').then((m) => ({ default: m.TunablesPanel })),
);
const DiagnosticsPanel = lazy(() =>
  import('./panels/DiagnosticsPanel').then((m) => ({ default: m.DiagnosticsPanel })),
);

// Canvas-based default layout (pixels).
// Only first panel visible by default; others hidden for tab-like behavior.
const FULL_WIDTH = '100%';
const ROW_HEIGHT = 480;

export const SYSTEM_PANELS: PanelDefinition[] = [
  {
    id: 'general-setup',
    title: 'General Setup',
    description: 'General system configuration',
    component: GeneralSetupPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT, visible: true },
    category: 'settings',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showHostname', label: 'Show Hostname', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'showDomain', label: 'Show Domain', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'showTimezone', label: 'Show Timezone', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'showDNS', label: 'Show DNS Settings', type: 'boolean', defaultValue: true, section: 'Sections' },
    ],
  },
  {
    id: 'users',
    title: 'Users & Groups',
    description: 'User and group management',
    component: UsersPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT, visible: false },
    category: 'settings',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showGroups', label: 'Show Groups Tab', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'showPrivileges', label: 'Show Privileges Column', type: 'boolean', defaultValue: true, section: 'Columns' },
    ],
  },
  {
    id: 'backup',
    title: 'Backup & Restore',
    description: 'Download and restore the configuration',
    component: BackupPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT, visible: false },
    category: 'settings',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [],
  },
  {
    id: 'config-history',
    title: 'Configuration History',
    description: 'Compare, revert and delete configuration revisions',
    component: ConfigHistoryPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT, visible: false },
    category: 'settings',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showVersion', label: 'Show Version Column', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showSize', label: 'Show Size Column', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showCount', label: 'Show Backup Count Setting', type: 'boolean', defaultValue: true, section: 'Display' },
    ],
  },
  {
    id: 'auto-config-backup',
    title: 'Auto Config Backup',
    description: 'Encrypted backups on Netgate servers',
    component: AutoConfigBackupPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT, visible: false },
    category: 'settings',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showSettings', label: 'Show Settings', type: 'boolean', defaultValue: true, section: 'Sections' },
      { key: 'showBackupNow', label: 'Show Backup Now', type: 'boolean', defaultValue: true, section: 'Sections' },
      { key: 'showDeviceKey', label: 'Show Device Key', type: 'boolean', defaultValue: true, section: 'Sections' },
      { key: 'showBackups', label: 'Show Backup List', type: 'boolean', defaultValue: true, section: 'Sections' },
    ],
  },
  {
    id: 'factory-reset',
    title: 'Factory Defaults',
    description: 'Erase the configuration and reboot',
    component: FactoryResetPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT, visible: false },
    category: 'settings',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [],
  },
  {
    id: 'certificates',
    title: 'Certificates',
    description: 'Certificate authority and certificate management',
    component: CertificatesPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT, visible: false },
    category: 'settings',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showAuthorities', label: 'Show Certificate Authorities', type: 'boolean', defaultValue: true, section: 'Tabs' },
      { key: 'showCertificates', label: 'Show Certificates', type: 'boolean', defaultValue: true, section: 'Tabs' },
      { key: 'showRevocation', label: 'Show Revocation Lists', type: 'boolean', defaultValue: true, section: 'Tabs' },
      { key: 'showExpiration', label: 'Show Expiration Column', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showIssuer', label: 'Show Issuer Column', type: 'boolean', defaultValue: true, section: 'Columns' },
    ],
  },
  {
    id: 'firmware',
    title: 'Firmware',
    description: 'Firmware update and upgrade',
    component: FirmwarePanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT, visible: false },
    category: 'settings',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showBranchSelector', label: 'Show Update Settings', type: 'boolean', defaultValue: true, section: 'Display' },
    ],
  },
  {
    id: 'packages',
    title: 'Packages',
    description: 'Package installation and management',
    component: PackagesPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT, visible: false },
    category: 'settings',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showVersion', label: 'Show Version Column', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showDescription', label: 'Show Description', type: 'boolean', defaultValue: true, section: 'Display' },
    ],
  },
  {
    id: 'tunables',
    title: 'Tunables',
    description: 'System tunable parameters',
    component: TunablesPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT, visible: false },
    category: 'settings',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showDescription', label: 'Show Description Column', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showType', label: 'Show Type Column', type: 'boolean', defaultValue: false, section: 'Columns' },
    ],
  },
  {
    id: 'diagnostics',
    title: 'Diagnostics',
    description: 'System diagnostics and tools',
    component: DiagnosticsPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT, visible: false },
    category: 'settings',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showPing', label: 'Show Ping Tool', type: 'boolean', defaultValue: true, section: 'Tools' },
    ],
  },
];

// ARP table panel
const ArpTablePanel = lazy(() =>
  import('./panels/ArpTablePanel').then((m) => ({ default: m.ArpTablePanel })),
);

export const ARP_TABLE_PANELS: PanelDefinition[] = [
  {
    id: 'arp-table',
    title: 'ARP Table',
    description: 'ARP table entries with search and filtering',
    component: ArpTablePanel,
    defaultLayout: { x: 0, y: 0, width: '100%', height: 640 },
    category: 'primary',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showMacAddress', label: 'Show MAC Address', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showInterface', label: 'Show Interface', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showType', label: 'Show Type', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showExpires', label: 'Show Expires', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showDeleteAction', label: 'Show Delete Action', type: 'boolean', defaultValue: true, section: 'Features' },
      { key: 'showSearch', label: 'Show Search Box', type: 'boolean', defaultValue: true, section: 'Features' },
      { key: 'showRefreshButton', label: 'Show Refresh Button', type: 'boolean', defaultValue: true, section: 'Features' },
      { key: 'showEntryCount', label: 'Show Entry Count', type: 'boolean', defaultValue: true, section: 'Features' },
      { key: 'compactMode', label: 'Compact Mode', type: 'boolean', defaultValue: false, section: 'Display' },
      { key: 'monospaceMac', label: 'Monospace MAC Address', type: 'boolean', defaultValue: true, section: 'Display' },
    ],
  },
];

// Routing page panels
const RoutingGatewaysPanel = lazy(() =>
  import('./panels/RoutingGatewaysPanel').then((m) => ({ default: m.RoutingGatewaysPanel })),
);
const StaticRoutesPanel = lazy(() =>
  import('./panels/StaticRoutesPanel').then((m) => ({ default: m.StaticRoutesPanel })),
);
const GatewayGroupsPanel = lazy(() =>
  import('./panels/GatewayGroupsPanel').then((m) => ({ default: m.GatewayGroupsPanel })),
);

export const ROUTING_PANELS: PanelDefinition[] = [
  {
    id: 'routing-gateways',
    title: 'Gateway Settings',
    description: 'Create, edit and delete gateways',
    component: RoutingGatewaysPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'primary',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showInterface', label: 'Show Interface', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showGateway', label: 'Show Gateway Address', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showMonitor', label: 'Show Monitor IP', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showDescription', label: 'Show Description', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showStatus', label: 'Show Enabled/Disabled', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showEditAction', label: 'Show Edit Action', type: 'boolean', defaultValue: true, section: 'Features' },
      { key: 'showDeleteAction', label: 'Show Delete Action', type: 'boolean', defaultValue: true, section: 'Features' },
      { key: 'showAddButton', label: 'Show Add Button', type: 'boolean', defaultValue: true, section: 'Features' },
    ],
  },
  {
    id: 'static-routes',
    title: 'Static Routes',
    description: 'Create, edit and delete static routes',
    component: StaticRoutesPanel,
    defaultLayout: { x: 0, y: ROW_HEIGHT, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'primary',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showGateway', label: 'Show Gateway', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showDescription', label: 'Show Description', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showStatus', label: 'Show Enabled/Disabled', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showEditAction', label: 'Show Edit Action', type: 'boolean', defaultValue: true, section: 'Features' },
      { key: 'showDeleteAction', label: 'Show Delete Action', type: 'boolean', defaultValue: true, section: 'Features' },
      { key: 'showAddButton', label: 'Show Add Button', type: 'boolean', defaultValue: true, section: 'Features' },
    ],
  },
  {
    id: 'gateway-groups',
    title: 'Gateway Groups',
    description: 'Create, edit and delete gateway groups',
    component: GatewayGroupsPanel,
    defaultLayout: { x: 0, y: ROW_HEIGHT * 2, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'primary',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showGateways', label: 'Show Gateways', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showTrigger', label: 'Show Trigger Level', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showDescription', label: 'Show Description', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showEditAction', label: 'Show Edit Action', type: 'boolean', defaultValue: true, section: 'Features' },
      { key: 'showDeleteAction', label: 'Show Delete Action', type: 'boolean', defaultValue: true, section: 'Features' },
      { key: 'showAddButton', label: 'Show Add Button', type: 'boolean', defaultValue: true, section: 'Features' },
    ],
  },
];

// Default gateway, on the routing page
ROUTING_PANELS.push({
  id: 'default-gateway',
  title: 'Default Gateway',
  description: 'Which gateway or gateway group is the default',
  component: lazy(() => import('./panels/DefaultGatewayPanel').then((m) => ({ default: m.DefaultGatewayPanel }))),
  defaultLayout: { x: 0, y: ROW_HEIGHT * 3, width: FULL_WIDTH, height: 320 },
  category: 'primary',
  minWidth: 300,
  minHeight: 200,
  componentConfigSchema: [],
});

export const PF_TABLES_PANELS: PanelDefinition[] = [
  {
    id: 'pf-tables',
    title: 'Tables',
    description: 'The address tables of the packet filter',
    component: lazy(() => import('./panels/PfTablesPanel').then((m) => ({ default: m.PfTablesPanel }))),
    defaultLayout: { x: 0, y: 0, width: '100%', height: 640 },
    category: 'primary',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [],
  },
];

SYSTEM_PANELS.push(
  {
    id: 'patches',
    title: 'System Patches',
    description: 'Recommended and custom patches',
    component: lazy(() => import('./panels/PatchesPanel').then((m) => ({ default: m.PatchesPanel }))),
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT, visible: false },
    category: 'settings',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showRecommended', label: 'Show Recommended Patches', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'showCustom', label: 'Show Custom Patches', type: 'boolean', defaultValue: true, section: 'Display' },
    ],
  },
  {
    id: 'setup-wizard',
    title: 'Setup Wizard',
    description: 'Guided initial configuration',
    component: lazy(() => import('./panels/SetupWizardPanel').then((m) => ({ default: m.SetupWizardPanel }))),
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT, visible: false },
    category: 'settings',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [],
  },
);

// Auto-register on module load
registerPanels('pf-tables', PF_TABLES_PANELS);
registerPanels('system', SYSTEM_PANELS);
registerPanels('arp-table', ARP_TABLE_PANELS);
registerPanels('routing', ROUTING_PANELS);
