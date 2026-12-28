import { useCallback, useMemo } from 'react';
import { Navigate, Outlet, useMatch, useNavigate } from 'react-router-dom';
import { Box, Skeleton } from '@mui/material';
import { PageHeader } from '@/components/shared/PageHeader';
import { ConfigurableTabs } from '@/components/shared/ConfigurableTabs';
import { LayoutBuilder } from '@/layout/LayoutBuilder';
import { VpnContextProvider } from './VpnContext';
import { useVpnContext } from './useVpnContext';
import { VPN_TABS, isVpnTabId, pickDefaultVpnTab, vpnTabLabel, vpnTabPageId, type VpnTabId } from './vpnTabs';
import { useConfigStore } from '@/stores/configStore';
import { customPagesUnder, effectiveSlug } from '@/pages/custom/customPageRoutes';
import type { CustomPage } from '@/config/schema';

const EMPTY_PAGES: CustomPage[] = [];

// Side-effect import: registers one canvas page per VPN tab on module load
import './panels';

/** Placeholder shown while `/vpn` decides which tab to open. */
function VpnTabSkeleton() {
  return (
    <Box aria-busy="true" aria-label="Loading VPN">
      <Skeleton variant="rectangular" height={480} sx={{ mt: 2, borderRadius: 1 }} />
    </Box>
  );
}

function VpnTabBar() {
  const navigate = useNavigate();
  const { tabs } = useVpnContext();
  const customPages = useConfigStore((state) => state.config.customPages ?? EMPTY_PAGES);
  const customTabs = useMemo(() => customPagesUnder(customPages, 'vpn'), [customPages]);
  const tabParam = useMatch('/vpn/:tab/*')?.params.tab;
  const isCustomTab = tabParam !== undefined && customTabs.some((p) => effectiveSlug(p) === tabParam);
  const activeTab = isVpnTabId(tabParam) || isCustomTab || tabParam === 'l2tp' ? tabParam : undefined;

  const items = useMemo(
    () => [
      ...VPN_TABS.map((id) => ({ id: id as string, label: vpnTabLabel(id, tabs[id].badge) })),
      { id: 'l2tp', label: 'L2TP' },
      // User-created pages placed under VPN, after the built-in tabs
      ...customTabs.map((p) => ({ id: effectiveSlug(p), label: p.title })),
    ],
    [tabs, customTabs],
  );
  const handleTabChange = useCallback((id: string) => navigate(`/vpn/${id}`), [navigate]);

  // Index route (/vpn): no tab is chosen yet, so show no tab rather than a wrong one.
  if (!activeTab) {
    return (
      <>
        <Skeleton variant="rectangular" height={48} sx={{ borderRadius: 1 }} />
        <Outlet />
      </>
    );
  }

  return (
    <ConfigurableTabs tabs={items} activeTab={activeTab} onTabChange={handleTabChange} ariaLabel="VPN type">
      <Box sx={{ pt: 2 }}>
        <Outlet />
      </Box>
    </ConfigurableTabs>
  );
}

/** Layout route for /vpn/*: header, route-backed tab bar, then the active tab's canvas. */
export function VpnDashboardPage() {
  return (
    <VpnContextProvider>
      <Box>
        <PageHeader title="VPN" />
        <VpnTabBar />
      </Box>
    </VpnContextProvider>
  );
}

/** Index route: opens the first VPN type with something configured (WireGuard if none). */
export function VpnDefaultRedirect() {
  const { tabs } = useVpnContext();
  const tab = pickDefaultVpnTab(tabs);
  if (!tab) return <VpnTabSkeleton />;
  return <Navigate to={`/vpn/${tab}`} replace />;
}

/** One VPN tab: its own canvas page, so each tab keeps its own layout. */
export function VpnTabPage({ tab }: { tab: VpnTabId }) {
  const pageId = vpnTabPageId(tab);
  return <LayoutBuilder key={pageId} pageId={pageId} />;
}
