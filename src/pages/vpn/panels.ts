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
    componentConfigSchema: [
      { key: 'showServers', label: 'Show Servers Tab', type: 'boolean', defaultValue: true, section: 'Tabs' },
      { key: 'showClients', label: 'Show Clients Tab', type: 'boolean', defaultValue: true, section: 'Tabs' },
      { key: 'showCSC', label: 'Show Client Specific Overrides', type: 'boolean', defaultValue: false, section: 'Tabs' },
      { key: 'showWizard', label: 'Show Wizard Button', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'compactMode', label: 'Compact Mode', type: 'boolean', defaultValue: false, section: 'Display' },
    ],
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
    componentConfigSchema: [
      { key: 'showTunnels', label: 'Show Tunnels Tab', type: 'boolean', defaultValue: true, section: 'Tabs' },
      { key: 'showPeers', label: 'Show Peers Tab', type: 'boolean', defaultValue: true, section: 'Tabs' },
      { key: 'showKeys', label: 'Show Public Keys', type: 'boolean', defaultValue: false, section: 'Display' },
      { key: 'showEndpoint', label: 'Show Endpoint Column', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'compactMode', label: 'Compact Mode', type: 'boolean', defaultValue: false, section: 'Display' },
    ],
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
    componentConfigSchema: [
      { key: 'showPhase1', label: 'Show Phase 1 Tab', type: 'boolean', defaultValue: true, section: 'Tabs' },
      { key: 'showPhase2', label: 'Show Phase 2 Tab', type: 'boolean', defaultValue: true, section: 'Tabs' },
      { key: 'showMobileUsers', label: 'Show Mobile Users Tab', type: 'boolean', defaultValue: false, section: 'Tabs' },
      { key: 'showPreSharedKeys', label: 'Show Pre-Shared Keys Tab', type: 'boolean', defaultValue: false, section: 'Tabs' },
      { key: 'showStatus', label: 'Show Status Column', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'compactMode', label: 'Compact Mode', type: 'boolean', defaultValue: false, section: 'Display' },
    ],
  },
];

// Auto-register on module load
registerPanels('vpn', VPN_PANELS);