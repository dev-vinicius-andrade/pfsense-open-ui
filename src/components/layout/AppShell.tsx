import { Fragment, useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Box, Container, useMediaQuery, useTheme } from '@mui/material';
import { Sidebar, SidebarContent } from './Sidebar';
import { TopBar } from './TopBar';
import { Breadcrumbs } from './Breadcrumbs';
import { DemoBanner } from '@/components/shared/DemoBanner';
import { SearchPalette } from '@/components/shared/SearchPalette';
import { StarterPrompt } from '@/components/StarterPrompt';
import { useCommandPalette } from '@/hooks/useCommandPalette';
import { useUiStore } from '@/stores/uiStore';
import { useConfigStore } from '@/stores/configStore';
import { PRESETS, type LayoutPresetConfig } from '@/theme/presets';
import { useGlobalShortcuts } from '@/shortcuts/useGlobalShortcuts';
import { GoShortcutHint, KeyboardShortcutsDialog } from '@/shortcuts/KeyboardShortcutsDialog';
import { enterpriseRail, useNavToggle } from './useNavToggle';

function useLayoutPresetConfig(): LayoutPresetConfig {
 const layoutConfig = useConfigStore((state) => state.config.layout);
 const presetName = layoutConfig.preset ?? 'enterprise';
 const base = PRESETS[presetName] ?? PRESETS.enterprise;

 if (presetName === 'custom') {
 return {
 ...base,
 ...(layoutConfig.sidebarWidth != null ? { sidebarWidth: layoutConfig.sidebarWidth } : {}),
 ...(layoutConfig.density != null ? { density: layoutConfig.density } : {}),
 ...(layoutConfig.fontScale != null ? { fontScale: layoutConfig.fontScale } : {}),
 };
 }

 return base;
}

export function AppShell() {
 const theme = useTheme();
 const isMobile = useMediaQuery(theme.breakpoints.down('md'));
 const sidebarOpen = useUiStore((state) => state.sidebarOpen);
 const sidebarPinned = useUiStore((state) => state.sidebarPinned);
 const setMobileNavOpen = useUiStore((state) => state.setMobileNavOpen);
 const layoutConfig = useConfigStore((state) => state.config.layout);
 const presetConfig = useLayoutPresetConfig();
 const [sidebarHovered, setSidebarHovered] = useState(false);
 // Bumped after a starter is applied so the open page re-reads its layout from storage.
 const [contentKey, setContentKey] = useState(0);
 const navigate = useNavigate();
 const { open: searchOpen, close: closeSearch, openPalette } = useCommandPalette();
 const toggleNav = useNavToggle();
 const { pathname } = useLocation();

 useGlobalShortcuts({ openSearch: openPalette, toggleNav });

 // The overlay drawer starts closed, closes after any navigation (sidebar, search,
 // shortcuts) and when the window crosses the md breakpoint.
 useEffect(() => {
 setMobileNavOpen(false);
 }, [pathname, isMobile, setMobileNavOpen]);

 const presetName = layoutConfig.preset ?? 'enterprise';
 const isEnterprise = presetName === 'enterprise';
 const isFloating = !isEnterprise && !isMobile;

 // Floating sidebar dimensions — matches portfolio aesthetic
 const FLOAT_GAP = 16;
 const FLOAT_RADIUS = 12;

 // Enterprise: the menu button / `[` pins the rail open; unpinned it expands on hover only.
 const rail = enterpriseRail(sidebarPinned, sidebarHovered, presetConfig);

 const getSidebarWidth = () => {
 if (isMobile) return 0;
 if (isEnterprise) return rail.railWidth;
 return sidebarOpen ? presetConfig.sidebarWidth : 0;
 };

 const sidebarWidth = getSidebarWidth();
 const showLabels = isMobile ? true : (isEnterprise ? rail.expanded : sidebarOpen);
 const collapsed = !showLabels;

 const handleNavigate = (path: string) => {
 navigate(path);
 };

 // Content offset: sidebar width + gap on left, gap on right/top/bottom
 const contentLeftOffset = isFloating ? sidebarWidth + FLOAT_GAP * 2 : 0;
 const contentRightOffset = isFloating ? FLOAT_GAP : 0;
 const contentTopOffset = isFloating ? FLOAT_GAP : 0;
 const contentBottomOffset = isFloating ? FLOAT_GAP : 0;

 return (
 <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
 {/* Desktop sidebar */}
 {!isMobile && (
 <Box
 sx={{
 ...(isFloating
 ? {
 position: 'fixed',
 top: FLOAT_GAP,
 left: FLOAT_GAP,
 bottom: FLOAT_GAP,
 borderRadius: `${FLOAT_RADIUS}px`,
 boxShadow:
 theme.palette.mode === 'dark'
 ? '0 4px 20px rgba(0,0,0,0.35), 0 0 0 1px rgba(255,255,255,0.04)'
 : '0 4px 20px rgba(0,0,0,0.06), 0 0 0 1px rgba(0,0,0,0.04)',
 }
 : {
 position: 'fixed',
 top: 0,
 left: 0,
 height: '100vh',
 borderRight: '1px solid',
 borderColor: 'divider',
 }),
 width: sidebarWidth,
 zIndex: theme.zIndex.drawer + 1,
 overflowY: 'auto',
 overflowX: 'hidden',
 transition: 'width 225ms cubic-bezier(0, 0, 0.2, 1)',
 bgcolor: 'background.paper',
 '&::-webkit-scrollbar': { width: 0 },
 scrollbarWidth: 'none',
 }}
 onMouseEnter={() => {
 if (isEnterprise) setSidebarHovered(true);
 }}
 onMouseLeave={() => {
 if (isEnterprise) setSidebarHovered(false);
 }}
 >
 <SidebarContent
 showLabels={showLabels}
 onNavigate={handleNavigate}
 collapsed={collapsed}
 />
 </Box>
 )}

 {/* Mobile sidebar */}
 {isMobile && <Sidebar />}

 {/* Main content — full-width background with uniform padding for floating mode */}
 <Box
 component="main"
 sx={{
 flexGrow: 1,
 display: 'flex',
 flexDirection: 'column',
 minWidth: 0,
 minHeight: '100vh',
 bgcolor: 'background.default',
 // Enterprise/flush: margin-left pushes content right
 // The rail expanding on hover overlays the content instead of pushing it;
 // a pinned rail pushes it by the expanded width so nothing is covered.
 ml: isMobile || isFloating ? 0 : `${isEnterprise ? rail.contentMargin : sidebarWidth}px`,
 // Floating: uniform padding creates clearance around all edges
 pl: isFloating ? `${contentLeftOffset}px` : 0,
 pr: isFloating ? `${contentRightOffset}px` : 0,
 pt: isFloating ? `${contentTopOffset}px` : 0,
 pb: isFloating ? `${contentBottomOffset}px` : 0,
 transition:
 'padding 225ms cubic-bezier(0, 0, 0.2, 1), margin-left 225ms cubic-bezier(0, 0, 0.2, 1)',
 }}
 >
 <TopBar onSearchClick={openPalette} />
 <DemoBanner />
 <Container
 maxWidth={isMobile ? false : presetConfig.containerMaxWidth}
 disableGutters={isMobile}
 sx={{
 py: isMobile ? 2 : 3,
 px: isMobile ? 2 : undefined,
 flexGrow: 1,
 width: '100%',
 }}
 >
 <Breadcrumbs />
 <Fragment key={contentKey}>
 <Outlet />
 </Fragment>
 </Container>
 </Box>

 <SearchPalette open={searchOpen} onClose={closeSearch} />
 <StarterPrompt onApplied={() => setContentKey((k) => k + 1)} />
 <KeyboardShortcutsDialog />
 <GoShortcutHint />
 </Box>
 );
}