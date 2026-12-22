import { PACK_FORMAT_VERSION } from '@/layout/contracts';
import { columnsLayout } from './build';
import { STARTER_WIDGETS as W, widgetInstance } from './widgets';
import type { StarterDefinition } from './types';

/** Low light: amber on black, big and calm. Two columns, few things, everything readable at a glance. */
const nightDashboard = () =>
  columnsLayout(
    'dashboard',
    [
      {
        widthPct: 45,
        cells: [
          { panelId: 'health', height: 112, componentConfig: { showIssues: true, showCounts: true } },
          { panelId: 'hero-stats', height: 296, componentConfig: { tileSize: 'large', showSparklines: true, showDisk: false, showUptime: false } },
          { panelId: 'inst-night-cpu', height: 240 },
        ],
      },
      {
        widthPct: 55,
        cells: [
          { panelId: 'gateways', height: 256, componentConfig: { compactMode: false, showLatency: true, showLoss: true } },
          { panelId: 'services', height: 160, componentConfig: { layout: 'grid', compactMode: true, showDescription: false } },
        ],
      },
    ],
    {
      instances: [widgetInstance(W.cpuGauge, 'inst-night-cpu')],
      hidden: [
        [{ panelId: 'interfaces', widthPct: 50, height: 224 }, { panelId: 'system-stats', widthPct: 50, height: 168 }],
        [{ panelId: 'version-states', widthPct: 100, height: 168 }],
      ],
    },
  );

export const NIGHTSHIFT_STARTER: StarterDefinition = {
  id: 'nightshift',
  name: 'Night shift',
  tagline: 'Amber on black for a dark room at 3 a.m.: few things, large, calm.',
  audience:
    'For the on-call check in a dark room. Warm amber on near-black keeps your eyes adjusted; the dashboard keeps only the verdict, the key numbers, the links and the services.',
  highlights: [
    'Amber-on-black theme with no blue light in the palette',
    'Dashboard cut to health, key numbers, gateways and services, plus a custom CPU gauge that turns amber at 70% and red at 90%',
    'Large text (120%) and a mono typeface for numbers you read at a glance',
    'Navigation stays on the left rail',
    'Panels with inverted, scooped corners',
  ],
  pack: {
    pack: {
      formatVersion: PACK_FORMAT_VERSION,
      name: 'Night shift',
      author: 'pfsense-open-ui',
      description: 'Amber low-light dashboard.',
    },
    theme: { scheme: 'amber', mode: 'dark' },
    preferences: {
      layout: {
        preset: 'relaxed',
        density: 'comfortable',
        fontScale: 1.2,
        navPosition: 'left',
        fontFamily: 'mono',
        panelShape: 'scoop',
        panelDefaults: { borderRadius: 8, shadowDepth: 0 },
      },
    },
    widgets: [W.cpuGauge],
    layouts: { dashboard: nightDashboard() },
  },
};
