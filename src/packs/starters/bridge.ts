import { PACK_FORMAT_VERSION, customPageId } from '@/layout/contracts';
import type { CustomPage } from '@/config/schema';
import { pageLayout } from './build';
import type { StarterDefinition } from './types';

const TRAFFIC = 'inst-bridge-traffic';

/** Command bridge: the verdict and the key numbers across the top, the traffic graph as the main viewscreen, systems below. */
const bridgeDashboard = () =>
  pageLayout(
    'dashboard',
    [
      [
        { panelId: 'health', widthPct: 28, height: 168, componentConfig: { showIssues: true, showCounts: true } },
        { panelId: 'hero-stats', widthPct: 72, height: 168, componentConfig: { tileSize: 'compact', showSparklines: true } },
      ],
      [
        { panelId: TRAFFIC, widthPct: 62, height: 400 },
        { panelId: 'gateways', widthPct: 38, height: 400, componentConfig: { compactMode: true, showAddress: false, showLatency: true, showLoss: true } },
      ],
      [
        { panelId: 'interfaces', widthPct: 40, height: 320, componentConfig: { layout: 'table', showInOut: false, showIp: true, showStatus: true } },
        { panelId: 'services', widthPct: 26, height: 320, componentConfig: { layout: 'list', compactMode: true, showDescription: false } },
        { panelId: 'system-stats', widthPct: 34, height: 320, componentConfig: { chartType: 'linear' } },
      ],
    ],
    {
      instances: [{ id: TRAFFIC, ref: 'monitoring:traffic-graphs', title: 'Subspace traffic' }],
      hidden: [[{ panelId: 'version-states', widthPct: 100, height: 168 }]],
    },
  );

const TACTICAL_ID = 'tactical';
const TACTICAL_PAGE_ID = customPageId(TACTICAL_ID);
const tacticalPage: CustomPage = { id: TACTICAL_ID, title: 'Tactical', icon: 'Shield', slug: 'tactical', parent: 'firewall' };
/** The live log across the top, the rule table and the open connections underneath. */
const tacticalLayout = pageLayout(
  TACTICAL_PAGE_ID,
  [
    [{ panelId: 'inst-tactical-logs', widthPct: 100, height: 360 }],
    [
      { panelId: 'inst-tactical-rules', widthPct: 60, height: 460 },
      { panelId: 'inst-tactical-states', widthPct: 40, height: 460 },
    ],
  ],
  {
    instances: [
      { id: 'inst-tactical-logs', ref: 'monitoring:live-logs', title: 'Sensor log' },
      { id: 'inst-tactical-rules', ref: 'firewall:rule-table', title: 'Shield rules' },
      { id: 'inst-tactical-states', ref: 'monitoring:state-table', title: 'Contacts' },
    ],
  },
);

export const BRIDGE_STARTER: StarterDefinition = {
  id: 'bridge',
  name: 'Bridge',
  tagline: 'A starship command console: capsule panels, peach and lavender on black, and the menu renamed to ship systems.',
  audience:
    'For people who want the firewall to feel like the bridge of a ship. Round corners, bars of colour and a viewscreen for traffic. ' +
    'The menu speaks in ship terms (Shields, Comms, Warp tunnels) while the pages underneath are the usual ones.',
  highlights: [
    'Capsule panels with large round corners, no shadows, rounded font, comfortable density',
    'Bridge colour scheme: peach, lavender and periwinkle on black',
    'Menu renamed: Dashboard is Bridge, Firewall is Shields, Interfaces is Comms, VPN is Warp tunnels, Services is Ship systems, Monitoring is Sensors, NAT is Navigation, System is Engineering',
    'Dashboard: verdict and key numbers on top, the traffic graph as a viewscreen next to the links, interfaces, services and system graph below',
    'Adds a Tactical page under Shields: live log over the rule table and open connections',
  ],
  note: 'Menu names are only labels. Every page keeps its address.',
  pack: {
    pack: {
      formatVersion: PACK_FORMAT_VERSION,
      name: 'Bridge',
      author: 'pfsense-open-ui',
      description: 'Starship command console look with ship names in the menu and a tactical page.',
    },
    theme: { scheme: 'bridge', mode: 'dark' },
    preferences: {
      layout: {
        preset: 'relaxed',
        density: 'comfortable',
        fontScale: 1,
        navPosition: 'left',
        fontFamily: 'rounded',
        panelShape: 'elbow',
        panelDefaults: { borderRadius: 20, shadowDepth: 0 },
      },
      menu: {
        order: ['dashboard', 'monitoring', 'firewall', 'interfaces', 'vpn', 'services', 'nat', 'settings'],
        customLabels: {
          dashboard: 'Bridge',
          monitoring: 'Sensors',
          firewall: 'Shields',
          interfaces: 'Comms',
          vpn: 'Warp tunnels',
          services: 'Ship systems',
          nat: 'Navigation',
          settings: 'Engineering',
        },
      },
    },
    customPages: [tacticalPage],
    layouts: { dashboard: bridgeDashboard(), [TACTICAL_PAGE_ID]: tacticalLayout },
  },
};
