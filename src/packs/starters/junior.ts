import { PACK_FORMAT_VERSION } from '@/layout/contracts';
import { pageLayout, tabContainerPage } from './build';
import type { StarterDefinition } from './types';

/** Calm dashboard: the four things to check, large, plus a simple resource panel. */
const dashboard = pageLayout(
  'dashboard',
  [
    [{ panelId: 'health', widthPct: 100, height: 96, componentConfig: { showIssues: true, showCounts: true } }],
    [
      { panelId: 'gateways', widthPct: 50, height: 320, componentConfig: { compactMode: false } },
      { panelId: 'interfaces', widthPct: 50, height: 320, componentConfig: { layout: 'table' } },
    ],
    [
      { panelId: 'services', widthPct: 50, height: 320, componentConfig: { layout: 'list', showDescription: true } },
      { panelId: 'system-stats', widthPct: 50, height: 320, componentConfig: { chartType: 'linear', showLoadAverage: false } },
    ],
  ],
  {
    hidden: [
      [{ panelId: 'version-states', widthPct: 100, height: 200 }],
      [{ panelId: 'hero-stats', widthPct: 100, height: 168 }],
    ],
  },
);

const checks = tabContainerPage({
  id: 'checks',
  title: 'Daily checks',
  icon: 'VerifiedUser',
  slug: 'checks',
  containerTitle: 'Check in this order',
  orientation: 'top',
  height: 560,
  tabs: [
    { id: 'gateways', label: '1. Gateways', panelRef: 'dashboard:gateways' },
    { id: 'interfaces', label: '2. Interfaces', panelRef: 'dashboard:interfaces' },
    { id: 'services', label: '3. Services', panelRef: 'dashboard:services' },
  ],
});

export const JUNIOR_STARTER: StarterDefinition = {
  id: 'junior',
  name: 'Junior firewall manager',
  tagline: 'A calm, guided setup with fewer choices and plain names.',
  audience:
    'For people who are new to looking after a firewall. ' +
    'It shows what to check each day in a fixed order, uses larger text and hides sections that are easy to get wrong.',
  highlights: [
    'Catppuccin Latte light theme, relaxed layout, comfortable density and 110% text size',
    'Dashboard: health banner, gateways, interfaces, services and a simple system stats panel, all large; version details hidden',
    'Hides NAT and System (pfSense administration) from the menu; Dashboard, Firewall rules, Live status and Remote access (VPN) come first',
    'Plainer menu names: Firewall rules, Live status, Remote access (VPN)',
    'Adds a Daily checks page: gateways, interfaces and services as tabs, in the order to check them',
  ],
  note: 'Hidden pages are for focus, not security. What a user may actually change is decided by their pfSense privileges and the REST API.',
  pack: {
    pack: {
      formatVersion: PACK_FORMAT_VERSION,
      name: 'Junior firewall manager',
      author: 'pfsense-open-ui',
      description:
        'Calm, guided setup: light theme, larger text, a simple dashboard, NAT and System hidden from the menu,' +
        'friendlier menu names and a Daily checks page.',
    },
    theme: { scheme: 'catppuccin-latte', mode: 'light' },
    preferences: {
      layout: { preset: 'relaxed', density: 'comfortable', fontScale: 1.1 },
      menu: {
        order: ['dashboard', 'firewall', 'monitoring', 'vpn'],
        hidden: ['nat', 'settings'],
        customLabels: { firewall: 'Firewall rules', monitoring: 'Live status', vpn: 'Remote access (VPN)' },
      },
    },
    customPages: [checks.page],
    layouts: {
      dashboard,
      [checks.pageId]: checks.layout,
    },
  },
};
