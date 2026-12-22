export interface NavItemConfig {
  id: string;
  label: string;
  path: string;
  icon: string;
}

export const DEFAULT_NAV_ITEMS: NavItemConfig[] = [
  { id: 'dashboard', label: 'Dashboard', path: '/dashboard', icon: 'Dashboard' },
  { id: 'firewall', label: 'Firewall', path: '/firewall', icon: 'Security' },
  { id: 'nat', label: 'NAT', path: '/nat', icon: 'SwapHoriz' },
  { id: 'interfaces', label: 'Interfaces', path: '/interfaces', icon: 'SettingsEthernet' },
  { id: 'vpn', label: 'VPN', path: '/vpn', icon: 'VpnKey' },
  { id: 'services', label: 'Services', path: '/services', icon: 'Dns' },
  // pfSense system administration. The id stays `settings`: saved menus and starters use it.
  { id: 'settings', label: 'System', path: '/system', icon: 'Settings' },
  { id: 'monitoring', label: 'Monitoring', path: '/monitoring', icon: 'MonitorHeart' },
  { id: 'ui-preferences', label: 'UI Preferences', path: '/ui-preferences', icon: 'Palette' },
];

/**
 * The name a menu item is shown with: the user's custom label when it is set (and not blank),
 * otherwise the default label. Unknown ids fall back to the id itself.
 */
export function resolveNavLabel(id: string, customLabels?: Readonly<Record<string, string>>): string {
  const custom = customLabels?.[id]?.trim();
  if (custom) return custom;
  return DEFAULT_NAV_ITEMS.find((item) => item.id === id)?.label ?? id;
}

/**
 * The menu items in the saved order: ids from `order` that exist, then every item the order
 * does not mention, in default order (the sidebar sorts the same way). Unknown ids are skipped.
 */
export function resolveNavOrder(order?: readonly string[]): NavItemConfig[] {
  const byId = new Map(DEFAULT_NAV_ITEMS.map((item) => [item.id, item]));
  const result: NavItemConfig[] = [];
  const seen = new Set<string>();
  for (const id of order ?? []) {
    const item = byId.get(id);
    if (item && !seen.has(id)) {
      result.push(item);
      seen.add(id);
    }
  }
  for (const item of DEFAULT_NAV_ITEMS) {
    if (!seen.has(item.id)) result.push(item);
  }
  return result;
}
