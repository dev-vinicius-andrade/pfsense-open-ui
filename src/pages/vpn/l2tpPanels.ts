import { lazy } from 'react';
import { registerPanels } from '@/layout/panelRegistry';
import type { PanelDefinition } from '@/layout/types';

const L2tpPanel = lazy(() => import('./panels/L2tpPanel').then((m) => ({ default: m.L2tpPanel })));

export const L2TP_PANELS: PanelDefinition[] = [
  {
    id: 'l2tp',
    title: 'L2TP',
    description: 'L2TP server configuration and users',
    component: L2tpPanel,
    defaultLayout: { x: 0, y: 0, width: '100%', height: 480 },
    category: 'vpn',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showUsers', label: 'Show Users', type: 'boolean', defaultValue: true, section: 'Display' },
      { key: 'compactMode', label: 'Compact Mode', type: 'boolean', defaultValue: false, section: 'Display' },
    ],
  },
];

registerPanels('vpn-l2tp', L2TP_PANELS);
