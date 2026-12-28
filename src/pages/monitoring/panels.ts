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
const PacketCapturePanel = lazy(() =>
  import('./panels/PacketCapturePanel').then((m) => ({ default: m.PacketCapturePanel })),
);
const NetworkToolsPanel = lazy(() =>
  import('./panels/NetworkToolsPanel').then((m) => ({ default: m.NetworkToolsPanel })),
);
const SystemReportsPanel = lazy(() =>
  import('./panels/SystemReportsPanel').then((m) => ({ default: m.SystemReportsPanel })),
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
    ],
  },
  {
    id: 'packet-capture',
    title: 'Packet Capture',
    description: 'Capture, view and download packets',
    component: PacketCapturePanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'monitoring',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showFilters', label: 'Show Filter Fields', type: 'boolean', defaultValue: true, section: 'Display' },
    ],
  },
  {
    id: 'network-tools',
    title: 'Network Tools',
    description: 'Traceroute, DNS lookup and port test',
    component: NetworkToolsPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'monitoring',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'defaultTool', label: 'Tool Shown First', type: 'select', defaultValue: 'traceroute', options: [{ label: 'Traceroute', value: 'traceroute' }, { label: 'DNS Lookup', value: 'dns' }, { label: 'Test Port', value: 'port' }], section: 'Display' },
    ],
  },
  {
    id: 'system-reports',
    title: 'System Reports',
    description: 'Sockets, state summary, system activity and S.M.A.R.T.',
    component: SystemReportsPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'monitoring',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'defaultReport', label: 'Report Opened First', type: 'select', defaultValue: 'none', options: [{ label: 'None', value: 'none' }, { label: 'Sockets', value: 'sockets' }, { label: 'State Summary', value: 'states' }, { label: 'System Activity', value: 'activity' }, { label: 'S.M.A.R.T.', value: 'smart' }], section: 'Display' },
    ],
  },
];

MONITORING_PANELS.push(
  {
    id: 'rrd-graphs',
    title: 'Monitoring History',
    description: 'RRD history graphs',
    component: lazy(() => import('./panels/RrdGraphsPanel').then((m) => ({ default: m.RrdGraphsPanel }))),
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: 720 },
    category: 'monitoring',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showSummary', label: 'Show Summary Table', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'invert', label: 'Draw Outbound Downwards', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'refreshInterval', label: 'Refresh Every (seconds, 0 = off)', type: 'number', defaultValue: 0, min: 0, max: 3600, step: 10, section: 'Display' },
    ],
  },
  {
    id: 'log-summary',
    title: 'Firewall Log Summary',
    description: 'Most frequent actions, addresses and ports of the firewall log',
    component: lazy(() => import('./panels/LogSummaryPanel').then((m) => ({ default: m.LogSummaryPanel }))),
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'monitoring',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'entries', label: 'Log Entries Read', type: 'number', defaultValue: 5000, min: 100, max: 10000, step: 100, section: 'Display' },
      { key: 'top', label: 'Rows Per Table', type: 'number', defaultValue: 10, min: 3, max: 50, step: 1, section: 'Display' },
    ],
  },
);

// Auto-register on module load
registerPanels('monitoring', MONITORING_PANELS);