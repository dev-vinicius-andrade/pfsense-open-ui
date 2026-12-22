import { PACK_FORMAT_VERSION } from '@/layout/contracts';
import { columnsLayout } from './build';
import { STARTER_WIDGETS as W, widgetInstance } from './widgets';
import type { StarterDefinition } from './types';

/** A console: nav as a text bar on top, square corners, monospace, phosphor green on black, three dense columns. */
const terminalDashboard = () =>
  columnsLayout(
    'dashboard',
    [
      {
        widthPct: 34,
        cells: [
          { panelId: 'health', height: 104, componentConfig: { showIssues: true, showCounts: true } },
          { panelId: 'gateways', height: 260, componentConfig: { compactMode: true, showAddress: false, showLatency: true, showLoss: true } },
          { panelId: 'version-states', height: 200, componentConfig: { stateTableStyle: 'text', showBuildDate: false } },
        ],
      },
      {
        widthPct: 40,
        cells: [
          { panelId: 'interfaces', height: 340, componentConfig: { layout: 'table', showInOut: true, showIp: true, showStatus: true } },
          { panelId: 'system-stats', height: 232, componentConfig: { chartType: 'linear' } },
        ],
      },
      {
        widthPct: 26,
        cells: [
          { panelId: 'services', height: 300, componentConfig: { layout: 'list', compactMode: true, showDescription: false } },
          { panelId: 'inst-terminal-rules', height: 128 },
          { panelId: 'inst-terminal-leases', height: 128 },
        ],
      },
    ],
    {
      instances: [widgetInstance(W.rules, 'inst-terminal-rules'), widgetInstance(W.leases, 'inst-terminal-leases')],
      hidden: [[{ panelId: 'hero-stats', widthPct: 100, height: 184 }]],
    },
  );

export const TERMINAL_STARTER: StarterDefinition = {
  id: 'terminal',
  name: 'Terminal',
  tagline: 'Green on black, monospace, square corners, navigation as a bar across the top.',
  audience:
    'For people who live in a shell and want the firewall to look like one. Nothing rounded, nothing soft: ' +
    'dense columns of tables and lists under a text navigation bar.',
  highlights: [
    'Navigation moves to a bar under the header instead of the side rail',
    'Phosphor green theme, monospace font, square stepped (pixel-style) panel corners and no shadows',
    'Dashboard in three dense columns: links and states, interfaces over system stats, services over two custom counters (rules, devices on the LAN)',
    'Compact density, enterprise layout',
  ],
  pack: {
    pack: {
      formatVersion: PACK_FORMAT_VERSION,
      name: 'Terminal',
      author: 'pfsense-open-ui',
      description: 'Phosphor-green monospace console with a top navigation bar.',
    },
    theme: { scheme: 'phosphor', mode: 'dark' },
    preferences: {
      layout: {
        preset: 'enterprise',
        density: 'compact',
        fontScale: 0.95,
        navPosition: 'top',
        fontFamily: 'mono',
        panelShape: 'steps',
        panelDefaults: { borderRadius: 0, shadowDepth: 0 },
      },
    },
    widgets: [W.rules, W.leases],
    layouts: { dashboard: terminalDashboard() },
  },
};
