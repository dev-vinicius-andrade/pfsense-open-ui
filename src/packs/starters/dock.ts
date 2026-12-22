import { PACK_FORMAT_VERSION } from '@/layout/contracts';
import { pageLayout } from './build';
import { STARTER_WIDGETS as W, widgetInstance } from './widgets';
import type { StarterDefinition } from './types';

/** Airy and round: a big numbers band, then two generous panels. The dock carries the navigation. */
const dockDashboard = () =>
  pageLayout(
    'dashboard',
    [
      [{ panelId: 'health', widthPct: 100, height: 96, componentConfig: { showIssues: true, showCounts: false } }],
      [{ panelId: 'hero-stats', widthPct: 100, height: 232, componentConfig: { tileSize: 'large', showSparklines: true } }],
      [
        { panelId: 'gateways', widthPct: 50, height: 280, componentConfig: { compactMode: false, showLatency: true, showLoss: false } },
        { panelId: 'services', widthPct: 50, height: 280, componentConfig: { layout: 'grid', compactMode: false, showDescription: false } },
      ],
      [
        { panelId: 'inst-dock-cpu', widthPct: 25, height: 200 },
        { panelId: 'inst-dock-states', widthPct: 25, height: 200 },
        { panelId: 'inst-dock-leases', widthPct: 25, height: 200 },
        { panelId: 'inst-dock-rules', widthPct: 25, height: 200 },
      ],
    ],
    {
      instances: [
        widgetInstance(W.cpuGauge, 'inst-dock-cpu'),
        widgetInstance(W.states, 'inst-dock-states'),
        widgetInstance(W.leases, 'inst-dock-leases'),
        widgetInstance(W.rules, 'inst-dock-rules'),
      ],
      hidden: [
        [{ panelId: 'interfaces', widthPct: 50, height: 224 }, { panelId: 'system-stats', widthPct: 50, height: 168 }],
        [{ panelId: 'version-states', widthPct: 100, height: 168 }],
      ],
    },
  );

export const DOCK_STARTER: StarterDefinition = {
  id: 'dock',
  name: 'Dock',
  tagline: 'No sidebar: a floating dock at the bottom, rounded panels, neon on indigo.',
  audience:
    'For people who want it to feel like an app, not an admin panel. The whole screen is content; ' +
    'the navigation floats at the bottom edge as a row of icons.',
  highlights: [
    'Navigation becomes a floating dock at the bottom of the screen',
    'Synthwave theme (indigo, magenta, cyan), rounded font and very round corners',
    'Dashboard: verdict, large key numbers with history, gateways beside services as tiles, and a row of four custom widgets (CPU gauge, connections, devices, rules)',
    'Comfortable density, 105% text',
  ],
  pack: {
    pack: {
      formatVersion: PACK_FORMAT_VERSION,
      name: 'Dock',
      author: 'pfsense-open-ui',
      description: 'Bottom-dock navigation, rounded synthwave look.',
    },
    theme: { scheme: 'synthwave', mode: 'dark' },
    preferences: {
      layout: {
        preset: 'relaxed',
        density: 'comfortable',
        fontScale: 1.05,
        navPosition: 'bottom',
        fontFamily: 'rounded',
        panelShape: 'leaf',
        panelDefaults: { borderRadius: 24, shadowDepth: 8 },
      },
    },
    widgets: [W.cpuGauge, W.states, W.leases, W.rules],
    layouts: { dashboard: dockDashboard() },
  },
};
