import { PACK_FORMAT_VERSION, customPageId } from '@/layout/contracts';
import type { CustomPage } from '@/config/schema';
import { columnsLayout, pageLayout } from './build';
import type { StarterDefinition } from './types';

const TRAFFIC = 'inst-cockpit-traffic';

/**
 * Three columns that do not share a baseline: services as a tall index on the left, the key numbers
 * over a large traffic graph in the middle, links and interfaces stacked on the right.
 */
const cockpitDashboard = () =>
  columnsLayout(
    'dashboard',
    [
      {
        widthPct: 26,
        cells: [
          { panelId: 'health', height: 120, componentConfig: { showIssues: true, showCounts: false } },
          { panelId: 'services', height: 300, componentConfig: { layout: 'list', compactMode: true, showDescription: false } },
          { panelId: 'system-stats', height: 240, componentConfig: { chartType: 'linear', showLoadAverage: false } },
        ],
      },
      {
        widthPct: 44,
        cells: [
          { panelId: 'hero-stats', height: 176, componentConfig: { tileSize: 'compact', showSparklines: true } },
          { panelId: TRAFFIC, height: 504 },
        ],
      },
      {
        widthPct: 30,
        cells: [
          { panelId: 'gateways', height: 300, componentConfig: { compactMode: true, showAddress: false, showLatency: true, showLoss: true } },
          { panelId: 'interfaces', height: 380, componentConfig: { layout: 'table', showInOut: true, showIp: false, showStatus: true } },
        ],
      },
    ],
    {
      instances: [{ id: TRAFFIC, ref: 'monitoring:traffic-graphs', title: 'Traffic' }],
      hidden: [[{ panelId: 'version-states', widthPct: 100, height: 168 }]],
    },
  );

const BENCH_ID = 'debug-bench';
const BENCH_PAGE_ID = customPageId(BENCH_ID);
const benchPage: CustomPage = { id: BENCH_ID, title: 'Debug bench', icon: 'BugReport', slug: 'debug-bench', parent: 'firewall' };
/** Rules on the left, live log on the right: change a rule, watch the packets. */
const benchLayout = pageLayout(
  BENCH_PAGE_ID,
  [
    [
      { panelId: 'inst-bench-rules', widthPct: 50, height: 720 },
      { panelId: 'inst-bench-logs', widthPct: 50, height: 720 },
    ],
  ],
  {
    instances: [
      { id: 'inst-bench-rules', ref: 'firewall:rule-table', title: 'Rules' },
      { id: 'inst-bench-logs', ref: 'monitoring:live-logs', title: 'Live log' },
    ],
  },
);

export const COCKPIT_STARTER: StarterDefinition = {
  id: 'cockpit',
  name: 'Cockpit',
  tagline: 'A tall service index, a big traffic graph and the links, in three columns of different heights.',
  audience:
    'For someone who watches traffic more than they edit rules. The graph is the centre of the screen, ' +
    'with the key numbers above it and a Debug bench page that puts rules next to the live log.',
  highlights: [
    'Dashboard in three uneven columns: services list (26%), key numbers over a traffic graph (44%), gateways over interfaces (30%)',
    'The traffic graph is a placed copy of the Monitoring panel, so it is live on the Dashboard',
    'Adds a Debug bench page under Firewall: firewall rules beside the live log',
    'Nord theme, enterprise layout, compact density, panels with a raised canopy bump along the top edge',
  ],
  pack: {
    pack: {
      formatVersion: PACK_FORMAT_VERSION,
      name: 'Cockpit',
      author: 'pfsense-open-ui',
      description: 'Asymmetric three-column dashboard around a live traffic graph, plus a rules-and-log bench page.',
    },
    theme: { scheme: 'nord', mode: 'dark' },
    preferences: { layout: { preset: 'enterprise', density: 'compact', fontScale: 1, panelShape: 'canopy' } },
    customPages: [benchPage],
    layouts: { dashboard: cockpitDashboard(), [BENCH_PAGE_ID]: benchLayout },
  },
};
