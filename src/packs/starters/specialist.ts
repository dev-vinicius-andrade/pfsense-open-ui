import { PACK_FORMAT_VERSION } from '@/layout/contracts';
import { pageLayout, tabContainerPage } from './build';
import type { StarterDefinition } from './types';

const ALL_GATEWAY_COLUMNS = { showAddress: true, showLatency: true, showLoss: true };
const INTERFACES_TABLE = { layout: 'table', showInOut: true, showIp: true, showStatus: true };
const SERVICES_STRIP = { layout: 'grid', compactMode: true, showDescription: false };

/** Everyday console: health, both network tables side by side, a compact stats row, services as a strip. */
const daily = () =>
  pageLayout('dashboard', [
    [{ panelId: 'health', widthPct: 100, height: 80, componentConfig: { showIssues: true, showCounts: true } }],
    [
      { panelId: 'gateways', widthPct: 50, height: 288, componentConfig: { ...ALL_GATEWAY_COLUMNS, compactMode: true } },
      { panelId: 'interfaces', widthPct: 50, height: 288, componentConfig: { ...INTERFACES_TABLE } },
    ],
    [
      { panelId: 'version-states', widthPct: 50, height: 200, componentConfig: { stateTableStyle: 'bar', showBuildDate: false } },
      { panelId: 'system-stats', widthPct: 50, height: 200, componentConfig: { chartType: 'linear' } },
    ],
    [{ panelId: 'services', widthPct: 100, height: 200, componentConfig: { ...SERVICES_STRIP } }],
  ], { hidden: [[{ panelId: 'hero-stats', widthPct: 100, height: 168 }]] });

/** During an outage: links and interfaces large, system details out of the way. */
const incident = pageLayout(
  'dashboard',
  [
    [{ panelId: 'health', widthPct: 100, height: 80, componentConfig: { showIssues: true, showCounts: true } }],
    [{ panelId: 'gateways', widthPct: 100, height: 320, componentConfig: { ...ALL_GATEWAY_COLUMNS, compactMode: false } }],
    [{ panelId: 'interfaces', widthPct: 100, height: 400, componentConfig: { ...INTERFACES_TABLE } }],
    [{ panelId: 'services', widthPct: 100, height: 200, componentConfig: { ...SERVICES_STRIP } }],
  ],
  {
    hidden: [
      [
        { panelId: 'system-stats', widthPct: 50, height: 200 },
        { panelId: 'version-states', widthPct: 50, height: 200 },
      ],
      [{ panelId: 'hero-stats', widthPct: 100, height: 168 }],
    ],
  },
);

const rulesReview = tabContainerPage({
  id: 'rules-review',
  title: 'Rules review',
  icon: 'Shield',
  slug: 'rules-review',
  parent: 'firewall',
  containerTitle: 'Rules and NAT',
  orientation: 'top',
  height: 640,
  tabs: [
    { id: 'rules', label: 'Firewall rules', panelRef: 'firewall:rule-table' },
    { id: 'port-forwards', label: 'Port forwards', panelRef: 'nat:port-forwards' },
    { id: 'outbound', label: 'Outbound NAT', panelRef: 'nat:outbound-nat' },
    { id: 'one-to-one', label: '1:1 NAT', panelRef: 'nat:one-to-one-nat' },
  ],
});

const traffic = tabContainerPage({
  id: 'traffic',
  title: 'Traffic',
  icon: 'ShowChart',
  slug: 'traffic',
  containerTitle: 'Traffic and states',
  orientation: 'left',
  height: 640,
  tabs: [
    { id: 'graphs', label: 'Traffic graphs', panelRef: 'monitoring:traffic-graphs' },
    { id: 'states', label: 'State table', panelRef: 'monitoring:state-table' },
    { id: 'logs', label: 'Live logs', panelRef: 'monitoring:live-logs' },
    { id: 'gateways', label: 'Gateways', panelRef: 'monitoring:gateways' },
  ],
});

export const SPECIALIST_STARTER: StarterDefinition = {
  id: 'specialist',
  name: 'Firewall specialist',
  tagline: 'A dense, dark operations console with rules and traffic one click away.',
  audience:
    'For people who run firewalls for a living and want as much on screen as possible. ' +
    'Rules, NAT and monitoring come first, and an incident view puts links and interfaces front and centre.',
  highlights: [
    'GitHub Dark theme, enterprise layout, compact density and 95% text size',
    'Dashboard: health banner, gateways beside interfaces, state table and system stats in one compact row, services as a strip',
    'Two dashboard views: Daily (the default) and Incident (gateways, interfaces and services, large)',
    'Menu starts with Firewall, NAT, Interfaces, VPN and Monitoring; Firewall and Monitoring are favorites',
    'Adds a Rules review page under Firewall (rules and NAT tabs) and a Traffic page (graphs, states, logs, gateways)',
  ],
  pack: {
    pack: {
      formatVersion: PACK_FORMAT_VERSION,
      name: 'Firewall specialist',
      author: 'pfsense-open-ui',
      description:
        'Dense dark operations console: compact dashboard with Daily and Incident views, rules-first menu, ' +
        'Rules review and Traffic pages.',
    },
    theme: { scheme: 'github-dark', mode: 'dark' },
    preferences: {
      layout: { preset: 'enterprise', density: 'compact', fontScale: 0.95 },
      menu: {
        order: ['firewall', 'nat', 'interfaces', 'vpn', 'monitoring', 'dashboard', 'services', 'settings', 'ui-preferences'],
        favorites: ['firewall', 'monitoring'],
      },
    },
    customPages: [rulesReview.page, traffic.page],
    layouts: {
      dashboard: daily(),
      [rulesReview.pageId]: rulesReview.layout,
      [traffic.pageId]: traffic.layout,
    },
    views: {
      dashboard: [
        { name: 'Daily', layout: daily() },
        { name: 'Incident', layout: incident },
      ],
    },
  },
};
