import { PACK_FORMAT_VERSION } from '@/layout/contracts';
import { pageLayout, tabContainerPage } from './build';
import { SHIP_WIDGETS as S, widgetInstance } from './widgets';
import type { StarterDefinition } from './types';

/** Engine room: three gauges and a counter first, then the graphs and the links. */
const reactorDashboard = () =>
  pageLayout(
    'dashboard',
    [
      [
        { panelId: 'inst-reactor-cpu', widthPct: 22, height: 268 },
        { panelId: 'inst-reactor-mem', widthPct: 22, height: 268 },
        { panelId: 'inst-reactor-disk', widthPct: 22, height: 268 },
        { panelId: 'inst-reactor-contacts', widthPct: 34, height: 268 },
      ],
      [
        { panelId: 'system-stats', widthPct: 40, height: 280, componentConfig: { chartType: 'linear' } },
        { panelId: 'gateways', widthPct: 30, height: 280, componentConfig: { compactMode: true, showAddress: false, showLatency: true, showLoss: true } },
        { panelId: 'health', widthPct: 30, height: 280, componentConfig: { showIssues: true, showCounts: true } },
      ],
      [
        { panelId: 'interfaces', widthPct: 60, height: 280, componentConfig: { layout: 'table', showInOut: true, showIp: true, showStatus: true } },
        { panelId: 'services', widthPct: 40, height: 280, componentConfig: { layout: 'grid', compactMode: true, showDescription: false } },
      ],
    ],
    {
      instances: [
        widgetInstance(S.reactorOutput, 'inst-reactor-cpu'),
        widgetInstance(S.plasmaReserve, 'inst-reactor-mem'),
        widgetInstance(S.hullStorage, 'inst-reactor-disk'),
        widgetInstance(S.contacts, 'inst-reactor-contacts'),
      ],
      hidden: [
        [{ panelId: 'hero-stats', widthPct: 100, height: 168 }],
        [{ panelId: 'version-states', widthPct: 100, height: 168 }],
      ],
    },
  );

const deck = tabContainerPage({
  id: 'engineering-deck',
  title: 'Engineering deck',
  icon: 'Build',
  slug: 'engineering-deck',
  containerTitle: 'Engineering deck',
  orientation: 'left',
  height: 620,
  tabs: [
    { id: 'core', label: 'Reactor core', panelRef: 'dashboard:system-stats' },
    { id: 'links', label: 'Comms links', panelRef: 'dashboard:gateways' },
    { id: 'ports', label: 'Docking ports', panelRef: 'dashboard:interfaces' },
    { id: 'systems', label: 'Ship systems', panelRef: 'dashboard:services' },
  ],
});

export const REACTOR_STARTER: StarterDefinition = {
  id: 'reactor',
  name: 'Reactor',
  tagline: 'The engine room: three big gauges, a contact counter, cold cyan on deep navy.',
  audience:
    'For people who read a firewall like a power plant. CPU, memory and disk are gauges that go amber and red; ' +
    'the graphs and links sit under them. An Engineering deck page puts the same panels in tabs down the left.',
  highlights: [
    'Three live gauges (reactor output, plasma reserve, hull storage) and a count of open connections as custom widgets',
    'Reactor colour scheme: cyan and electric blue on navy, orange and red for warnings',
    'Navigation as a rail on the right, compact density, small corner radius',
    'Adds an Engineering deck page with the core, links, ports and systems as tabs',
  ],
  pack: {
    pack: {
      formatVersion: PACK_FORMAT_VERSION,
      name: 'Reactor',
      author: 'pfsense-open-ui',
      description: 'Engine-room gauges, cold cyan on navy, and an Engineering deck page.',
    },
    theme: { scheme: 'reactor', mode: 'dark' },
    preferences: {
      layout: {
        preset: 'enterprise',
        density: 'compact',
        fontScale: 1,
        navPosition: 'right',
        fontFamily: 'sans',
        panelShape: 'hex',
        panelDefaults: { borderRadius: 6, shadowDepth: 2 },
      },
    },
    widgets: [S.reactorOutput, S.plasmaReserve, S.hullStorage, S.contacts],
    customPages: [deck.page],
    layouts: { dashboard: reactorDashboard(), [deck.pageId]: deck.layout },
  },
};
