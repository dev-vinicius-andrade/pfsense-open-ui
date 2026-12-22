import { PACK_FORMAT_VERSION } from '@/layout/contracts';
import { pageLayout } from './build';
import { SHIP_WIDGETS as S, widgetInstance } from './widgets';
import type { StarterDefinition } from './types';

/** Launch-site status board: a strip of counters, then wide tables. Light, square, orange on graphite. */
const hangarDashboard = () =>
  pageLayout(
    'dashboard',
    [
      [
        { panelId: 'inst-hangar-crew', widthPct: 18, height: 150 },
        { panelId: 'inst-hangar-protocols', widthPct: 18, height: 150 },
        { panelId: 'inst-hangar-contacts', widthPct: 18, height: 150 },
        { panelId: 'inst-hangar-gates', widthPct: 18, height: 150 },
        { panelId: 'health', widthPct: 28, height: 150, componentConfig: { showIssues: true, showCounts: true } },
      ],
      [{ panelId: 'gateways', widthPct: 100, height: 200, componentConfig: { compactMode: true, showLatency: true, showLoss: true } }],
      [
        { panelId: 'interfaces', widthPct: 60, height: 320, componentConfig: { layout: 'table', showInOut: true, showIp: true, showStatus: true } },
        { panelId: 'services', widthPct: 40, height: 320, componentConfig: { layout: 'list', compactMode: true, showDescription: false } },
      ],
    ],
    {
      instances: [
        widgetInstance(S.crew, 'inst-hangar-crew'),
        widgetInstance(S.protocols, 'inst-hangar-protocols'),
        widgetInstance(S.contacts, 'inst-hangar-contacts'),
        widgetInstance(S.warpGates, 'inst-hangar-gates'),
      ],
      hidden: [
        [{ panelId: 'hero-stats', widthPct: 100, height: 168 }],
        [{ panelId: 'system-stats', widthPct: 100, height: 168 }],
        [{ panelId: 'version-states', widthPct: 100, height: 168 }],
      ],
    },
  );

export const HANGAR_STARTER: StarterDefinition = {
  id: 'hangar',
  name: 'Hangar',
  tagline: 'A launch-site status board: light concrete, graphite and safety orange, a strip of counters on top.',
  audience:
    'For daylight and a big monitor. Square panels, flat shadows and a row of counters (crew, defence protocols, contacts, warp gates) ' +
    'that read like the board on a ground crew wall, over wide link and interface tables.',
  highlights: [
    'Hangar colour scheme: light concrete with graphite and safety orange (light mode only)',
    'A strip of four custom counters plus the health verdict across the top',
    'Navigation as a bar across the top, square corners, no shadows',
    'Wide gateway table, then interfaces beside services; compact density',
  ],
  pack: {
    pack: {
      formatVersion: PACK_FORMAT_VERSION,
      name: 'Hangar',
      author: 'pfsense-open-ui',
      description: 'Light launch-site status board with a counter strip and a top navigation bar.',
    },
    theme: { scheme: 'hangar', mode: 'light' },
    preferences: {
      layout: {
        preset: 'enterprise',
        density: 'compact',
        fontScale: 1,
        navPosition: 'top',
        fontFamily: 'sans',
        panelShape: 'tab',
        panelDefaults: { borderRadius: 0, shadowDepth: 0 },
      },
    },
    widgets: [S.crew, S.protocols, S.contacts, S.warpGates],
    layouts: { dashboard: hangarDashboard() },
  },
};
