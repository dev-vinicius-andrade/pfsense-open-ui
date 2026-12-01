import { lazy } from 'react';
import { registerPanels } from '@/layout/panelRegistry';
import type { PanelDefinition } from '@/layout/types';

const InterfaceTabsPanel = lazy(() =>
 import('./panels/InterfaceTabsPanel').then((m) => ({ default: m.InterfaceTabsPanel })),
);
const RuleTablePanel = lazy(() =>
 import('./panels/RuleTablePanel').then((m) => ({ default: m.RuleTablePanel })),
);
const RuleActionsPanel = lazy(() =>
 import('./panels/RuleActionsPanel').then((m) => ({ default: m.RuleActionsPanel })),
);

const FULL_WIDTH = '100%';
const ROW_HEIGHT = 480;
const GAP = 16;

export const FIREWALL_PANELS: PanelDefinition[] = [
 {
 id: 'interface-tabs',
 title: 'Interface Tabs',
 description: 'Select interface to view rules',
 component: InterfaceTabsPanel,
 defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: 64 },
 category: 'navigation',
 minWidth: 200,
 minHeight: 48,
 },
 {
 id: 'rule-actions',
 title: 'Rule Actions',
 description: 'Add, refresh, and filter rules',
 component: RuleActionsPanel,
 defaultLayout: { x: 0, y: 64 + GAP, width: FULL_WIDTH, height: 64 },
 category: 'actions',
 minWidth: 200,
 minHeight: 48,
 },
 {
 id: 'rule-table',
 title: 'Firewall Rules',
 description: 'Rule table with drag-to-reorder',
 component: RuleTablePanel,
 defaultLayout: { x: 0, y: 64 + GAP + 64 + GAP, width: FULL_WIDTH, height: ROW_HEIGHT },
 category: 'primary',
 minWidth: 300,
 minHeight: 200,
 },
];

// Auto-register on module load
registerPanels('firewall', FIREWALL_PANELS);