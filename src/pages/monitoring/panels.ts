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
    componentConfigSchema: [
      { key: 'showAddress', label: 'Show Address Column', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showLatency', label: 'Show Latency Column', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showLoss', label: 'Show Loss Column', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showRTT', label: 'Show RTT Column', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'compactMode', label: 'Compact Mode', type: 'boolean', defaultValue: false, section: 'Display' },
    ],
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
    componentConfigSchema: [
      { key: 'showInbound', label: 'Show Inbound Traffic', type: 'boolean', defaultValue: true, section: 'Series' },
      { key: 'showOutbound', label: 'Show Outbound Traffic', type: 'boolean', defaultValue: true, section: 'Series' },
      { key: 'timeRange', label: 'Time Range', type: 'select', defaultValue: '5m', options: [{ label: '5 Minutes', value: '5m' }, { label: '15 Minutes', value: '15m' }, { label: '1 Hour', value: '1h' }], section: 'Display' },
      { key: 'autoRefresh', label: 'Auto Refresh', type: 'boolean', defaultValue: true, section: 'Display' },
    ],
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
    componentConfigSchema: [
      { key: 'showTimestamp', label: 'Show Timestamp', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showSource', label: 'Show Source', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showDestination', label: 'Show Destination', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showProtocol', label: 'Show Protocol', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'autoScroll', label: 'Auto Scroll', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'maxEntries', label: 'Max Entries', type: 'number', defaultValue: 100, min: 10, max: 1000, step: 10, section: 'Display' },
    ],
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
    componentConfigSchema: [
      { key: 'showProtocol', label: 'Show Protocol Column', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showSource', label: 'Show Source Column', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showDestination', label: 'Show Destination Column', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showAge', label: 'Show Age Column', type: 'boolean', defaultValue: false, section: 'Columns' },
      { key: 'showExpire', label: 'Show Expire Column', type: 'boolean', defaultValue: false, section: 'Columns' },
      { key: 'compactMode', label: 'Compact Mode', type: 'boolean', defaultValue: false, section: 'Display' },
    ],
  },
];

// Auto-register on module load
registerPanels('monitoring', MONITORING_PANELS);