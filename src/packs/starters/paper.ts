import { PACK_FORMAT_VERSION } from '@/layout/contracts';
import { columnsLayout } from './build';
import { STARTER_WIDGETS as W, widgetInstance } from './widgets';
import type { StarterDefinition } from './types';

/** An editorial page: a wide column of tables, a narrow column of notes. Navigation on the right, like a margin. */
const paperDashboard = () =>
  columnsLayout(
    'dashboard',
    [
      {
        widthPct: 64,
        cells: [
          { panelId: 'health', height: 104, componentConfig: { showIssues: true, showCounts: true } },
          { panelId: 'hero-stats', height: 176, componentConfig: { tileSize: 'compact', showSparklines: false } },
          { panelId: 'interfaces', height: 360, componentConfig: { layout: 'table', showInOut: true, showIp: true, showStatus: true } },
        ],
      },
      {
        widthPct: 36,
        cells: [
          { panelId: 'gateways', height: 260, componentConfig: { compactMode: true, showAddress: false, showLatency: true, showLoss: false } },
          { panelId: 'services', height: 340, componentConfig: { layout: 'list', compactMode: false, showDescription: true } },
          { panelId: 'inst-paper-vpn', height: 120 },
        ],
      },
    ],
    {
      instances: [widgetInstance(W.vpnServers, 'inst-paper-vpn')],
      hidden: [[{ panelId: 'system-stats', widthPct: 50, height: 168 }, { panelId: 'version-states', widthPct: 50, height: 168 }]],
    },
  );

export const PAPER_STARTER: StarterDefinition = {
  id: 'paper',
  name: 'Paper',
  tagline: 'Cream page, serif type, flat panels, navigation in the right margin.',
  audience:
    'For people who read their firewall like a report. Warm paper colours, a serif typeface and almost square, flat panels, ' +
    'with the navigation moved to the right-hand margin.',
  highlights: [
    'Navigation moves to a rail on the right',
    'Paper theme (cream and ink), serif font, flat panels shaped like tickets, with a round bite out of each side',
    'Dashboard as a page: verdict, numbers and interfaces in the wide column; links and services described in the narrow one',
    'Comfortable density',
  ],
  pack: {
    pack: {
      formatVersion: PACK_FORMAT_VERSION,
      name: 'Paper',
      author: 'pfsense-open-ui',
      description: 'Serif, cream, flat; right-hand navigation.',
    },
    theme: { scheme: 'paper', mode: 'light' },
    preferences: {
      layout: {
        preset: 'relaxed',
        density: 'comfortable',
        fontScale: 1.05,
        navPosition: 'right',
        fontFamily: 'serif',
        panelShape: 'ticket',
        panelDefaults: { borderRadius: 2, shadowDepth: 0 },
      },
    },
    widgets: [W.vpnServers],
    layouts: { dashboard: paperDashboard() },
  },
};
