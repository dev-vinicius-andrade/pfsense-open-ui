import { lazy } from 'react';
import { registerPanelContext, registerPanels } from '@/layout/panelRegistry';
import type { PanelDefinition } from '@/layout/types';

const PortForwardsPanel = lazy(() =>
  import('./panels/PortForwardsPanel').then((m) => ({ default: m.PortForwardsPanel })),
);
const OutboundNatPanel = lazy(() =>
  import('./panels/OutboundNatPanel').then((m) => ({ default: m.OutboundNatPanel })),
);
const OneToOneNatPanel = lazy(() =>
  import('./panels/OneToOneNatPanel').then((m) => ({ default: m.OneToOneNatPanel })),
);

const NptPanel = lazy(() =>
  import('./panels/NptPanel').then((m) => ({ default: m.NptPanel })),
);

// Canvas-based default layout (pixels).
// Panels arranged vertically: port-forwards, outbound-nat, one-to-one-nat
const FULL_WIDTH = '100%';
const ROW_HEIGHT = 480;
// Only the first panel is visible by default; others are hidden.
// Users toggle visibility via edit mode for tab-like behavior.
export const NAT_PANELS: PanelDefinition[] = [
  {
    id: 'port-forwards',
    title: 'Port Forwarding',
    description: 'Port forward rules with drag-to-reorder',
    component: PortForwardsPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'primary',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'compactMode', label: 'Compact Mode', type: 'boolean', defaultValue: false, section: 'Display' },
      { key: 'showStatus', label: 'Show Status', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showInterface', label: 'Show Interface', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showProtocol', label: 'Show Protocol', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showSource', label: 'Show Source', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showDestination', label: 'Show Destination', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showTarget', label: 'Show Redirect Target', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showDescription', label: 'Show Description', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'enableReorder', label: 'Enable Drag-to-Reorder', type: 'boolean', defaultValue: true, section: 'Features' },
      { key: 'showRefreshButton', label: 'Show Refresh Button', type: 'boolean', defaultValue: true, section: 'Features' },
      { key: 'showAddButton', label: 'Show Add Button', type: 'boolean', defaultValue: true, section: 'Features' },
    ],
  },
  {
    id: 'outbound-nat',
    title: 'Outbound NAT',
    description: 'Outbound NAT mappings and mode configuration',
    component: OutboundNatPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'primary',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'compactMode', label: 'Compact Mode', type: 'boolean', defaultValue: false, section: 'Display' },
      { key: 'showStatus', label: 'Show Status', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showInterface', label: 'Show Interface', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showProtocol', label: 'Show Protocol', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showSource', label: 'Show Source', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showDestination', label: 'Show Destination', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showTranslation', label: 'Show Translation', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showDescription', label: 'Show Description', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showModeSelector', label: 'Show NAT Mode Selector', type: 'boolean', defaultValue: true, section: 'Features' },
      { key: 'showRefreshButton', label: 'Show Refresh Button', type: 'boolean', defaultValue: true, section: 'Features' },
      { key: 'showAddButton', label: 'Show Add Button', type: 'boolean', defaultValue: true, section: 'Features' },
    ],
  },
  {
    id: 'one-to-one-nat',
    title: '1:1 NAT',
    description: 'One-to-one NAT mappings',
    component: OneToOneNatPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'primary',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'compactMode', label: 'Compact Mode', type: 'boolean', defaultValue: false, section: 'Display' },
      { key: 'showStatus', label: 'Show Status', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showInterface', label: 'Show Interface', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showExternalIp', label: 'Show External IP', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showInternalIp', label: 'Show Internal IP', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showDestination', label: 'Show Destination', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showDescription', label: 'Show Description', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showRefreshButton', label: 'Show Refresh Button', type: 'boolean', defaultValue: true, section: 'Features' },
      { key: 'showAddButton', label: 'Show Add Button', type: 'boolean', defaultValue: true, section: 'Features' },
    ],
  },
  {
    id: 'npt',
    title: 'NPt',
    description: 'IPv6 network prefix translation',
    component: NptPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'primary',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showInterface', label: 'Show Interface', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showDescription', label: 'Show Description', type: 'boolean', defaultValue: true, section: 'Columns' },
    ],
  },
];

// Auto-register on module load
registerPanels('nat', NAT_PANELS);

// NAT panels read NatContext (their dialogs are inside the panels); outside this page each gets its own.
registerPanelContext(
  'nat',
  lazy(() => import('./NatContext').then((m) => ({ default: m.NatContextProvider }))),
);