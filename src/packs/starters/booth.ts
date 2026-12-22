import { PACK_FORMAT_VERSION } from '@/layout/contracts';
import { columnsLayout, tabContainerPage } from './build';
import { EXPERIENCE_WIDGETS as E, widgetInstance } from './widgets';
import type { StarterDefinition } from './types';

const CROWD = 'inst-booth-crowd';

/** The bar: a chalkboard of counters down the left, the crowd and the taps in the middle, the door and the kitchen on the right. */
const boothDashboard = () =>
  columnsLayout(
    'dashboard',
    [
      {
        widthPct: 22,
        cells: [
          { panelId: 'inst-booth-tab', height: 160 },
          { panelId: 'inst-booth-regulars', height: 160 },
          { panelId: 'inst-booth-house-rules', height: 160 },
          { panelId: 'inst-booth-staff', height: 340 },
        ],
      },
      {
        widthPct: 46,
        cells: [
          { panelId: CROWD, height: 520 },
          { panelId: 'interfaces', height: 332, componentConfig: { layout: 'table', showInOut: true, showIp: true, showStatus: true } },
        ],
      },
      {
        widthPct: 32,
        cells: [
          { panelId: 'health', height: 160, componentConfig: { showIssues: true, showCounts: true } },
          { panelId: 'gateways', height: 280, componentConfig: { compactMode: true, showAddress: false, showLatency: true, showLoss: true } },
          { panelId: 'services', height: 396, componentConfig: { layout: 'list', compactMode: true, showDescription: false } },
        ],
      },
    ],
    {
      instances: [
        widgetInstance(E.boothTab, 'inst-booth-tab'),
        widgetInstance(E.boothRegulars, 'inst-booth-regulars'),
        widgetInstance(E.boothHouseRules, 'inst-booth-house-rules'),
        widgetInstance(E.boothStaff, 'inst-booth-staff'),
        { id: CROWD, ref: 'monitoring:traffic-graphs', title: 'The crowd tonight' },
      ],
      hidden: [
        [{ panelId: 'hero-stats', widthPct: 100, height: 168 }],
        [{ panelId: 'system-stats', widthPct: 100, height: 168 }],
        [{ panelId: 'version-states', widthPct: 100, height: 168 }],
      ],
    },
  );

const backRoom = tabContainerPage({
  id: 'back-room',
  title: 'The back room',
  icon: 'VpnLock',
  slug: 'back-room',
  parent: 'vpn',
  containerTitle: 'The back room',
  orientation: 'left',
  height: 620,
  tabs: [
    { id: 'keys', label: "Regulars' keys", panelRef: 'vpn:openvpn' },
    { id: 'side', label: 'Side entrance', panelRef: 'vpn:wireguard' },
    { id: 'delivery', label: 'Delivery door', panelRef: 'vpn:ipsec' },
    { id: 'guests', label: 'Guest list', panelRef: 'monitoring:state-table' },
  ],
});

export const BOOTH_STARTER: StarterDefinition = {
  id: 'booth',
  name: 'Corner booth',
  tagline: 'A cosy corner bar: dark wood, brass and a blue neon glow, the counters chalked up like a menu board.',
  audience:
    'For people who like their firewall to feel like the bar where the regulars swap long stories. Warm wood, serif type, ' +
    'ticket-cut panels and bar words in the menu, with the navigation as a dock along the bottom.',
  highlights: [
    'Pub scene behind the app and on the sign-in screen, with an Open the door button and the name The Corner Booth',
    'Booth colour scheme: brass and amber on dark wood with an electric blue neon accent (dark only)',
    "Menu renamed to bar words: Dashboard is The bar, Firewall is Bouncer, VPN is Back door, Monitoring is The tab, NAT is Coat check",
    "Dashboard: a chalkboard of counters (tonight's tab, regulars in, house rules, behind the bar) beside the crowd graph, interfaces, links and services",
    'Ticket-cut panels, serif font, navigation as a dock at the bottom; adds a Back room page under Back door',
  ],
  note: 'Menu names are only labels. Every page keeps its address.',
  pack: {
    pack: {
      formatVersion: PACK_FORMAT_VERSION,
      name: 'Corner booth',
      author: 'pfsense-open-ui',
      description: 'Cosy corner bar look: wood, brass and neon, bar words in the menu, a chalkboard of counters and a Back room page.',
    },
    theme: { scheme: 'booth', mode: 'dark' },
    preferences: {
      layout: {
        preset: 'relaxed',
        density: 'comfortable',
        fontScale: 1,
        navPosition: 'bottom',
        fontFamily: 'serif',
        panelShape: 'ticket',
        backdrop: 'pub',
        panelDefaults: { borderRadius: 10, shadowDepth: 2, opacity: 0.92 },
      },
      login: {
        scene: 'pub',
        title: 'Pull up a stool',
        subtitle: 'The Corner Booth. Your usual table is waiting.',
        buttonLabel: 'Open the door',
      },
      brand: { name: 'The Corner Booth' },
      menu: {
        order: ['dashboard', 'monitoring', 'firewall', 'vpn', 'interfaces', 'nat', 'services', 'settings'],
        customLabels: {
          dashboard: 'The bar',
          monitoring: 'The tab',
          firewall: 'Bouncer',
          vpn: 'Back door',
          interfaces: 'Taps',
          nat: 'Coat check',
          services: 'Kitchen',
          settings: 'Back office',
        },
      },
    },
    widgets: [E.boothTab, E.boothRegulars, E.boothHouseRules, E.boothStaff],
    customPages: [backRoom.page],
    layouts: { dashboard: boothDashboard(), [backRoom.pageId]: backRoom.layout },
  },
};
