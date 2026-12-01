import { lazy } from 'react';
import { registerPanels } from '@/layout/panelRegistry';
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
  },
];

// Auto-register on module load
registerPanels('nat', NAT_PANELS);