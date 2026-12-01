import { lazy } from 'react';
import { registerPanels } from '@/layout/panelRegistry';
import type { PanelDefinition } from '@/layout/types';

const OpenVpnPanel = lazy(() =>
  import('./panels/OpenVpnPanel').then((m) => ({ default: m.OpenVpnPanel })),
);
const WireGuardPanel = lazy(() =>
  import('./panels/WireGuardPanel').then((m) => ({ default: m.WireGuardPanel })),
);
const IpsecPanel = lazy(() =>
  import('./panels/IpsecPanel').then((m) => ({ default: m.IpsecPanel })),
);

// Canvas-based default layout (pixels).
// Panels arranged vertically: openvpn, wireguard, ipsec
const FULL_WIDTH = '100%';
const ROW_HEIGHT = 480;
// Only the first panel is visible by default; others are hidden.
// Users toggle visibility via edit mode for tab-like behavior.
export const VPN_PANELS: PanelDefinition[] = [
  {
    id: 'openvpn',
    title: 'OpenVPN',
    description: 'OpenVPN server and client configuration',
    component: OpenVpnPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'vpn',
    minWidth: 300,
    minHeight: 200,
  },
  {
    id: 'wireguard',
    title: 'WireGuard',
    description: 'WireGuard tunnel and peer configuration',
    component: WireGuardPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'vpn',
    minWidth: 300,
    minHeight: 200,
  },
  {
    id: 'ipsec',
    title: 'IPsec',
    description: 'IPsec Phase 1 and Phase 2 configuration',
    component: IpsecPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: ROW_HEIGHT },
    category: 'vpn',
    minWidth: 300,
    minHeight: 200,
  },
];

// Auto-register on module load
registerPanels('vpn', VPN_PANELS);