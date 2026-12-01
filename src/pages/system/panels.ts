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
// All panels stacked vertically, full width.
const FULL_WIDTH = '100%';
const ROW_HEIGHT = 480;
const GAP = 16;

export const SYSTEM_PANELS: PanelDefinition[] = [
  {
    id: 'general-setup',
    title: 'General Setup',
    description: 'General system configuration',
    component: GeneralSetupPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'settings',
    minWidth: 300,
    minHeight: 200,
  },
  {
    id: 'users',
    title: 'Users & Groups',
    description: 'User and group management',
    component: UsersPanel,
    defaultLayout: { x: 0, y: ROW_HEIGHT + GAP, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'settings',
    minWidth: 300,
    minHeight: 200,
  },
  {
    id: 'certificates',
    title: 'Certificates',
    description: 'Certificate authority and certificate management',
    component: CertificatesPanel,
    defaultLayout: { x: 0, y: (ROW_HEIGHT + GAP) * 2, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'settings',
    minWidth: 300,
    minHeight: 200,
  },
  {
    id: 'firmware',
    title: 'Firmware',
    description: 'Firmware update and upgrade',
    component: FirmwarePanel,
    defaultLayout: { x: 0, y: (ROW_HEIGHT + GAP) * 3, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'settings',
    minWidth: 300,
    minHeight: 200,
  },
  {
    id: 'packages',
    title: 'Packages',
    description: 'Package installation and management',
    component: PackagesPanel,
    defaultLayout: { x: 0, y: (ROW_HEIGHT + GAP) * 4, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'settings',
    minWidth: 300,
    minHeight: 200,
  },
  {
    id: 'tunables',
    title: 'Tunables',
    description: 'System tunable parameters',
    component: TunablesPanel,
    defaultLayout: { x: 0, y: (ROW_HEIGHT + GAP) * 5, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'settings',
    minWidth: 300,
    minHeight: 200,
  },
  {
    id: 'diagnostics',
    title: 'Diagnostics',
    description: 'System diagnostics and tools',
    component: DiagnosticsPanel,
    defaultLayout: { x: 0, y: (ROW_HEIGHT + GAP) * 6, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'settings',
    minWidth: 300,
    minHeight: 200,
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