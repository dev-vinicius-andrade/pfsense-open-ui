import { lazy } from 'react';
import { registerPanels } from '@/layout/panelRegistry';
import { registerLegacyPageSplit } from '@/layout/legacyPageIds';
import type { PanelDefinition } from '@/layout/types';
import { VPN_TABS, vpnTabPageId } from './vpnTabs';

const OpenVpnPanel = lazy(() =>
  import('./panels/OpenVpnPanel').then((m) => ({ default: m.OpenVpnPanel })),
);
const WireGuardPanel = lazy(() =>
  import('./panels/WireGuardPanel').then((m) => ({ default: m.WireGuardPanel })),
);
const IpsecPanel = lazy(() =>
  import('./panels/IpsecPanel').then((m) => ({ default: m.IpsecPanel })),
);

// Canvas-based default layout (pixels). One full-width panel per tab page.
const FULL_WIDTH = '100%';
const ROW_HEIGHT = 480;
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
      { key: 'showCSC', label: 'Show Client Specific Overrides', type: 'boolean', defaultValue: true, section: 'Tabs' },
      { key: 'showExport', label: 'Show Client Export', type: 'boolean', defaultValue: true, section: 'Tabs' },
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
      { key: 'showSettings', label: 'Show Service Settings', type: 'boolean', defaultValue: true, section: 'Tabs' },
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
      { key: 'showMobileUsers', label: 'Show Mobile Clients', type: 'boolean', defaultValue: true, section: 'Tabs' },
      { key: 'showPreSharedKeys', label: 'Show Pre-Shared Keys', type: 'boolean', defaultValue: true, section: 'Tabs' },
      { key: 'showAdvanced', label: 'Show Advanced Settings', type: 'boolean', defaultValue: true, section: 'Tabs' },
      { key: 'showStatus', label: 'Show Status Column', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'compactMode', label: 'Compact Mode', type: 'boolean', defaultValue: false, section: 'Display' },
    ],
  },
];

// Each VPN type is its own route-backed tab (/vpn/<tab>) and its own canvas page
// (`vpn-<tab>`), so layouts are customised per tab. Panel ids and schemas are
// unchanged; legacy `vpn:<panelId>` keys are aliased in src/layout/legacyPageIds.ts.
for (const tab of VPN_TABS) {
  registerPanels(vpnTabPageId(tab), VPN_PANELS.filter((p) => p.id === tab));
}
registerLegacyPageSplit('vpn', Object.fromEntries(VPN_TABS.map((tab) => [tab, vpnTabPageId(tab)])));