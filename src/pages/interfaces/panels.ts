import { lazy } from 'react';
import { registerPanels } from '@/layout/panelRegistry';
import type { PanelDefinition } from '@/layout/types';

// --- Main Interfaces page panels ---
const InterfaceListPanel = lazy(() =>
  import('./panels/InterfaceListPanel').then((m) => ({ default: m.InterfaceListPanel })),
);

export const INTERFACES_PANELS: PanelDefinition[] = [
  {
    id: 'interface-list',
    title: 'Interface Assignments',
    description: 'View and manage network interface assignments',
    component: InterfaceListPanel,
    defaultLayout: { x: 0, y: 0, width: '100%', height: 512 },
    category: 'primary',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'layout', label: 'Layout Style', type: 'select', defaultValue: 'cards', options: [{ label: 'Cards', value: 'cards' }, { label: 'Table', value: 'table' }], section: 'Display' },
      { key: 'showStatus', label: 'Show Status Badge', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showIP', label: 'Show IP Address', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showMAC', label: 'Show MAC Address', type: 'boolean', defaultValue: false, section: 'Columns' },
      { key: 'showMTU', label: 'Show MTU', type: 'boolean', defaultValue: false, section: 'Columns' },
      { key: 'showMedia', label: 'Show Media/Speed Column (table)', type: 'boolean', defaultValue: false, section: 'Columns' },
      { key: 'showLinkDetails', label: 'Show Link Speed/Media (cards)', type: 'boolean', defaultValue: true, section: 'Card details' },
      { key: 'showTraffic', label: 'Show In/Out Traffic (cards)', type: 'boolean', defaultValue: true, section: 'Card details' },
      { key: 'showGateway', label: 'Show Gateway Status (cards)', type: 'boolean', defaultValue: true, section: 'Card details' },
      { key: 'compactMode', label: 'Compact Mode', type: 'boolean', defaultValue: false, section: 'Display' },
    ],
  },
];

registerPanels('interfaces', INTERFACES_PANELS);

// --- VLANs page panels ---
const VlansPanel = lazy(() =>
  import('./panels/VlansPanel').then((m) => ({ default: m.VlansPanel })),
);

export const VLANS_PANELS: PanelDefinition[] = [
  {
    id: 'vlans-list',
    title: 'VLANs',
    description: 'VLAN configuration and management',
    component: VlansPanel,
    defaultLayout: { x: 0, y: 0, width: '100%', height: 512 },
    category: 'primary',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showParentInterface', label: 'Show Parent Interface', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showTag', label: 'Show Tag', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showPriority', label: 'Show Priority', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showDescription', label: 'Show Description', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showEditAction', label: 'Show Edit Action', type: 'boolean', defaultValue: true, section: 'Features' },
      { key: 'showDeleteAction', label: 'Show Delete Action', type: 'boolean', defaultValue: true, section: 'Features' },
      { key: 'showAddButton', label: 'Show Add Button', type: 'boolean', defaultValue: true, section: 'Features' },
    ],
  },
];

registerPanels('interfaces-vlans', VLANS_PANELS);

// --- Bridges page panels ---
const BridgesPanel = lazy(() =>
  import('./panels/BridgesPanel').then((m) => ({ default: m.BridgesPanel })),
);

export const BRIDGES_PANELS: PanelDefinition[] = [
  {
    id: 'bridges-list',
    title: 'Bridges',
    description: 'Bridge group configuration',
    component: BridgesPanel,
    defaultLayout: { x: 0, y: 0, width: '100%', height: 512 },
    category: 'primary',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showMembers', label: 'Show Member Interfaces', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showDescription', label: 'Show Description', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showStp', label: 'Show STP', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showEditAction', label: 'Show Edit Action', type: 'boolean', defaultValue: true, section: 'Features' },
      { key: 'showDeleteAction', label: 'Show Delete Action', type: 'boolean', defaultValue: true, section: 'Features' },
      { key: 'showAddButton', label: 'Show Add Button', type: 'boolean', defaultValue: true, section: 'Features' },
    ],
  },
];

registerPanels('interfaces-bridges', BRIDGES_PANELS);

// --- GRE Tunnels page panels ---
const GreTunnelsPanel = lazy(() =>
  import('./panels/GreTunnelsPanel').then((m) => ({ default: m.GreTunnelsPanel })),
);

export const GRE_PANELS: PanelDefinition[] = [
  {
    id: 'gre-tunnels-list',
    title: 'GRE Tunnels',
    description: 'GRE tunnel configuration',
    component: GreTunnelsPanel,
    defaultLayout: { x: 0, y: 0, width: '100%', height: 512 },
    category: 'primary',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showId', label: 'Show Interface', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showDescription', label: 'Show Description', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showLocalAddress', label: 'Show Parent Interface', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showRemoteAddress', label: 'Show Remote Address', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showTunnelInterface', label: 'Show Tunnel Addresses', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showEditAction', label: 'Show Edit Action', type: 'boolean', defaultValue: true, section: 'Features' },
      { key: 'showDeleteAction', label: 'Show Delete Action', type: 'boolean', defaultValue: true, section: 'Features' },
      { key: 'showAddButton', label: 'Show Add Button', type: 'boolean', defaultValue: true, section: 'Features' },
    ],
  },
];

registerPanels('interfaces-gre', GRE_PANELS);

// --- LAGG page panels ---
const LaggPanel = lazy(() =>
  import('./panels/LaggPanel').then((m) => ({ default: m.LaggPanel })),
);

export const LAGG_PANELS: PanelDefinition[] = [
  {
    id: 'lagg-list',
    title: 'LAGG',
    description: 'Link aggregation configuration',
    component: LaggPanel,
    defaultLayout: { x: 0, y: 0, width: '100%', height: 512 },
    category: 'primary',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showId', label: 'Show Interface', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showDescription', label: 'Show Description', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showMembers', label: 'Show Members', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showProtocol', label: 'Show Protocol', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showEditAction', label: 'Show Edit Action', type: 'boolean', defaultValue: true, section: 'Features' },
      { key: 'showDeleteAction', label: 'Show Delete Action', type: 'boolean', defaultValue: true, section: 'Features' },
      { key: 'showAddButton', label: 'Show Add Button', type: 'boolean', defaultValue: true, section: 'Features' },
    ],
  },
];

registerPanels('interfaces-lagg', LAGG_PANELS);

// --- Interface Groups page panels ---
const InterfaceGroupsPanel = lazy(() =>
  import('./panels/InterfaceGroupsPanel').then((m) => ({ default: m.InterfaceGroupsPanel })),
);

export const INTERFACE_GROUPS_PANELS: PanelDefinition[] = [
  {
    id: 'interface-groups-list',
    title: 'Interface Groups',
    description: 'Interface group management',
    component: InterfaceGroupsPanel,
    defaultLayout: { x: 0, y: 0, width: '100%', height: 512 },
    category: 'primary',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showName', label: 'Show Name', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showDescription', label: 'Show Description', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showMembers', label: 'Show Member Interfaces', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showEditAction', label: 'Show Edit Action', type: 'boolean', defaultValue: true, section: 'Features' },
      { key: 'showDeleteAction', label: 'Show Delete Action', type: 'boolean', defaultValue: true, section: 'Features' },
      { key: 'showAddButton', label: 'Show Add Button', type: 'boolean', defaultValue: true, section: 'Features' },
    ],
  },
];

registerPanels('interfaces-groups', INTERFACE_GROUPS_PANELS);

// --- Virtual IPs page panels ---
const VirtualIpsPanel = lazy(() =>
  import('./panels/VirtualIpsPanel').then((m) => ({ default: m.VirtualIpsPanel })),
);

export const VIRTUAL_IPS_PANELS: PanelDefinition[] = [
  {
    id: 'virtual-ips-list',
    title: 'Virtual IPs',
    description: 'Virtual IP address management',
    component: VirtualIpsPanel,
    defaultLayout: { x: 0, y: 0, width: '100%', height: 512 },
    category: 'primary',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showIpAddress', label: 'Show IP Address', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showSubnetBits', label: 'Show Subnet Bits', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showInterface', label: 'Show Interface', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showType', label: 'Show Type', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showDescription', label: 'Show Description', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showEditAction', label: 'Show Edit Action', type: 'boolean', defaultValue: true, section: 'Features' },
      { key: 'showDeleteAction', label: 'Show Delete Action', type: 'boolean', defaultValue: true, section: 'Features' },
      { key: 'showAddButton', label: 'Show Add Button', type: 'boolean', defaultValue: true, section: 'Features' },
    ],
  },
];

registerPanels('interfaces-vips', VIRTUAL_IPS_PANELS);

// --- PPPs, QinQs, GIFs and Wireless page panels ---
const PppsPanel = lazy(() => import('./panels/PppsPanel').then((m) => ({ default: m.PppsPanel })));
const QinqsPanel = lazy(() => import('./panels/QinqsPanel').then((m) => ({ default: m.QinqsPanel })));
const GifsPanel = lazy(() => import('./panels/GifsPanel').then((m) => ({ default: m.GifsPanel })));
const WirelessClonesPanel = lazy(() =>
  import('./panels/WirelessClonesPanel').then((m) => ({ default: m.WirelessClonesPanel })),
);
const WirelessSettingsPanel = lazy(() =>
  import('./panels/WirelessSettingsPanel').then((m) => ({ default: m.WirelessSettingsPanel })),
);

const typePanel = (
  id: string, title: string, description: string, component: PanelDefinition['component'], y = 0, editOnly = false,
): PanelDefinition => ({
  id,
  title,
  description,
  component,
  defaultLayout: { x: 0, y, width: '100%', height: 512 },
  category: 'primary',
  minWidth: 300,
  minHeight: 200,
  componentConfigSchema: [
    { key: 'showDetails', label: 'Show Detail Columns', type: 'boolean', defaultValue: true, section: 'Columns' },
    ...(editOnly
      ? []
      : [
          { key: 'showDescription', label: 'Show Description', type: 'boolean' as const, defaultValue: true, section: 'Columns' },
          { key: 'showAddButton', label: 'Show Add Button', type: 'boolean' as const, defaultValue: true, section: 'Features' },
          { key: 'showDeleteAction', label: 'Show Delete Action', type: 'boolean' as const, defaultValue: true, section: 'Features' },
        ]),
    { key: 'showEditAction', label: 'Show Edit Action', type: 'boolean', defaultValue: true, section: 'Features' },
  ],
});

export const PPPS_PANELS = [typePanel('ppps-list', 'PPPs', 'PPP, PPPoE, PPTP and L2TP links', PppsPanel)];
export const QINQ_PANELS = [typePanel('qinqs-list', 'QinQs', 'Stacked VLANs', QinqsPanel)];
export const GIF_PANELS = [typePanel('gifs-list', 'GIF Tunnels', 'Generic tunnel interfaces', GifsPanel)];
export const WIRELESS_PANELS = [
  typePanel('wireless-clones', 'Wireless Interfaces', 'Cloned wireless interfaces', WirelessClonesPanel),
  typePanel('wireless-settings', 'Wireless Settings', 'Settings of assigned wireless interfaces', WirelessSettingsPanel, 528, true),
];

registerPanels('interfaces-ppps', PPPS_PANELS);
registerPanels('interfaces-qinqs', QINQ_PANELS);
registerPanels('interfaces-gifs', GIF_PANELS);
registerPanels('interfaces-wireless', WIRELESS_PANELS);
