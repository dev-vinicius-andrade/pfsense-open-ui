import { PACK_FORMAT_VERSION } from '@/layout/contracts';
import { pageLayout } from './build';
import type { StarterDefinition } from './types';

/** Three things, huge: the verdict, the numbers, the links. Readable from across a room. */
const wallDashboard = () =>
  pageLayout(
    'dashboard',
    [
      [{ panelId: 'health', widthPct: 100, height: 120, componentConfig: { showIssues: true, showCounts: true } }],
      [
        {
          panelId: 'hero-stats',
          widthPct: 100,
          height: 300,
          componentConfig: { tileSize: 'large', showSparklines: true, showLoad: true },
        },
      ],
      [
        { panelId: 'gateways', widthPct: 60, height: 360, componentConfig: { compactMode: false, showLatency: true, showLoss: true } },
        { panelId: 'services', widthPct: 40, height: 360, componentConfig: { layout: 'grid', compactMode: false, showDescription: false } },
      ],
    ],
    {
      hidden: [
        [
          { panelId: 'interfaces', widthPct: 50, height: 224 },
          { panelId: 'system-stats', widthPct: 50, height: 168 },
        ],
        [{ panelId: 'version-states', widthPct: 100, height: 168 }],
      ],
    },
  );

export const WALL_STARTER: StarterDefinition = {
  id: 'wall',
  name: 'Wall display',
  tagline: 'The verdict, the key numbers and the links, set large enough to read from across the room.',
  audience:
    'For a spare monitor or tablet on the wall. Nothing to click: health, key numbers with history, ' +
    'gateway latency and service state, at a text size you can read standing up.',
  highlights: [
    'One Dashboard with only three bands: health verdict, key-number tiles with load, gateways beside services',
    'Text 130% and comfortable density, dark One Dark Pro theme',
    'Menu cut down to Dashboard and Monitoring, so the screen stays on the dashboard',
    'Interfaces, system stats and version are placed but hidden; bring them back from the panel gallery',
  ],
  note: 'Hiding pages is focus, not security. Every page is still reachable by its address.',
  pack: {
    pack: {
      formatVersion: PACK_FORMAT_VERSION,
      name: 'Wall display',
      author: 'pfsense-open-ui',
      description: 'Large-type status board for an always-on screen.',
    },
    theme: { scheme: 'one-dark-pro', mode: 'dark' },
    preferences: {
      layout: { preset: 'relaxed', density: 'comfortable', fontScale: 1.3 },
      menu: {
        order: ['dashboard', 'monitoring', 'firewall', 'nat', 'interfaces', 'vpn', 'services', 'settings', 'ui-preferences'],
        hidden: ['firewall', 'nat', 'interfaces', 'vpn', 'services'],
      },
    },
    layouts: { dashboard: wallDashboard() },
  },
};
