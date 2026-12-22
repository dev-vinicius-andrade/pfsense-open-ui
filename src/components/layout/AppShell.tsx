import { Fragment, useEffect, useLayoutEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Box, Container, GlobalStyles, alpha, useMediaQuery, useTheme } from '@mui/material';
import { AppBackdrop } from '@/scenes/backdrop/AppBackdrop';
import { sceneRefOf } from '@/scenes/resolveScene';
import { useScene } from '@/scenes/useScene';
import { Sidebar, SidebarContent, type SidebarSide } from './Sidebar';
import { TopBar } from './TopBar';
import { TopNavBar } from './TopNavBar';
import { BottomDock } from './BottomDock';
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
import { DOCK_RESERVED_SPACE, MAIN_NAV_LABEL, navUsesSidebar, useNavPosition } from './navModel';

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

// Floating sidebar dimensions — matches portfolio aesthetic
const FLOAT_GAP = 16;
const FLOAT_RADIUS = 12;
const WIDTH_TRANSITION = '225ms cubic-bezier(0, 0, 0.2, 1)';

export function AppShell() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const sidebarOpen = useUiStore((state) => state.sidebarOpen);
  const sidebarPinned = useUiStore((state) => state.sidebarPinned);
  const setMobileNavOpen = useUiStore((state) => state.setMobileNavOpen);
  const layoutConfig = useConfigStore((state) => state.config.layout);
  const presetConfig = useLayoutPresetConfig();
  const navPosition = useNavPosition();
  const [sidebarHovered, setSidebarHovered] = useState(false);
  // Bumped after a starter is applied so the open page re-reads its layout from storage.
  const [contentKey, setContentKey] = useState(0);
  const navigate = useNavigate();
  const { open: searchOpen, close: closeSearch, openPalette } = useCommandPalette();
  const toggleNav = useNavToggle();
  const { pathname } = useLocation();

  useGlobalShortcuts({ openSearch: openPalette, toggleNav });

  // A backdrop scene paints behind the app: the page body and the shell's own fills turn see-through.
  // A user-defined scene that no longer exists counts as none.
  const backdropScene = useScene(layoutConfig.backdrop);
  const backdrop = backdropScene && sceneRefOf(backdropScene);
  const shellBg = backdrop ? 'transparent' : 'background.default';
  useLayoutEffect(() => {
    if (!backdrop) return;
    document.body.dataset.backdrop = backdrop;
    return () => {
      delete document.body.dataset.backdrop;
    };
  }, [backdrop]);

  // The overlay drawer starts closed, closes after any navigation (sidebar, search,
  // shortcuts) and when the window crosses the md breakpoint.
  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname, isMobile, setMobileNavOpen]);

  // Below md every position uses the overlay drawer; the configured position applies from md up.
  const desktopNav = isMobile ? null : navPosition;
  const hasSidebar = desktopNav !== null && navUsesSidebar(desktopNav);
  // `right` mirrors the side rail to the right edge; everything else about it stays the same.
  const side: SidebarSide = navPosition === 'right' ? 'right' : 'left';

  const presetName = layoutConfig.preset ?? 'enterprise';
  const isEnterprise = presetName === 'enterprise';
  const isFloating = hasSidebar && !isEnterprise;

  // Enterprise: the menu button / `[` pins the rail open; unpinned it expands on hover only.
  const rail = enterpriseRail(sidebarPinned, sidebarHovered, presetConfig);

  const getSidebarWidth = () => {
    if (!hasSidebar) return 0;
    if (isEnterprise) return rail.railWidth;
    return sidebarOpen ? presetConfig.sidebarWidth : 0;
  };

  const sidebarWidth = getSidebarWidth();
  const showLabels = isMobile ? true : (isEnterprise ? rail.expanded : sidebarOpen);
  const collapsed = !showLabels;

  const handleNavigate = (path: string) => {
    navigate(path);
  };

  // Content clearance on the sidebar's edge and on the opposite one.
  // Enterprise (flush rail): a margin. The rail expanding on hover overlays the content instead
  // of pushing it; a pinned rail pushes it by the expanded width so nothing is covered.
  // Floating: padding of the sidebar width plus a gap on both of its sides, and a gap elsewhere.
  const sidebarMargin = hasSidebar && isEnterprise ? rail.contentMargin : 0;
  const sidebarPadding = isFloating ? sidebarWidth + FLOAT_GAP * 2 : 0;
  const edgePadding = isFloating ? FLOAT_GAP : 0;
  const onLeft = side === 'left';
  // The bottom dock floats over the page: keep the end of the content clear of it.
  const bottomPadding = desktopNav === 'bottom' ? DOCK_RESERVED_SPACE : edgePadding;
  const edgeOffset = (gap: number) => (onLeft ? { left: gap } : { right: gap });

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: shellBg }}>
      {backdrop && (
        <GlobalStyles
          styles={{
            // The scene's fixed layer sits under the body: the body must not paint over it. The page canvas
            // keeps the theme background, so overscroll never shows white.
            html: { backgroundColor: theme.palette.background.default },
            'body[data-backdrop]': { backgroundColor: 'transparent' },
          }}
        />
      )}
      <AppBackdrop scene={backdropScene} />
      {/* Desktop sidebar (navPosition left or right) */}
      {hasSidebar && (
        <Box
          component="nav"
          aria-label={MAIN_NAV_LABEL}
          sx={{
            ...(isFloating
              ? {
                  position: 'fixed',
                  top: FLOAT_GAP,
                  ...edgeOffset(FLOAT_GAP),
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
                  ...edgeOffset(0),
                  height: '100vh',
                  ...(onLeft ? { borderRight: '1px solid' } : { borderLeft: '1px solid' }),
                  borderColor: 'divider',
                }),
            // Anchored to its edge, so the enterprise hover expansion grows towards the content.
            width: sidebarWidth,
            // On the right edge it stays under the panel inspector (fixed there at zIndex 1200
            // while customizing) and still above the sticky header (appBar).
            zIndex: onLeft ? theme.zIndex.drawer + 1 : theme.zIndex.drawer - 1,
            overflowY: 'auto',
            overflowX: 'hidden',
            transition: `width ${WIDTH_TRANSITION}`,
            // Floating over a backdrop, the scene shows faintly through it.
            bgcolor: backdrop && isFloating ? alpha(theme.palette.background.paper, 0.9) : 'background.paper',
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
            side={side}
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
          bgcolor: shellBg,
          ml: `${onLeft ? sidebarMargin : 0}px`,
          mr: `${onLeft ? 0 : sidebarMargin}px`,
          pl: `${onLeft && isFloating ? sidebarPadding : edgePadding}px`,
          pr: `${!onLeft && isFloating ? sidebarPadding : edgePadding}px`,
          pt: `${edgePadding}px`,
          pb: `${bottomPadding}px`,
          transition: `padding ${WIDTH_TRANSITION}, margin ${WIDTH_TRANSITION}`,
        }}
      >
        {desktopNav === 'top' ? (
          // The navigation strip sticks under the header, together with it.
          <Box sx={{ position: 'sticky', top: 0, zIndex: theme.zIndex.appBar }}>
            <TopBar onSearchClick={openPalette} />
            <TopNavBar />
          </Box>
        ) : (
          <TopBar onSearchClick={openPalette} />
        )}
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

      {desktopNav === 'bottom' && <BottomDock />}

      <SearchPalette open={searchOpen} onClose={closeSearch} />
      <StarterPrompt onApplied={() => setContentKey((k) => k + 1)} />
      <KeyboardShortcutsDialog />
      <GoShortcutHint />
    </Box>
  );
}
