import { lazy } from 'react';
import { registerPanels } from '../panelRegistry';
import type { PanelDefinition } from '../types';

const TabContainerPanel = lazy(() =>
  import('./TabContainerPanel').then((m) => ({ default: m.TabContainerPanel })),
);

export const CORE_PANELS: PanelDefinition[] = [
  {
    id: 'tab-container',
    title: 'Tab Container',
    description: 'Displays other panels as tabs with configurable orientation',
    component: TabContainerPanel,
    defaultLayout: { x: 0, y: 0, width: '100%', height: 400 },
    category: 'layout',
    minWidth: 300,
    minHeight: 200,
    componentConfigSchema: [
      {
        key: 'orientation',
        label: 'Tab Orientation',
        type: 'select',
        defaultValue: 'left',
        options: [
          { label: 'Top', value: 'top' },
          { label: 'Bottom', value: 'bottom' },
          { label: 'Left', value: 'left' },
          { label: 'Right', value: 'right' },
        ],
        section: 'Layout',
      },
      {
        key: 'tabs',
        label: 'Tabs',
        type: 'text',
        defaultValue: [],
        section: 'Tabs',
      },
    ],
  },
];

// Auto-register on module load
registerPanels('core', CORE_PANELS);