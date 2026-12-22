import { PACK_FORMAT_VERSION, customPageId } from '@/layout/contracts';
import type { CustomPage } from '@/config/schema';
import { columnsLayout, pageLayout } from './build';
import { stackedLayout } from './saga';
import { EXPERIENCE_WIDGETS as E, widgetInstance } from './widgets';
import type { StarterDefinition } from './types';

const CALLS = 'inst-door-calls';

/** The living room: big household counters first, then who is calling, the links, the rooms and the kitchen. */
const doorDashboard = () =>
  stackedLayout(
    'dashboard',
    [
      pageLayout('dashboard', [
        [
          { panelId: 'inst-door-roommates', widthPct: 25, height: 240 },
          { panelId: 'inst-door-locks', widthPct: 25, height: 240 },
          { panelId: 'inst-door-visitors', widthPct: 25, height: 240 },
          { panelId: 'inst-door-kettle', widthPct: 25, height: 240 },
        ],
      ]),
      columnsLayout('dashboard', [
        {
          widthPct: 58,
          cells: [
            { panelId: CALLS, height: 520 },
            { panelId: 'interfaces', height: 356, componentConfig: { layout: 'cards', showInOut: true, showIp: true, showStatus: true } },
          ],
        },
        {
          widthPct: 42,
          cells: [
            { panelId: 'gateways', height: 200, componentConfig: { compactMode: false, showAddress: false, showLatency: true, showLoss: true } },
            { panelId: 'services', height: 364, componentConfig: { layout: 'grid', compactMode: false, showDescription: false } },
            { panelId: 'system-stats', height: 296, componentConfig: { chartType: 'linear', showLoadAverage: false } },
          ],
        },
      ]),
      pageLayout('dashboard', [
        [
          { panelId: 'health', widthPct: 60, height: 240, componentConfig: { showIssues: true, showCounts: true } },
          { panelId: 'inst-door-fridge', widthPct: 40, height: 240 },
        ],
      ]),
    ],
    {
      instances: [
        widgetInstance(E.doorRoommates, 'inst-door-roommates'),
        widgetInstance(E.doorLocks, 'inst-door-locks'),
        widgetInstance(E.doorVisitors, 'inst-door-visitors'),
        widgetInstance(E.doorKettle, 'inst-door-kettle'),
        { id: CALLS, ref: 'monitoring:traffic-graphs', title: "Who's calling" },
        widgetInstance(E.doorFridge, 'inst-door-fridge'),
      ],
      hidden: [
        [{ panelId: 'hero-stats', widthPct: 100, height: 168 }],
        [{ panelId: 'version-states', widthPct: 100, height: 168 }],
      ],
    },
  );

const PEEPHOLE_ID = 'peephole';
const PEEPHOLE_PAGE_ID = customPageId(PEEPHOLE_ID);
const peepholePage: CustomPage = { id: PEEPHOLE_ID, title: 'Peephole', icon: 'People', slug: 'peephole', parent: 'firewall' };
/** Who knocked, who has a key and who is over right now. */
const peepholeLayout = pageLayout(
  PEEPHOLE_PAGE_ID,
  [
    [{ panelId: 'inst-peephole-knocks', widthPct: 100, height: 320 }],
    [
      { panelId: 'inst-peephole-keys', widthPct: 60, height: 440 },
      { panelId: 'inst-peephole-guests', widthPct: 40, height: 440 },
    ],
  ],
  {
    instances: [
      { id: 'inst-peephole-knocks', ref: 'monitoring:live-logs', title: 'Knocks at the door' },
      { id: 'inst-peephole-keys', ref: 'firewall:rule-table', title: 'Who has a key' },
      { id: 'inst-peephole-guests', ref: 'monitoring:state-table', title: "Who's over" },
    ],
  },
);

export const DOOR_STARTER: StarterDefinition = {
  id: 'door',
  name: 'Purple door',
  tagline: 'A cosy big-city apartment: purple walls, a golden frame on every panel and the menu named after the rooms.',
  audience:
    'For people who would rather walk into a living room than a control room. Soft round frames, big friendly counters ' +
    'and household names for everything, from the roommates at home to the locks on the door.',
  highlights: [
    'Purple door scene behind the app and on the sign-in screen, with a Ring the bell button and the name The Apartment',
    'Door colour scheme: warm purples with a golden yellow accent, light and dark (follows your system)',
    "Menu renamed to rooms: Dashboard is Living room, Firewall is The door, Interfaces is Rooms, Services is Kitchen, VPN is Fire escape",
    'Dashboard: big counters (roommates home, locks on the door, visitors, the kettle) over who is calling, the links, the rooms and the kitchen',
    'Leaf-shaped frames with large round corners, rounded font, comfortable density; adds a Peephole page under The door',
  ],
  note: 'Menu names are only labels. Every page keeps its address.',
  pack: {
    pack: {
      formatVersion: PACK_FORMAT_VERSION,
      name: 'Purple door',
      author: 'pfsense-open-ui',
      description: 'Cosy apartment look: purple and gold, rooms in the menu, household counters and a Peephole page.',
    },
    theme: { scheme: 'door', mode: 'auto' },
    preferences: {
      layout: {
        preset: 'relaxed',
        density: 'comfortable',
        fontScale: 1.05,
        navPosition: 'left',
        fontFamily: 'rounded',
        panelShape: 'leaf',
        backdrop: 'purple-door',
        panelDefaults: { borderRadius: 22, shadowDepth: 3, opacity: 0.92 },
      },
      login: {
        scene: 'purple-door',
        title: 'Come on in',
        subtitle: 'The apartment. Somebody is always home; sign in to join them.',
        buttonLabel: 'Ring the bell',
      },
      brand: { name: 'The Apartment' },
      menu: {
        order: ['dashboard', 'firewall', 'interfaces', 'services', 'vpn', 'nat', 'monitoring', 'settings'],
        customLabels: {
          dashboard: 'Living room',
          firewall: 'The door',
          interfaces: 'Rooms',
          services: 'Kitchen',
          vpn: 'Fire escape',
          nat: 'Mail slot',
          monitoring: 'Window seat',
          settings: 'Fuse box',
        },
      },
    },
    widgets: [E.doorRoommates, E.doorLocks, E.doorVisitors, E.doorKettle, E.doorFridge],
    customPages: [peepholePage],
    layouts: { dashboard: doorDashboard(), [PEEPHOLE_PAGE_ID]: peepholeLayout },
  },
};
