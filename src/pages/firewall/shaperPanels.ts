import { lazy } from 'react';
import { registerPanels } from '@/layout/panelRegistry';
import type { PanelDefinition } from '@/layout/types';

const ShaperQueuesPanel = lazy(() => import('./shaperPanels/ShaperQueuesPanel').then((m) => ({ default: m.ShaperQueuesPanel })));
const LimitersPanel = lazy(() => import('./shaperPanels/LimitersPanel').then((m) => ({ default: m.LimitersPanel })));
const QueueStatusPanel = lazy(() => import('./shaperPanels/QueueStatusPanel').then((m) => ({ default: m.QueueStatusPanel })));

const FULL_WIDTH = '100%';
const HEIGHT = 320;

export const SHAPER_PANELS: PanelDefinition[] = [
  {
    id: 'shaper-queues',
    title: 'Traffic Shaper',
    description: 'Shaped interfaces and their queues',
    component: ShaperQueuesPanel,
    defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: HEIGHT },
    category: 'primary',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showDescription', label: 'Show Description', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showQueueLimit', label: 'Show Queue Limit', type: 'boolean', defaultValue: true, section: 'Columns' },
    ],
  },
  {
    id: 'shaper-limiters',
    title: 'Limiters',
    description: 'Bandwidth limiters and their queues',
    component: LimitersPanel,
    defaultLayout: { x: 0, y: HEIGHT, width: FULL_WIDTH, height: HEIGHT },
    category: 'primary',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'showDescription', label: 'Show Description', type: 'boolean', defaultValue: true, section: 'Columns' },
      { key: 'showMask', label: 'Show Mask', type: 'boolean', defaultValue: true, section: 'Columns' },
    ],
  },
  {
    id: 'queue-status',
    title: 'Queue Status',
    description: 'Live traffic through each queue',
    component: QueueStatusPanel,
    defaultLayout: { x: 0, y: HEIGHT * 2, width: FULL_WIDTH, height: HEIGHT },
    category: 'monitoring',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      { key: 'refreshSeconds', label: 'Refresh (seconds)', type: 'number', defaultValue: 2, min: 1, max: 60, step: 1, section: 'Display' },
      { key: 'showBorrows', label: 'Show Borrows and Suspends', type: 'boolean', defaultValue: true, section: 'Columns' },
    ],
  },
];

registerPanels('firewall-shaper', SHAPER_PANELS);
