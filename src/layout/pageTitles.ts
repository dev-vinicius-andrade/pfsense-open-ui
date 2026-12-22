import { PAGE_REGISTRY } from '@/components/layout/pageRegistry';
import { categoryLabel } from './widgetGallery';

/** Panel-registry page ids that have no entry (or a misleading one) in the page registry. */
const SPECIAL_TITLES: Record<string, string> = {
  system: 'System',
  'core-views': 'Other pages',
  core: 'Layout',
};

/**
 * Human title for a panel-registry page id, e.g. `vpn-wireguard` -> `VPN / WireGuard`,
 * `dashboard` -> `Dashboard`. Unknown ids are turned into words.
 */
export function panelPageTitle(pageId: string): string {
  const special = SPECIAL_TITLES[pageId];
  if (special) return special;
  const entry = PAGE_REGISTRY.find((page) => page.id === pageId);
  if (!entry) return categoryLabel(pageId);
  if (entry.isTopLevel) return entry.label;
  const parent = PAGE_REGISTRY.find((page) => page.isTopLevel && page.category === entry.category);
  return parent ? `${parent.label} / ${entry.label}` : entry.label;
}
