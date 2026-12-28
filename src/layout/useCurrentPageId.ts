import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { customPageId } from './contracts';
import { useConfigStore } from '@/stores/configStore';
import { resolveCustomPagePath } from '@/pages/custom/customPageRoutes';
import type { CustomPage } from '@/config/schema';

const CUSTOM_PAGE_PATH = /^\/p\/([^/]+)\/?$/;
const EMPTY_PAGES: CustomPage[] = [];

/**
 * Maps URL path prefixes to page IDs used in the panel registry.
 * This is a static mapping — explicit is better than magic for a security-sensitive admin UI.
 */
const PATH_TO_PAGE_ID: Record<string, string> = {
  '/dashboard': 'dashboard',
  '/firewall': 'firewall',
  '/firewall/aliases': 'firewall-aliases',
  '/firewall/schedules': 'firewall-schedules',
  '/firewall/advanced': 'firewall-advanced',
  '/firewall/shaper': 'firewall-shaper',
  '/nat': 'nat',
  '/interfaces': 'interfaces',
  '/interfaces/gre': 'interfaces-gre',
  '/interfaces/lagg': 'interfaces-lagg',
  '/interfaces/groups': 'interfaces-groups',
  '/interfaces/vips': 'interfaces-vips',
  '/interfaces/wireless': 'interfaces-wireless',
  '/interfaces/qinqs': 'interfaces-qinqs',
  '/interfaces/ppps': 'interfaces-ppps',
  '/interfaces/gifs': 'interfaces-gifs',
  '/vpn': 'vpn', // index only redirects to a tab; it has no panels of its own
  '/vpn/wireguard': 'vpn-wireguard',
  '/vpn/openvpn': 'vpn-openvpn',
  '/vpn/ipsec': 'vpn-ipsec',
  '/vpn/l2tp': 'vpn-l2tp',
  '/services': 'services',
  '/services/dhcp-leases': 'dhcp-leases',
  '/services/dhcp-static-mappings': 'dhcp-static-mappings',
  '/system': 'settings',
  '/system/arp-table': 'arp-table',
  '/system/routing': 'routing',
  '/system/advanced': 'system-advanced',
  '/monitoring': 'monitoring',
  '/monitoring/status': 'status',
  '/ui-preferences': 'ui-preferences',
};

/**
 * Returns the current page ID based on the URL path.
 * Returns undefined if the current path doesn't match any known page.
 */
export function useCurrentPageId(): string | undefined {
  const location = useLocation();
  const customPages = useConfigStore((state) => state.config.customPages ?? EMPTY_PAGES);

  return useMemo(() => {
    const pathname = location.pathname;

    // User-created pages: /p/<slug>, /vpn/<slug>, /firewall/<slug> → custom:<id>
    const customPage = resolveCustomPagePath(pathname, customPages);
    if (customPage) return customPageId(customPage.id);
    // An unknown /p/<slug> is a 404: no page to edit.
    if (CUSTOM_PAGE_PATH.test(pathname)) return undefined;

    // Try exact match first
    if (PATH_TO_PAGE_ID[pathname]) {
      return PATH_TO_PAGE_ID[pathname];
    }

    // Try prefix match (e.g., /firewall/rules → firewall)
    // Sort by length descending so more specific paths match first
    const sortedEntries = Object.entries(PATH_TO_PAGE_ID).sort(
      ([a], [b]) => b.length - a.length,
    );

    for (const [pathPrefix, pageId] of sortedEntries) {
      if (pathname === pathPrefix || pathname.startsWith(pathPrefix + '/')) {
        return pageId;
      }
    }

    return undefined;
  }, [location.pathname, customPages]);
}