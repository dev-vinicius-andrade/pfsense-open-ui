import { PACK_FORMAT_VERSION } from '@/layout/contracts';
import { pageLayout, tabContainerPage } from './build';
import type { StarterDefinition } from './types';

/** Roomy home dashboard: services as big tiles, interfaces as cards, stats as gauges. */
const home = () =>
  pageLayout('dashboard', [
    [{ panelId: 'health', widthPct: 100, height: 80, componentConfig: { showIssues: true, showCounts: true } }],
    [
      {
        panelId: 'services',
        widthPct: 100,
        height: 320,
        componentConfig: { layout: 'grid', showDescription: true, showStatusIcon: true, compactMode: false },
      },
    ],
    [
      { panelId: 'interfaces', widthPct: 50, height: 320, componentConfig: { layout: 'cards' } },
      { panelId: 'gateways', widthPct: 50, height: 320, componentConfig: { showAddress: false, compactMode: true } },
    ],
    [
      { panelId: 'system-stats', widthPct: 50, height: 280, componentConfig: { chartType: 'gauge' } },
      { panelId: 'version-states', widthPct: 50, height: 280, componentConfig: { stateTableStyle: 'bar' } },
    ],
  ], { hidden: [[{ panelId: 'hero-stats', widthPct: 100, height: 168 }]] });

const lab = tabContainerPage({
  id: 'lab',
  title: 'My lab',
  icon: 'Hub',
  slug: 'lab',
  containerTitle: 'Lab',
  orientation: 'top',
  height: 560,
  tabs: [
    { id: 'wireguard', label: 'WireGuard', panelRef: 'vpn-wireguard:wireguard' },
    { id: 'services', label: 'Services', panelRef: 'dashboard:services' },
    { id: 'gateways', label: 'Gateways', panelRef: 'dashboard:gateways' },
  ],
});

export const HOMELAB_STARTER: StarterDefinition = {
  id: 'homelab',
  name: 'Home lab hobbyist',
  tagline: 'A roomy, friendly dashboard for the box that runs your home network.',
  audience:
    'For people running pfSense at home or in a lab, next to DNS, VPN and a few self-hosted services. ' +
    'Services and VPN come first, panels are large and easy to read, and the theme follows your system.',
  highlights: [
    'Default Teal theme following your system light or dark setting, relaxed layout, comfortable density',
    'Dashboard: health banner, services as large tiles, interfaces as cards beside a compact gateways list, system stats as gauges',
    'Menu starts with Dashboard, Services, VPN; VPN is a favorite and Services is renamed Services & DNS',
    'Adds a My lab page with WireGuard, services and gateways as tabs',
    'Saves the dashboard as a Home view to come back to after experimenting',
  ],
  pack: {
    pack: {
      formatVersion: PACK_FORMAT_VERSION,
      name: 'Home lab hobbyist',
      author: 'pfsense-open-ui',
      description:
        'Roomy, friendly setup: large service tiles, interface cards, gauges, VPN up front and a My lab page ' +
        'with WireGuard, services and gateways.',
    },
    theme: { scheme: 'default-teal', mode: 'auto' },
    preferences: {
      layout: { preset: 'relaxed', density: 'comfortable', fontScale: 1.0 },
      menu: {
        order: ['dashboard', 'services', 'vpn', 'firewall', 'monitoring', 'interfaces', 'nat', 'settings', 'ui-preferences'],
        favorites: ['vpn'],
        customLabels: { services: 'Services & DNS' },
      },
    },
    customPages: [lab.page],
    layouts: {
      dashboard: home(),
      [lab.pageId]: lab.layout,
    },
    views: {
      dashboard: [{ name: 'Home', layout: home() }],
    },
  },
};
