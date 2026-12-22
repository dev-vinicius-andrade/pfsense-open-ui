import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
  Box,
  Divider,
  IconButton,
  Tooltip,
  Button,
  useMediaQuery,
  useTheme,
  alpha,
} from '@mui/material';
import MenuOpenIcon from '@mui/icons-material/MenuOpen';
import SecurityIcon from '@mui/icons-material/Security';
import DashboardIcon from '@mui/icons-material/Dashboard';
import AddIcon from '@mui/icons-material/Add';
import { useUiStore } from '@/stores/uiStore';
import { useConfigStore } from '@/stores/configStore';
import { DEFAULT_NAV_ITEMS } from './navConfig';
import { getIcon } from './iconRegistry';
import { getPageById } from './pageRegistry';
import { NewPageDialog } from '@/pages/custom/NewPageDialog';
import { customPagePath } from '@/pages/custom/customPageRoutes';
import type { CustomPage } from '@/config/schema';

/** Stable module-level fallback so the store selector never allocates per render. */
const EMPTY_CUSTOM_PAGES: CustomPage[] = [];

export const DRAWER_WIDTH = 260;

/**
 * Collapsed icon rail: centre every item on the rail's axis, whatever the rail width
 * (preset, density or custom sidebar width). Expanded mode keeps its own layout.
 */
function railListSx(collapsed: boolean) {
  return collapsed
    ? { display: 'flex', flexDirection: 'column', alignItems: 'center', px: 0 } as const
    : {};
}

/**
 * Resolve nav items with config overrides applied.
 * Returns items in configured order, with hidden items removed,
 * and custom labels/icons applied.
 */
function useResolvedNavItems() {
  const menuConfig = useConfigStore((state) => state.config.menu);

  return useMemo(() => {
    const hiddenSet = new Set(menuConfig.hidden ?? []);
    const orderArray = menuConfig.order ?? [];
    const customLabels = menuConfig.customLabels ?? {};
    const customIcons = menuConfig.customIcons ?? {};

    // Apply overrides to each default item
    const overriddenItems = DEFAULT_NAV_ITEMS.map((item) => ({
      ...item,
      label: customLabels[item.id] ?? item.label,
      iconKey: customIcons[item.id] ?? item.icon,
    }));

    // Filter out hidden items
    const visibleItems = overriddenItems.filter((item) => !hiddenSet.has(item.id));

    // Sort by configured order; items not in order array appear at end in default order
    if (orderArray.length > 0) {
      const orderIndex = new Map(orderArray.map((id, index) => [id, index]));
      visibleItems.sort((a, b) => {
        const aIndex = orderIndex.get(a.id);
        const bIndex = orderIndex.get(b.id);
        if (aIndex !== undefined && bIndex !== undefined) return aIndex - bIndex;
        if (aIndex !== undefined) return -1;
        if (bIndex !== undefined) return 1;
        return 0;
      });
    }

    return visibleItems;
  }, [menuConfig]);
}

/**
 * Resolve favorite nav items from config.
 * Supports both top-level nav items and sub-pages from PAGE_REGISTRY.
 * Invalid IDs are silently ignored.
 */
function useFavoriteNavItems() {
  const menuConfig = useConfigStore((state) => state.config.menu);
  const resolvedItems = useResolvedNavItems();

  return useMemo(() => {
    const favoriteIds = menuConfig.favorites ?? [];
    if (favoriteIds.length === 0) return [];

    const allItemsMap = new Map(
      DEFAULT_NAV_ITEMS.map((item) => [
        item.id,
        {
          ...item,
          label: menuConfig.customLabels?.[item.id] ?? item.label,
          iconKey: menuConfig.customIcons?.[item.id] ?? item.icon,
        },
      ]),
    );

    const resolvedMap = new Map(resolvedItems.map((item) => [item.id, item]));

    const favorites: Array<{ id: string; label: string; path: string; iconKey: string }> = [];
    for (const id of favoriteIds) {
      const resolved = resolvedMap.get(id);
      if (resolved) {
        favorites.push(resolved);
        continue;
      }
      const allItem = allItemsMap.get(id);
      if (allItem) {
        favorites.push(allItem);
        continue;
      }
      // Check PAGE_REGISTRY for sub-pages
      const pageEntry = getPageById(id);
      if (pageEntry) {
        favorites.push({
          id: pageEntry.id,
          label: menuConfig.customLabels?.[pageEntry.id] ?? pageEntry.label,
          path: pageEntry.path,
          iconKey: menuConfig.customIcons?.[pageEntry.id] ?? pageEntry.icon,
        });
      }
    }

    return favorites;
  }, [menuConfig, resolvedItems]);
}

/**
 * Resolve custom pinned sidebar items from config.menu.customItems.
 * Each item references a PAGE_REGISTRY entry with optional label/icon overrides.
 */
function useCustomSidebarItems() {
  const menuConfig = useConfigStore((state) => state.config.menu);

  return useMemo(() => {
    const customItems = menuConfig.customItems ?? [];
    if (customItems.length === 0) return [];

    const result: Array<{ id: string; label: string; path: string; iconKey: string }> = [];
    for (const item of customItems) {
      const pageEntry = getPageById(item.id);
      if (!pageEntry) continue;
      result.push({
        id: pageEntry.id,
        label: item.label ?? pageEntry.label,
        path: pageEntry.path,
        iconKey: item.icon ?? pageEntry.icon,
      });
    }

    return result;
  }, [menuConfig]);
}

interface NavEntryProps {
  label: string;
  iconKey: string;
  isActive: boolean;
  onClick: () => void;
  collapsed?: boolean;
}

function NavEntry({ label, iconKey, isActive, onClick, collapsed }: NavEntryProps) {
  const IconComponent = getIcon(iconKey, DashboardIcon);
  // Expanded: long (custom) labels are cut with an ellipsis; show the full label on hover/focus.
  const [labelCut, setLabelCut] = useState(false);
  const measureLabel = (event: React.SyntheticEvent<HTMLElement>) => {
    if (collapsed) return;
    const text = event.currentTarget.querySelector<HTMLElement>('[data-nav-label]');
    setLabelCut(!!text && text.scrollWidth > text.clientWidth);
  };

  const button = (
    <ListItemButton
      selected={isActive}
      onClick={onClick}
      onMouseEnter={measureLabel}
      onFocus={measureLabel}
      sx={{
        borderRadius: 2,
        mb: 0.5,
        px: collapsed ? 0 : 1.5,
        py: collapsed ? 0 : 1.25,
        minHeight: collapsed ? 40 : 40,
        minWidth: collapsed ? 40 : undefined,
        width: collapsed ? 40 : undefined,
        justifyContent: collapsed ? 'center' : 'initial',
        borderLeft: isActive ? '4px solid' : '4px solid transparent',
        borderColor: isActive ? 'primary.main' : 'transparent',
        // Rail: a matching transparent right border keeps the icon centred in the 40px button.
        ...(collapsed ? { borderRight: '4px solid transparent', borderRightColor: 'transparent' } : {}),
        transition: 'background-color 150ms ease, transform 150ms ease, color 150ms ease, border-color 150ms ease, box-shadow 150ms ease',
        '&:hover': {
          // action.hover (4% on light themes) was nearly invisible against the paper.
          backgroundColor: (theme) =>
            alpha(theme.palette.text.primary, theme.palette.mode === 'dark' ? 0.12 : 0.08),
          transform: collapsed ? 'none' : 'scale(1.01)',
        },
        '&.Mui-selected': {
          backgroundColor: 'primary.main',
          color: 'primary.contrastText',
          boxShadow: (theme) =>
            `inset 0 0 0 1px ${theme.palette.primary.light}`,
          '&:hover': {
            backgroundColor: 'primary.dark',
          },
          '& .MuiListItemIcon-root': {
            color: 'primary.contrastText',
          },
          '& .MuiListItemText-primary': {
            fontWeight: 600,
          },
        },
        '&:focus-visible': {
          outline: '2px solid',
          outlineColor: 'primary.main',
          outlineOffset: '2px',
        },
      }}
    >
      <ListItemIcon
        sx={{
          minWidth: collapsed ? 'auto' : 32,
          mr: collapsed ? 0 : 1.5,
          justifyContent: 'center',
          color: isActive ? 'primary.contrastText' : 'text.secondary',
          transition: 'color 150ms ease',
        }}
      >
        <IconComponent fontSize="small" />
      </ListItemIcon>
      {!collapsed && (
        <ListItemText
          primary={
            <Typography
              component="span"
              data-nav-label
              sx={{
                fontSize: 14,
                fontWeight: isActive ? 600 : 500,
                lineHeight: 1.4,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                display: 'block',
              }}
            >
              {label}
            </Typography>
          }
        />
      )}
    </ListItemButton>
  );

  return (
    <Tooltip title={collapsed || labelCut ? label : ''} placement="right" arrow>
      {button}
    </Tooltip>
  );
}

interface SectionLabelProps {
  children: React.ReactNode;
  visible: boolean;
}

function SectionLabel({ children, visible }: SectionLabelProps) {
  if (!visible) return null;
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        px: 2,
        mt: 2,
        mb: 1,
      }}
    >
      <Box
        sx={{
          width: 2,
          height: 12,
          borderRadius: 1,
          backgroundColor: 'primary.main',
          flexShrink: 0,
        }}
      />
      <Typography
        variant="caption"
        sx={{
          fontSize: '0.7rem',
          fontWeight: 700,
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
          // Full text.secondary: the old 0.7 opacity fell below 4.5:1 on light themes.
          color: 'text.secondary',
          lineHeight: 1,
        }}
      >
        {children}
      </Typography>
    </Box>
  );
}

/**
 * SidebarContent renders the actual navigation content.
 * Used directly in AppShell for desktop (no Drawer wrapper)
 * and inside a Drawer for mobile overlay.
 */
/** User-created pages section with "New page" button and list of custom pages. */
function MyPagesSection({ showLabels, onNavigate, collapsed }: {
 showLabels: boolean;
 onNavigate: (path: string) => void;
 collapsed: boolean;
}) {
 const [dialogOpen, setDialogOpen] = useState(false);
 const customPages = useConfigStore((s) => s.config.customPages ?? EMPTY_CUSTOM_PAGES);
 const location = useLocation();

 return (
 <>
 <Box sx={{ px: collapsed ? 0 : 1, py: 0.5 }}>
 <SectionLabel visible={showLabels}>My Pages</SectionLabel>
 {customPages.length > 0 && (
 <List sx={{ py: 0.5, ...railListSx(collapsed) }}>
 {customPages.map((page) => {
 const path = customPagePath(page);
 return (
 <NavEntry
 key={`mypage-${page.id}`}
 label={page.title}
 iconKey={page.icon}
 isActive={location.pathname === path}
 onClick={() => onNavigate(path)}
 collapsed={collapsed}
 />
 );
 })}
 </List>
 )}
 {showLabels && (
 <Button
 size="small"
 startIcon={<AddIcon />}
 onClick={() => setDialogOpen(true)}
 sx={{ mt: 0.5, ml: 1, minHeight: { xs: 40, md: 'auto' } }}
 >
 New page
 </Button>
 )}
 {!showLabels && !collapsed && (
 <Tooltip title="New page">
 <IconButton size="small" onClick={() => setDialogOpen(true)} sx={{ ml: 1 }}>
 <AddIcon fontSize="small" />
 </IconButton>
 </Tooltip>
 )}
 </Box>
 <Divider sx={{ my: 1 }} />
 <NewPageDialog open={dialogOpen} onClose={() => setDialogOpen(false)} onSaved={() => setDialogOpen(false)} />
 </>
 );
}

export function SidebarContent({ showLabels, onNavigate, collapsed }: {
  showLabels: boolean;
  onNavigate: (path: string) => void;
  collapsed: boolean;
}) {
  const location = useLocation();

  const resolvedNavItems = useResolvedNavItems();
  const favoriteItems = useFavoriteNavItems();
  const customItems = useCustomSidebarItems();

  return (
    <>
      <Toolbar
        sx={{
          justifyContent: collapsed ? 'center' : 'space-between',
          minHeight: 56,
          pb: 1,
          // Rail: centre the logo on the same axis as the nav icons
          ...(collapsed ? { px: 0, '@media (min-width: 600px)': { px: 0 } } : {}),
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
          <SecurityIcon color="primary" />
          {showLabels && (
            <Typography variant="h6" noWrap sx={{ fontWeight: 700 }}>
              pfSense UI
            </Typography>
          )}
        </Box>
      </Toolbar>
      <Divider />

      {/* Favorites section */}
      {favoriteItems.length > 0 && (
        <>
          <SectionLabel visible={showLabels}>Favorites</SectionLabel>
          <List sx={{ px: 1, py: 0.5, ...railListSx(collapsed) }}>
            {favoriteItems.map((item) => (
              <NavEntry
                key={`fav-${item.id}`}
                label={item.label}
                iconKey={item.iconKey}
                isActive={location.pathname.startsWith(item.path)}
                onClick={() => onNavigate(item.path)}
                collapsed={collapsed}
              />
            ))}
          </List>
          <Divider sx={{ my: 1 }} />
        </>
      )}

      {/* Custom pinned pages section */}
      {customItems.length > 0 && (
        <>
          <SectionLabel visible={showLabels}>Pinned Pages</SectionLabel>
          <List sx={{ px: 1, py: 0.5, ...railListSx(collapsed) }}>
            {customItems.map((item) => (
              <NavEntry
                key={`custom-${item.id}`}
                label={item.label}
                iconKey={item.iconKey}
                isActive={location.pathname.startsWith(item.path)}
                onClick={() => onNavigate(item.path)}
                collapsed={collapsed}
              />
            ))}
          </List>
          <Divider sx={{ my: 1 }} />
        </>
      )}

      {/* User-created pages section */}
      <MyPagesSection showLabels={showLabels} onNavigate={onNavigate} collapsed={collapsed} />

      {/* Main navigation */}
      <SectionLabel visible={showLabels}>Navigation</SectionLabel>
      <List sx={{ px: 1, ...railListSx(collapsed) }}>
        {resolvedNavItems.map((item) => (
          <NavEntry
            key={item.id}
            label={item.label}
            iconKey={item.iconKey}
            isActive={location.pathname.startsWith(item.path)}
            onClick={() => onNavigate(item.path)}
            collapsed={collapsed}
          />
        ))}
      </List>
    </>
  );
}

/**
 * Sidebar component.
 * On desktop: renders nothing (AppShell uses SidebarContent directly).
 * On mobile: renders a temporary Drawer overlay.
 */
export function Sidebar() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const open = useUiStore((state) => state.mobileNavOpen);
  const setOpen = useUiStore((state) => state.setMobileNavOpen);
  const navigate = useNavigate();

  if (!isMobile) {
    // Desktop: AppShell handles rendering via SidebarContent directly
    return null;
  }

  const close = () => setOpen(false);
  // Mobile: temporary overlay drawer
  const handleNavigate = (path: string) => {
    navigate(path);
    close();
  };

  return (
    <Drawer
      variant="temporary"
      open={open}
      onClose={close}
      ModalProps={{ keepMounted: true }}
      sx={{
        '& .MuiDrawer-paper': {
          width: Math.min(DRAWER_WIDTH, window.innerWidth * 0.85),
          maxWidth: '85vw',
          boxSizing: 'border-box',
        },
      }}
    >
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', p: 0.5 }}>
        <IconButton onClick={close} aria-label="close sidebar" sx={{ width: 44, height: 44 }}>
          <MenuOpenIcon />
        </IconButton>
      </Box>
      <SidebarContent showLabels={true} onNavigate={handleNavigate} collapsed={false} />
    </Drawer>
  );
}