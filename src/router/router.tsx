import { createBrowserRouter, createHashRouter, Navigate, Outlet } from 'react-router-dom';
import type { RouteObject } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { ProtectedRoute } from '@/auth/ProtectedRoute';
import { LoginPage } from '@/pages/LoginPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { MonitoringPage } from '@/pages/monitoring/MonitoringPage';
import { StatusPage } from '@/pages/status/StatusPage';
import { SystemPage } from '@/pages/system/SystemPage';
import { vpnRoute } from '@/pages/vpn/vpnRoutes';
import { ServicesPage } from '@/pages/services/ServicesPage';
import { InterfacesPage } from '@/pages/interfaces/InterfacesPage';
import { InterfaceConfigPage } from '@/pages/interfaces/InterfaceConfigPage';
import { VlansPage } from '@/pages/interfaces/VlansPage';
import { BridgesPage } from '@/pages/interfaces/BridgesPage';
import { GreTunnelsPage } from '@/pages/interfaces/GreTunnelsPage';
import { WirelessPage } from '@/pages/interfaces/WirelessPage';
import { QinqsPage } from '@/pages/interfaces/QinqsPage';
import { PppsPage } from '@/pages/interfaces/PppsPage';
import { GifsPage } from '@/pages/interfaces/GifsPage';
import { LaggPage } from '@/pages/interfaces/LaggPage';
import { InterfaceGroupsPage } from '@/pages/interfaces/InterfaceGroupsPage';
import { VirtualIpsPage } from '@/pages/interfaces/VirtualIpsPage';
import { NatPage } from '@/pages/nat/NatPage';
import { FirewallRulesPage } from '@/pages/firewall/FirewallRulesPage';
import { AliasesPage } from '@/pages/firewall/AliasesPage';
import { SchedulesPage } from '@/pages/firewall/SchedulesPage';
import { ShaperPage } from '@/pages/firewall/ShaperPage';
import { SettingsPage } from '@/pages/settings/SettingsPage';
import { DhcpLeasesPage } from '@/pages/services/DhcpLeasesPage';
import { DhcpStaticMappingsPage } from '@/pages/services/DhcpStaticMappingsPage';
import { ArpTablePage } from '@/pages/system/ArpTablePage';
import { PfTablesPage } from '@/pages/system/PfTablesPage';
import { RoutingPage } from '@/pages/system/RoutingPage';
import { AdvancedPage } from '@/pages/system/AdvancedPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { CustomPage, NestedCustomPage } from '@/pages/custom/CustomPage';

const isDemo = import.meta.env.VITE_DEMO_MODE === 'true';
const basename = isDemo ? '/pfsense-open-ui' : '/';
// On-box builds (VITE_ROUTER=hash) live in a sub-folder of pfSense's own web root, where nginx
// cannot be told to fall back to index.html, so routes go in the URL hash instead.
const useHashRouter = import.meta.env.VITE_ROUTER === 'hash';

const routes: RouteObject[] = [
    {
      path: '/login',
      element: <LoginPage />,
      handle: { breadcrumb: 'Login' },
    },
    {
      path: '/',
      element: isDemo ? <Outlet /> : <ProtectedRoute />,
      children: [
        {
          element: <AppShell />,
          handle: { breadcrumb: 'Home' },
          children: [
            {
              index: true,
              element: <Navigate to="/dashboard" replace />,
            },
            {
              path: 'dashboard',
              element: <DashboardPage />,
              handle: { breadcrumb: 'Dashboard' },
            },
            {
              path: 'firewall',
              element: <Outlet />,
              handle: { breadcrumb: 'Firewall' },
              children: [
                {
                  index: true,
                  element: <FirewallRulesPage />,
                  handle: { breadcrumb: 'Rules' },
                },
                {
                  path: 'rules',
                  element: <Navigate to="/firewall" replace />,
                },
                {
                  path: 'aliases',
                  element: <AliasesPage />,
                  handle: { breadcrumb: 'Aliases' },
                },
                {
                  path: 'schedules',
                  element: <SchedulesPage />,
                  handle: { breadcrumb: 'Schedules' },
                },
                {
                  path: 'shaper',
                  element: <ShaperPage />,
                  handle: { breadcrumb: 'Traffic Shaper' },
                },
                {
                  path: 'advanced',
                  element: <Navigate to="/system/advanced" replace />,
                  handle: { breadcrumb: 'Advanced Settings' },
                },
                // User-created pages placed under Firewall; static sub-pages above win over :slug.
                {
                  path: ':slug',
                  element: <NestedCustomPage parent="firewall" fallback={<NotFoundPage />} />,
                  handle: { customPage: true },
                },
              ],
            },
            {
              path: 'nat/*',
              element: <NatPage />,
              handle: { breadcrumb: 'NAT' },
            },
            {
              path: 'interfaces',
              element: <InterfacesPage />,
              handle: { breadcrumb: 'Interfaces' },
            },
            {
              path: 'interfaces/new',
              element: <InterfaceConfigPage />,
              handle: { breadcrumb: 'Assign Interface' },
            },
            {
              path: 'interfaces/:id/edit',
              element: <InterfaceConfigPage />,
              handle: { breadcrumb: 'Edit Interface' },
            },
            {
              path: 'interfaces/vlans',
              element: <VlansPage />,
              handle: { breadcrumb: 'VLANs' },
            },
            {
              path: 'interfaces/bridges',
              element: <BridgesPage />,
              handle: { breadcrumb: 'Bridges' },
            },
            {
              path: 'interfaces/gre',
              element: <GreTunnelsPage />,
              handle: { breadcrumb: 'GRE Tunnels' },
            },
            {
              path: 'interfaces/lagg',
              element: <LaggPage />,
              handle: { breadcrumb: 'LAGG' },
            },
            {
              path: 'interfaces/groups',
              element: <InterfaceGroupsPage />,
              handle: { breadcrumb: 'Interface Groups' },
            },
            {
              path: 'interfaces/vips',
              element: <VirtualIpsPage />,
              handle: { breadcrumb: 'Virtual IPs' },
            },
            {
              path: 'interfaces/wireless',
              element: <WirelessPage />,
              handle: { breadcrumb: 'Wireless' },
            },
            {
              path: 'interfaces/qinqs',
              element: <QinqsPage />,
              handle: { breadcrumb: 'QinQs' },
            },
            {
              path: 'interfaces/ppps',
              element: <PppsPage />,
              handle: { breadcrumb: 'PPPs' },
            },
            {
              path: 'interfaces/gifs',
              element: <GifsPage />,
              handle: { breadcrumb: 'GIF Tunnels' },
            },
            vpnRoute,
            {
              path: 'services/dhcp-leases',
              element: <DhcpLeasesPage />,
              handle: { breadcrumb: 'DHCP Leases' },
            },
            {
              path: 'services/dhcp-static-mappings',
              element: <DhcpStaticMappingsPage />,
              handle: { breadcrumb: 'DHCP Static Mappings' },
            },
            {
              path: 'services/*',
              element: <ServicesPage />,
              handle: { breadcrumb: 'Services' },
            },
            {
              path: 'system/arp-table',
              element: <ArpTablePage />,
              handle: { breadcrumb: 'ARP Table' },
            },
            {
              path: 'system/pf-tables',
              element: <PfTablesPage />,
              handle: { breadcrumb: 'pf Tables' },
            },
            {
              path: 'system/routing',
              element: <RoutingPage />,
              handle: { breadcrumb: 'Routing' },
            },
            {
              path: 'system/advanced',
              element: <AdvancedPage />,
              handle: { breadcrumb: 'Advanced' },
            },
            {
              path: 'system/*',
              element: <SystemPage />,
              handle: { breadcrumb: 'System' },
            },
            {
              path: 'monitoring/status',
              element: <StatusPage />,
              handle: { breadcrumb: 'Status' },
            },
            {
              path: 'monitoring/*',
              element: <MonitoringPage />,
              handle: { breadcrumb: 'Monitoring' },
            },
            {
              path: 'ui-preferences',
              element: <SettingsPage />,
              handle: { breadcrumb: 'UI Preferences' },
            },
            {
              path: 'p/:slug',
              element: <CustomPage />,
              handle: { breadcrumb: 'My pages', customPage: true },
            },
            {
              path: '*',
              element: <NotFoundPage />,
              handle: { breadcrumb: 'Not Found' },
            },
          ],
        },
      ],
      errorElement: <NotFoundPage />,
    },
];

export const router = useHashRouter ? createHashRouter(routes) : createBrowserRouter(routes, { basename });
