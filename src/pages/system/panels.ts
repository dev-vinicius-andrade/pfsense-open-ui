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
      { key: 'showLanguage', label: 'Show Language', type: 'boolean', defaultValue: false, section: 'Display' },
      { key: 'showWebGUI', label: 'Show WebGUI Settings', type: 'boolean', defaultValue: true, section: 'Sections' },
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
      { key: 'showLastLogin', label: 'Show Last Login Column', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'compactMode', label: 'Compact Mode', type: 'boolean', defaultValue: false, section: 'Display' },
    ],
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
      { key: 'showCAs', label: 'Show Certificate Authorities', type: 'boolean', defaultValue: true, section: 'Tabs' },
      { key: 'showCertificates', label: 'Show Certificates', type: 'boolean', defaultValue: true, section: 'Tabs' },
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
      { key: 'showChangelog', label: 'Show Changelog', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'showBranchSelector', label: 'Show Branch Selector', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'showAutoUpdate', label: 'Show Auto-Update Option', type: 'boolean', defaultValue: true, section: 'Display' },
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
      { key: 'showCategory', label: 'Show Category Column', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showDescription', label: 'Show Description', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'compactMode', label: 'Compact Mode', type: 'boolean', defaultValue: false, section: 'Display' },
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
      { key: 'compactMode', label: 'Compact Mode', type: 'boolean', defaultValue: false, section: 'Display' },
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
      { key: 'showTraceroute', label: 'Show Traceroute Tool', type: 'boolean', defaultValue: true, section: 'Tools' },
      { key: 'showDNSLookup', label: 'Show DNS Lookup Tool', type: 'boolean', defaultValue: true, section: 'Tools' },
      { key: 'showPortProbe', label: 'Show Port Probe Tool', type: 'boolean', defaultValue: false, section: 'Tools' },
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
  },
];

// Auto-register on module load
registerPanels('system', SYSTEM_PANELS);
registerPanels('arp-table', ARP_TABLE_PANELS);