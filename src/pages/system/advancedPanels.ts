import { lazy } from 'react';
import { registerPanels } from '@/layout/panelRegistry';
import type { ComponentConfigField, PanelDefinition } from '@/layout/types';

type Name =
  | 'WebGuiPanel' | 'AdminAccessPanel' | 'FirewallNatPanel' | 'NetworkingPanel' | 'MiscellaneousPanel'
  | 'NotificationsPanel' | 'HaSyncPanel' | 'AuthServersPanel' | 'ApiKeysPanel';

const load = (name: Name) => lazy(() => import('./advanced/panels/Panels').then((m) => ({ default: m[name] })));

const SHOW_HELP: ComponentConfigField = { key: 'showHelp', label: 'Show Field Help', type: 'boolean', defaultValue: true, section: 'Display' };

const PANELS: [id: string, title: string, description: string, component: Name, height: number, schema: ComponentConfigField[]][] = [
  ['web-gui', 'Web GUI & Console', 'Protocol, port, certificate and console password', 'WebGuiPanel', 420, [SHOW_HELP]],
  ['admin-access', 'Admin Access', 'Web GUI protection, login protection and serial console', 'AdminAccessPanel', 640, [SHOW_HELP]],
  ['firewall-nat', 'Firewall & NAT', 'Packet processing, limits, NAT reflection and state timeouts', 'FirewallNatPanel', 640, [SHOW_HELP]],
  ['networking', 'Networking', 'DHCP backend, IPv6 and hardware offload', 'NetworkingPanel', 640, [SHOW_HELP]],
  ['miscellaneous', 'Miscellaneous', 'Proxy, power, gateway monitoring and RAM disks', 'MiscellaneousPanel', 640, [SHOW_HELP]],
  ['notifications', 'Notifications', 'E-mail, Telegram, Pushover and Slack', 'NotificationsPanel', 640, [SHOW_HELP]],
  ['ha-sync', 'High Availability Sync', 'pfsync and configuration synchronization', 'HaSyncPanel', 640, [SHOW_HELP]],
  ['auth-servers', 'Authentication Servers', 'LDAP and RADIUS servers', 'AuthServersPanel', 360, [
    SHOW_HELP, { key: 'showHost', label: 'Show Host Column', type: 'boolean', defaultValue: true, section: 'Columns' },
  ]],
  ['api-keys', 'API Keys', 'REST API keys', 'ApiKeysPanel', 360, [
    { key: 'showAlgorithm', label: 'Show Algorithm Column', type: 'boolean', defaultValue: true, section: 'Columns' },
  ]],
];

export const ADVANCED_PANELS: PanelDefinition[] = PANELS.map(([id, title, description, component, height, schema], index) => ({
  id,
  title,
  description,
  component: load(component),
  defaultLayout: { x: 0, y: PANELS.slice(0, index).reduce((sum, p) => sum + p[4], 0), width: '100%', height },
  category: 'settings',
  minWidth: 300,
  minHeight: 200,
  componentConfigSchema: schema,
}));

registerPanels('system-advanced', ADVANCED_PANELS);
