import { lazy } from 'react';
import { registerPanels } from '@/layout/panelRegistry';
import type { PanelDefinition } from '@/layout/types';

const HealthPanel = lazy(() =>
  import('./panels/HealthPanel').then((m) => ({ default: m.HealthPanel })),
);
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
const ROW_HEIGHT = 200;

export const DASHBOARD_PANELS: PanelDefinition[] = [
  {
    id: 'health',
    title: 'Health',
    description: 'Overall verdict and what needs attention',
    component: HealthPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: 72 },
    category: 'system',
    minWidth: 300,
    minHeight: 56,
    componentConfigSchema: [
      { key: 'showIssues', label: 'List what needs attention', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'showCounts', label: 'Show gateway/service/resource counts', type: 'boolean', defaultValue: true, section: 'Display' },
    ],
  },
  {
    id: 'system-stats',
    title: 'System Stats',
    description: 'CPU, memory, disk usage',
    component: SystemStatsPanel,
    defaultLayout: { x: 0, y: 0, width: HALF_WIDTH, height: ROW_HEIGHT },
    category: 'system',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'chartType', label: 'Chart Type', type: 'select', defaultValue: 'linear', options: [{ label: 'Gauge', value: 'gauge' }, { label: 'Linear Progress', value: 'linear' }], section: 'Display' },
      { key: 'showCpu', label: 'Show CPU Usage', type: 'boolean', defaultValue: true, section: 'Metrics' },
      { key: 'showMemory', label: 'Show Memory Usage', type: 'boolean', defaultValue: true, section: 'Metrics' },
      { key: 'showDisk', label: 'Show Disk Usage', type: 'boolean', defaultValue: true, section: 'Metrics' },
      { key: 'showUptime', label: 'Show Uptime', type: 'boolean', defaultValue: true, section: 'Metrics' },
      { key: 'showLoadAverage', label: 'Show Load Average', type: 'boolean', defaultValue: true, section: 'Metrics' },
    ],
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
    componentConfigSchema: [
      { key: 'showVersion', label: 'Show Version', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'showPlatform', label: 'Show Platform', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'showBuildDate', label: 'Show Build Date', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'showStateTable', label: 'Show State Table', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'stateTableStyle', label: 'State Table Style', type: 'select', defaultValue: 'bar', options: [{ label: 'Progress Bar', value: 'bar' }, { label: 'Text Only', value: 'text' }], section: 'Display' },
    ],
  },
  {
    id: 'gateways',
    title: 'Gateways',
    description: 'Gateway monitoring status',
    component: GatewaysPanel,
    defaultLayout: { x: 0, y: 0, width: HALF_WIDTH, height: ROW_HEIGHT },
    category: 'network',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showAddress', label: 'Show Address Column', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showLatency', label: 'Show Latency Column', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showLoss', label: 'Show Loss Column', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'compactMode', label: 'Compact Mode', type: 'boolean', defaultValue: false, section: 'Display' },
    ],
  },
  {
    id: 'interfaces',
    title: 'Interfaces',
    description: 'Interface status and traffic',
    component: InterfacesPanel,
    defaultLayout: { x: 0, y: 0, width: HALF_WIDTH, height: ROW_HEIGHT },
    category: 'network',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'layout', label: 'Layout Style', type: 'select', defaultValue: 'table', options: [{ label: 'Table', value: 'table' }, { label: 'Cards', value: 'cards' }], section: 'Display' },
      { key: 'showInOut', label: 'Show IN/OUT Traffic', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showIp', label: 'Show IP Address', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showStatus', label: 'Show Status Badge', type: 'boolean', defaultValue: true, section: 'Columns' },
    ],
  },
  {
    id: 'services',
    title: 'Services',
    description: 'Running services status',
    component: ServicesPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'services',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'layout', label: 'Layout Style', type: 'select', defaultValue: 'grid', options: [{ label: 'Grid', value: 'grid' }, { label: 'List', value: 'list' }], section: 'Display' },
      { key: 'showDescription', label: 'Show Description', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'showStatusIcon', label: 'Show Status Icon', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'compactMode', label: 'Compact Mode', type: 'boolean', defaultValue: false, section: 'Display' },
    ],
  },
];

// Auto-register on module load
registerPanels('dashboard', DASHBOARD_PANELS);