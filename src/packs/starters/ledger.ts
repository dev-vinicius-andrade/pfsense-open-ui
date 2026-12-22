import { PACK_FORMAT_VERSION } from '@/layout/contracts';
import { columnsLayout } from './build';
import type { StarterDefinition } from './types';

/** No tiles, no gauges: three tall columns of plain lists and tables, like a printed status sheet. */
const ledgerDashboard = () =>
  columnsLayout(
    'dashboard',
    [
      {
        widthPct: 36,
        cells: [
          { panelId: 'health', height: 112, componentConfig: { showIssues: true, showCounts: true } },
          { panelId: 'gateways', height: 320, componentConfig: { compactMode: false, showAddress: true, showLatency: true, showLoss: true } },
        ],
      },
      {
        widthPct: 38,
        cells: [{ panelId: 'interfaces', height: 440, componentConfig: { layout: 'table', showInOut: true, showIp: true, showStatus: true } }],
      },
      {
        widthPct: 26,
        cells: [
          { panelId: 'services', height: 400, componentConfig: { layout: 'list', compactMode: false, showDescription: true } },
          { panelId: 'version-states', height: 224, componentConfig: { stateTableStyle: 'text', showBuildDate: true } },
        ],
      },
    ],
    {
      hidden: [
        [{ panelId: 'hero-stats', widthPct: 100, height: 184 }],
        [{ panelId: 'system-stats', widthPct: 50, height: 168 }],
      ],
    },
  );

export const LEDGER_STARTER: StarterDefinition = {
  id: 'ledger',
  name: 'Ledger',
  tagline: 'A light, text-first status sheet: three columns of tables and lists, no gauges.',
  audience:
    'For people who want to read, not glance: addresses, latencies, byte counts and service descriptions in plain tables, on a light page.',
  highlights: [
    'Dashboard in three columns: gateways with the verdict, one interfaces table, services over version and states',
    'Services list shows what each service does; the state table is text, not a bar',
    'Key-number tiles and system gauges are hidden but kept in the gallery',
    'Light teal theme, comfortable density, 105% text',
  ],
  pack: {
    pack: {
      formatVersion: PACK_FORMAT_VERSION,
      name: 'Ledger',
      author: 'pfsense-open-ui',
      description: 'Text-first light status sheet in three columns.',
    },
    theme: { scheme: 'default-teal', mode: 'light' },
    preferences: { layout: { preset: 'relaxed', density: 'comfortable', fontScale: 1.05 } },
    layouts: { dashboard: ledgerDashboard() },
  },
};
