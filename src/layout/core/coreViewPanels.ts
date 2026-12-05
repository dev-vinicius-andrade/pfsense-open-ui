import { lazy } from 'react';
import { registerPanels } from '../panelRegistry';
import type { PanelDefinition } from '../types';

// DHCP Static Mappings and DHCP Leases exist only as routed pages, not as
// registered panels. These adapters make them addressable as catalog refs
// (`core-views:dhcp-static-mappings`, `core-views:dhcp-leases`) so a tab
// container can show them. The page id is deliberately not a routed page id,
// so no route gains an Edit Layout button.
const DhcpStaticMappingsPage = lazy(() =>
  import('@/pages/services/DhcpStaticMappingsPage').then((m) => ({ default: m.DhcpStaticMappingsPage })),
);
const DhcpLeasesPage = lazy(() =>
  import('@/pages/services/DhcpLeasesPage').then((m) => ({ default: m.DhcpLeasesPage })),
);

export const CORE_VIEWS_PAGE_ID = 'core-views';

export const CORE_VIEW_PANELS: PanelDefinition[] = [
  {
    id: 'dhcp-static-mappings',
    title: 'DHCP Static Mappings',
    description: 'DHCP static mappings page as a panel',
    component: DhcpStaticMappingsPage,
    defaultLayout: { x: 0, y: 0, width: '100%', height: 480, visible: false },
    category: 'services',
    minWidth: 300,
    minHeight: 200,
  },
  {
    id: 'dhcp-leases',
    title: 'DHCP Leases',
    description: 'DHCP leases page as a panel',
    component: DhcpLeasesPage,
    defaultLayout: { x: 0, y: 0, width: '100%', height: 480, visible: false },
    category: 'services',
    minWidth: 300,
    minHeight: 200,
  },
];

registerPanels(CORE_VIEWS_PAGE_ID, CORE_VIEW_PANELS);
