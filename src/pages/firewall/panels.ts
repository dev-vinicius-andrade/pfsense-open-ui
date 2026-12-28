import { lazy } from 'react';
import { registerPanelContext, registerPanels } from '@/layout/panelRegistry';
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
// One slim toolbar row: interface tabs on the left, rule actions on the right.
const TABS_WIDTH = '70%';
const ACTIONS_WIDTH = '30%';
// Panel header (~38px) + one row of tabs / small buttons. Content-fit grows panels that need more.
const TOOLBAR_HEIGHT = 88;
// Starting height of the rule table; content-fit grows it to the rules it shows.
const TABLE_HEIGHT = 160;
// Flat, tight frames: these panels hold a toolbar and a table, not cards.
const FLAT = { shadowDepth: 0 } as const;

export const FIREWALL_PANELS: PanelDefinition[] = [
 {
 id: 'interface-tabs',
 title: 'Interface Tabs',
 description: 'Select interface to view rules',
 component: InterfaceTabsPanel,
 defaultLayout: { x: 0, y: 0, width: TABS_WIDTH, height: TOOLBAR_HEIGHT },
 defaultStyle: { ...FLAT, padding: 0 },
 category: 'navigation',
 minWidth: 200,
 minHeight: 48,
 componentConfigSchema: [
 { key: 'showAllTab', label: 'Show "All" Tab', type: 'boolean', defaultValue: true, section: 'Tabs' },
 { key: 'showFloatingTab', label: 'Show Floating Tab', type: 'boolean', defaultValue: true, section: 'Tabs' },
 { key: 'tabStyle', label: 'Tab Style', type: 'select', defaultValue: 'standard', options: [{ label: 'Standard', value: 'standard' }, { label: 'Full Width', value: 'fullWidth' }], section: 'Display' },
 ],
 },
 {
 id: 'rule-actions',
 title: 'Rule Actions',
 description: 'Add, refresh, and filter rules',
 component: RuleActionsPanel,
 defaultLayout: { x: 0, y: 0, width: ACTIONS_WIDTH, height: TOOLBAR_HEIGHT },
 defaultStyle: { ...FLAT, padding: 8 },
 category: 'actions',
 minWidth: 200,
 minHeight: 48,
 componentConfigSchema: [
 { key: 'showSearch', label: 'Show Search Filter', type: 'boolean', defaultValue: true, section: 'Toolbar' },
 { key: 'showRefresh', label: 'Show Refresh Button', type: 'boolean', defaultValue: true, section: 'Toolbar' },
 { key: 'showApplyButton', label: 'Show Apply Changes', type: 'boolean', defaultValue: true, section: 'Toolbar' },
 { key: 'showAddTop', label: 'Show Add to Top', type: 'boolean', defaultValue: true, section: 'Toolbar' },
 ],
 },
 {
 id: 'rule-table',
 title: 'Firewall Rules',
 description: 'Rule table with drag-to-reorder',
 component: RuleTablePanel,
 defaultLayout: { x: 0, y: 0, width: FULL_WIDTH, height: TABLE_HEIGHT },
 defaultStyle: { ...FLAT, padding: 0 },
 category: 'primary',
 minWidth: 300,
 minHeight: 200,
 componentConfigSchema: [
 { key: 'showProtocol', label: 'Show Protocol Column', type: 'boolean', defaultValue: true, section: 'Columns' },
 { key: 'showSource', label: 'Show Source Column', type: 'boolean', defaultValue: true, section: 'Columns' },
 { key: 'showDestination', label: 'Show Destination Column', type: 'boolean', defaultValue: true, section: 'Columns' },
 { key: 'showPort', label: 'Show Port Column', type: 'boolean', defaultValue: true, section: 'Columns' },
 { key: 'showGateway', label: 'Show Gateway Column', type: 'boolean', defaultValue: false, section: 'Columns' },
 { key: 'showSchedule', label: 'Show Schedule Column', type: 'boolean', defaultValue: false, section: 'Columns' },
 { key: 'compactMode', label: 'Compact Mode', type: 'boolean', defaultValue: true, section: 'Display' },
 { key: 'showDescription', label: 'Show Description', type: 'boolean', defaultValue: true, section: 'Display' },
 ],
 },
];

// Auto-register on module load
registerPanels('firewall', FIREWALL_PANELS);

// Rule panels read FirewallRuleContext; outside this page they get their own (with its dialogs).
registerPanelContext(
 'firewall',
 lazy(() => import('./FirewallRuleScope').then((m) => ({ default: m.FirewallRuleScope }))),
);