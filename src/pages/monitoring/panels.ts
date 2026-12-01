import { lazy } from 'react';
import { registerPanels } from '@/layout/panelRegistry';
import type { PanelDefinition } from '@/layout/types';

const GatewaysPanel = lazy(() =>
  import('./panels/GatewaysPanel').then((m) => ({ default: m.GatewaysPanel })),
);
const TrafficGraphsPanel = lazy(() =>
  import('./panels/TrafficGraphsPanel').then((m) => ({ default: m.TrafficGraphsPanel })),
);
const LiveLogsPanel = lazy(() =>
  import('./panels/LiveLogsPanel').then((m) => ({ default: m.LiveLogsPanel })),
);
const StateTablePanel = lazy(() =>
  import('./panels/StateTablePanel').then((m) => ({ default: m.StateTablePanel })),
);

// Canvas-based default layout (pixels).
// All panels stacked vertically, full width.
const FULL_WIDTH = '100%';
const ROW_HEIGHT = 480;
// Only the first panel is visible by default; others are hidden.
// Users toggle visibility via edit mode for tab-like behavior.
export const MONITORING_PANELS: PanelDefinition[] = [
  {
    id: 'gateways',
    title: 'Gateways',
    description: 'Gateway status and monitoring',
    component: GatewaysPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'monitoring',
    minWidth: 300,
    minHeight: 200,
  },
  {
    id: 'traffic-graphs',
    title: 'Traffic Graphs',
    description: 'Real-time traffic graph visualization',
    component: TrafficGraphsPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'monitoring',
    minWidth: 300,
    minHeight: 200,
  },
  {
    id: 'live-logs',
    title: 'Live Logs',
    description: 'Real-time firewall log viewer',
    component: LiveLogsPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'monitoring',
    minWidth: 300,
    minHeight: 200,
  },
  {
    id: 'state-table',
    title: 'State Table',
    description: 'Active firewall state entries',
    component: StateTablePanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'monitoring',
    minWidth: 300,
    minHeight: 200,
  },
];

// Auto-register on module load
registerPanels('monitoring', MONITORING_PANELS);