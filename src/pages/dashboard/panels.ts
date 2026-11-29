import { lazy } from 'react';
import { registerPanels } from '@/layout/panelRegistry';
import type { PanelDefinition } from '@/layout/types';

const SystemStatsPanel = lazy(() =>
  import('./panels/SystemStatsPanel').then((m) => ({ default: m.SystemStatsPanel })),
);
const VersionAndStatesPanel = lazy(() =>
  import('./panels/VersionAndStatesPanel').then((m) => ({ default: m.VersionAndStatesPanel })),
);
const GatewaysPanel = lazy(() =>
  import('./panels/GatewaysPanel').then((m) => ({ default: m.GatewaysPanel })),
);
const InterfacesPanel = lazy(() =>
  import('./panels/InterfacesPanel').then((m) => ({ default: m.InterfacesPanel })),
);
const ServicesPanel = lazy(() =>
  import('./panels/ServicesPanel').then((m) => ({ default: m.ServicesPanel })),
);

// Canvas-based default layout (pixels).
// Row 1: system-stats + version-states side by side
// Row 2: gateways + interfaces side by side
// Row 3: services full width
const HALF_WIDTH = '50%';
const FULL_WIDTH = '100%';
const ROW_HEIGHT = 320;
const ROW_GAP = 16;

export const DASHBOARD_PANELS: PanelDefinition[] = [
  {
    id: 'system-stats',
    title: 'System Stats',
    description: 'CPU, memory, disk usage',
    component: SystemStatsPanel,
    defaultLayout: { x: 0, y: 0, width: HALF_WIDTH, height: ROW_HEIGHT },
    category: 'system',
    minWidth: 300,
    minHeight: 200,
  },
  {
    id: 'version-states',
    title: 'Version & States',
    description: 'System version and state table',
    component: VersionAndStatesPanel,
    defaultLayout: { x: 0, y: 0, width: HALF_WIDTH, height: ROW_HEIGHT },
    category: 'system',
    minWidth: 300,
    minHeight: 200,
  },
  {
    id: 'gateways',
    title: 'Gateways',
    description: 'Gateway monitoring status',
    component: GatewaysPanel,
    defaultLayout: { x: 0, y: ROW_HEIGHT + ROW_GAP, width: HALF_WIDTH, height: ROW_HEIGHT },
    category: 'network',
    minWidth: 300,
    minHeight: 200,
  },
  {
    id: 'interfaces',
    title: 'Interfaces',
    description: 'Interface status and traffic',
    component: InterfacesPanel,
    defaultLayout: { x: 0, y: ROW_HEIGHT + ROW_GAP, width: HALF_WIDTH, height: ROW_HEIGHT },
    category: 'network',
    minWidth: 300,
    minHeight: 200,
  },
  {
    id: 'services',
    title: 'Services',
    description: 'Running services status',
    component: ServicesPanel,
    defaultLayout: { x: 0, y: (ROW_HEIGHT + ROW_GAP) * 2, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'services',
    minWidth: 300,
    minHeight: 200,
  },
];

// Auto-register on module load
registerPanels('dashboard', DASHBOARD_PANELS);