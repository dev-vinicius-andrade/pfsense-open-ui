import { Navigate, type RouteObject } from 'react-router-dom';
import { VpnDashboardPage, VpnDefaultRedirect, VpnTabPage } from './VpnDashboardPage';
import { VPN_TABS, VPN_TAB_LABELS } from './vpnTabs';
import { L2tpPage } from './L2tpPage';
import { NestedCustomPage } from '@/pages/custom/CustomPage';

/**
 * Route-backed VPN tabs: /vpn picks a default tab, each /vpn/<tab> is its own
 * canvas page with its own breadcrumb. /vpn/<slug> of a custom page placed under VPN
 * renders that page as an extra tab. Unknown /vpn/<x> goes back to /vpn.
 */
export const vpnRoute: RouteObject = {
  path: 'vpn',
  element: <VpnDashboardPage />,
  handle: { breadcrumb: 'VPN' },
  children: [
    { index: true, element: <VpnDefaultRedirect /> },
    ...VPN_TABS.map((tab) => ({
      path: tab,
      element: <VpnTabPage tab={tab} />,
      handle: { breadcrumb: VPN_TAB_LABELS[tab] },
    })),
    { path: 'l2tp', element: <L2tpPage />, handle: { breadcrumb: 'L2TP' } },
    // User-created pages placed under VPN show as extra tabs; built-in tabs above win over :slug.
    {
      path: ':slug',
      element: <NestedCustomPage parent="vpn" fallback={<Navigate to="/vpn" replace />} />,
      handle: { customPage: true },
    },
    { path: '*', element: <Navigate to="/vpn" replace /> },
  ],
};
