import { PACK_FORMAT_VERSION } from '@/layout/contracts';
import { DEFAULT_PANEL_GAP, MIN_CANVAS_HEIGHT } from '@/layout/canvasConstants';
import type { PageLayout, PanelInstance, PanelLayout } from '@/layout/types';
import { columnsLayout, pageLayout, tabContainerPage, type Row } from './build';
import { EXPERIENCE_WIDGETS as E, widgetInstance } from './widgets';
import type { StarterDefinition } from './types';

/**
 * Stacks layout sections top to bottom (a row strip, then uneven columns, then another strip), so a
 * page can mix both builders. Hidden rows go below the last section, as in `pageLayout`.
 */
export function stackedLayout(pageId: string, sections: PageLayout[], options: { hidden: Row[]; instances: PanelInstance[] }): PageLayout {
  const panels: PanelLayout[] = [];
  let y = 0;
  for (const section of sections) {
    let bottom = 0;
    for (const panel of section.panels.filter((p) => p.visible)) {
      panels.push({ ...panel, y: panel.y + y });
      bottom = Math.max(bottom, panel.y + panel.height);
    }
    y += bottom + DEFAULT_PANEL_GAP;
  }
  const visibleBottom = y - DEFAULT_PANEL_GAP;
  // With no visible rows, pageLayout starts the hidden rows one gap below 0; shift them under the sections.
  const base = pageLayout(pageId, [], options);
  const hidden = base.panels.map((panel) => ({ ...panel, y: panel.y + visibleBottom }));
  return { ...base, canvasHeight: Math.max(visibleBottom + DEFAULT_PANEL_GAP, MIN_CANVAS_HEIGHT), panels: [...panels, ...hidden] };
}

const SCANNER = 'inst-saga-scanner';

/** Asymmetrical command deck: key numbers on top, a big scanner on the left with the links and services beside it, gauges and system load along the bottom. */
const sagaDashboard = () =>
  stackedLayout(
    'dashboard',
    [
      pageLayout('dashboard', [
        [
          {
            panelId: 'hero-stats',
            widthPct: 70,
            height: 176,
            componentConfig: { tileSize: 'compact', showSparklines: true, showCpu: false, showMemory: false, showDisk: false, showLoad: true },
          },
          { panelId: 'health', widthPct: 30, height: 176, componentConfig: { showIssues: true, showCounts: true } },
        ],
      ]),
      columnsLayout('dashboard', [
        {
          widthPct: 64,
          cells: [
            { panelId: SCANNER, height: 520 },
            { panelId: 'interfaces', height: 290, componentConfig: { layout: 'table', showInOut: true, showIp: true, showStatus: true } },
          ],
        },
        {
          widthPct: 36,
          cells: [
            { panelId: 'inst-saga-pilots', height: 160 },
            { panelId: 'gateways', height: 260, componentConfig: { compactMode: true, showAddress: false, showLatency: true, showLoss: true } },
            { panelId: 'services', height: 374, componentConfig: { layout: 'list', compactMode: true, showDescription: false } },
          ],
        },
      ]),
      pageLayout('dashboard', [
        [
          { panelId: 'inst-saga-drive', widthPct: 22, height: 290 },
          { panelId: 'inst-saga-shields', widthPct: 22, height: 290 },
          { panelId: 'inst-saga-cargo', widthPct: 22, height: 290 },
          { panelId: 'system-stats', widthPct: 34, height: 290, componentConfig: { chartType: 'linear' } },
        ],
      ]),
    ],
    {
      instances: [
        { id: SCANNER, ref: 'monitoring:traffic-graphs', title: 'Long-range scanner' },
        widgetInstance(E.sagaPilots, 'inst-saga-pilots'),
        widgetInstance(E.sagaDrive, 'inst-saga-drive'),
        widgetInstance(E.sagaShields, 'inst-saga-shields'),
        widgetInstance(E.sagaCargo, 'inst-saga-cargo'),
      ],
      hidden: [[{ panelId: 'version-states', widthPct: 100, height: 168 }]],
    },
  );

const starMap = tabContainerPage({
  id: 'star-map',
  title: 'Star map',
  icon: 'CellTower',
  slug: 'star-map',
  containerTitle: 'Star map',
  orientation: 'top',
  height: 620,
  tabs: [
    { id: 'routes', label: 'Jump routes', panelRef: 'monitoring:gateways' },
    { id: 'bays', label: 'Docking bays', panelRef: 'dashboard:interfaces' },
    { id: 'scanner', label: 'Long-range scanner', panelRef: 'monitoring:traffic-graphs' },
    { id: 'log', label: 'Sector log', panelRef: 'monitoring:live-logs' },
  ],
});

const CRAWL =
  'Many cycles ago, at the edge of the known network, a lone station kept watch over a small fleet of devices. ' +
  'Raiders probed its outer ports night after night, yet the shield array held. ' +
  'Now the keepers of the station return to the command deck, to read the long-range scanner, mend the shields ' +
  'and keep the jump lanes open for one more day...';

export const SAGA_STARTER: StarterDefinition = {
  id: 'saga',
  name: 'Space saga',
  tagline: 'An epic space opera: bold yellow on a starfield, a rolling intro on the sign-in screen and a command deck dashboard.',
  audience:
    'For people who want the firewall to open like an old space adventure. Stars behind every page, cut-corner panels ' +
    'and the menu renamed to ship terms, while every page underneath stays the usual one.',
  highlights: [
    'Starfield scene behind the app and on the sign-in screen, with a rolling intro text, an Engage button and the station name Far Reach Station',
    'Saga colour scheme: bold yellow and steel blue on near-black (dark only), panels slightly see-through',
    'Menu renamed: Dashboard is Command deck, Firewall is Shield array, VPN is Jump lanes, Interfaces is Docking bays, Monitoring is Scanners',
    'Dashboard: key numbers on top, a big long-range scanner beside the links, three gauges (jump drive, shields, cargo hold) along the bottom',
    'Chamfered panels, compact density, navigation as a bar across the top; adds a Star map page',
  ],
  note: 'Menu names are only labels. Every page keeps its address.',
  pack: {
    pack: {
      formatVersion: PACK_FORMAT_VERSION,
      name: 'Space saga',
      author: 'pfsense-open-ui',
      description: 'Epic space opera look: starfield, rolling intro on the sign-in screen, ship terms in the menu and a Star map page.',
    },
    theme: { scheme: 'saga', mode: 'dark' },
    preferences: {
      layout: {
        preset: 'enterprise',
        density: 'compact',
        fontScale: 1,
        navPosition: 'top',
        fontFamily: 'sans',
        panelShape: 'chamfer',
        backdrop: 'starfield',
        panelDefaults: { borderRadius: 2, shadowDepth: 0, opacity: 0.92 },
      },
      login: {
        scene: 'starfield',
        title: 'Command deck',
        subtitle: 'Far Reach Station, gateway to the outer sectors. Identify yourself, pilot.',
        buttonLabel: 'Engage',
        crawl: CRAWL,
      },
      brand: { name: 'Far Reach Station' },
      menu: {
        order: ['dashboard', 'monitoring', 'firewall', 'interfaces', 'vpn', 'nat', 'services', 'settings'],
        customLabels: {
          dashboard: 'Command deck',
          monitoring: 'Scanners',
          firewall: 'Shield array',
          interfaces: 'Docking bays',
          vpn: 'Jump lanes',
          nat: 'Navigation',
          services: 'Life support',
          settings: 'Engine room',
        },
      },
    },
    widgets: [E.sagaPilots, E.sagaDrive, E.sagaShields, E.sagaCargo],
    customPages: [starMap.page],
    layouts: { dashboard: sagaDashboard(), [starMap.pageId]: starMap.layout },
  },
};
