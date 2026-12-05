import { lazy } from 'react';
import { registerPanels } from '../panelRegistry';
import type { PanelDefinition } from '../types';

const TabContainerPanel = lazy(() =>
  import('./TabContainerPanel').then((m) => ({ default: m.TabContainerPanel })),
);

export const CORE_PAGE_ID = 'core';
export const TAB_CONTAINER_PANEL_ID = 'tab-container';

// No componentConfigSchema: the generic ComponentConfigEditor cannot edit a
// tab list, and a schema default for orientation would hide the panel's
// tabOrientation fallback. TabContainerEditor edits this panel instead.
export const CORE_PANELS: PanelDefinition[] = [
  {
    id: TAB_CONTAINER_PANEL_ID,
    title: 'Tab Container',
    description: 'Shows other panels as tabs on the top, bottom, left or right',
    component: TabContainerPanel,
    defaultLayout: { x: 0, y: 0, width: '100%', height: 480 },
    category: 'layout',
    minWidth: 320,
    minHeight: 200,
  },
];

registerPanels(CORE_PAGE_ID, CORE_PANELS);
