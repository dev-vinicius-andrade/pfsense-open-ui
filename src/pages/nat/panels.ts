import { lazy } from 'react';
import { registerPanels } from '@/layout/panelRegistry';
import type { PanelDefinition } from '@/layout/types';

const NatTabsPanel = lazy(() =>
  import('./panels/NatTabsPanel').then((m) => ({ default: m.NatTabsPanel })),
);
const PortForwardsPanel = lazy(() =>
  import('./panels/PortForwardsPanel').then((m) => ({ default: m.PortForwardsPanel })),
);
const OutboundNatPanel = lazy(() =>
  import('./panels/OutboundNatPanel').then((m) => ({ default: m.OutboundNatPanel })),
);
const OneToOneNatPanel = lazy(() =>
  import('./panels/OneToOneNatPanel').then((m) => ({ default: m.OneToOneNatPanel })),
);

export const NAT_PANELS: PanelDefinition[] = [
  {
    id: 'nat-tabs',
    title: 'NAT Tabs',
    description: 'Select NAT type to configure',
    component: NatTabsPanel,
    defaultLayout: { x: 0, y: 0, width: '100%', height: 64 },
    category: 'navigation',
    minWidth: 200,
    minHeight: 48,
  },
  {
    id: 'port-forwards',
    title: 'Port Forwarding',
    description: 'Port forward rules with drag-to-reorder',
    component: PortForwardsPanel,
    defaultLayout: { x: 0, y: 64, width: '100%', height: 512 },
    category: 'primary',
    minWidth: 300,
    minHeight: 200,
  },
  {
    id: 'outbound-nat',
    title: 'Outbound NAT',
    description: 'Outbound NAT mappings and mode configuration',
    component: OutboundNatPanel,
    defaultLayout: { x: 0, y: 576, width: '100%', height: 512 },
    category: 'primary',
    minWidth: 300,
    minHeight: 200,
  },
  {
    id: 'one-to-one-nat',
    title: '1:1 NAT',
    description: 'One-to-one NAT mappings',
    component: OneToOneNatPanel,
    defaultLayout: { x: 0, y: 1088, width: '100%', height: 512 },
    category: 'primary',
    minWidth: 300,
    minHeight: 200,
  },
];

// Auto-register on module load
registerPanels('nat', NAT_PANELS);