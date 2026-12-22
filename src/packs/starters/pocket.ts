import { PACK_FORMAT_VERSION } from '@/layout/contracts';
import { pageLayout } from './build';
import type { StarterDefinition } from './types';

/** One column, in the order you would ask the questions on a phone in a corridor: is it up, which link, what is down. */
const pocketDashboard = () =>
  pageLayout(
    'dashboard',
    [
      [{ panelId: 'health', widthPct: 100, height: 112, componentConfig: { showIssues: true, showCounts: false } }],
      [{ panelId: 'gateways', widthPct: 100, height: 200, componentConfig: { compactMode: false, showLatency: true, showLoss: false } }],
      [{ panelId: 'services', widthPct: 100, height: 320, componentConfig: { layout: 'grid', compactMode: false, showDescription: false } }],
      [{ panelId: 'hero-stats', widthPct: 100, height: 240, componentConfig: { tileSize: 'compact', showSparklines: false, showStates: true } }],
    ],
    {
      hidden: [
        [{ panelId: 'interfaces', widthPct: 50, height: 224 }, { panelId: 'system-stats', widthPct: 50, height: 168 }],
        [{ panelId: 'version-states', widthPct: 100, height: 168 }],
      ],
    },
  );

export const POCKET_STARTER: StarterDefinition = {
  id: 'pocket',
  name: 'Pocket',
  tagline: 'One column, big touch targets: is it up, which link, what is down.',
  audience:
    'For checking the firewall from a phone. Everything is full width, in the order of the questions you ask on a phone.',
  highlights: [
    'Dashboard is one column: verdict, gateways, services as large tiles, then compact key numbers',
    'Text 115%, comfortable density, no sparklines to save space and battery',
    'Menu keeps Dashboard, Firewall and Monitoring on top',
    'Catppuccin Mocha theme, which stays easy on the eyes at night',
  ],
  pack: {
    pack: {
      formatVersion: PACK_FORMAT_VERSION,
      name: 'Pocket',
      author: 'pfsense-open-ui',
      description: 'Single-column phone-first dashboard.',
    },
    theme: { scheme: 'catppuccin-mocha', mode: 'dark' },
    preferences: {
      layout: { preset: 'relaxed', density: 'comfortable', fontScale: 1.15 },
      menu: { order: ['dashboard', 'firewall', 'monitoring', 'interfaces', 'nat', 'vpn', 'services', 'settings', 'ui-preferences'], favorites: ['firewall'] },
    },
    layouts: { dashboard: pocketDashboard() },
  },
};
