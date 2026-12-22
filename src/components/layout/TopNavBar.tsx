import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import { Box, ButtonBase, Divider, alpha, type SxProps, type Theme } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import FolderSpecialIcon from '@mui/icons-material/FolderSpecial';
import {
  MAIN_NAV_LABEL,
  isNavPathActive,
  useCustomSidebarItems,
  useFavoriteNavItems,
  useResolvedNavItems,
  type NavLinkItem,
} from './navModel';
import { NavIcon } from './NavIcon';
import { thinHorizontalScrollbarSx } from './navStyles';
import { MyPagesMenu, type MyPagesTriggerProps } from './MyPagesMenu';

/** Shared look of a top-bar entry: icon + label, filled with the primary colour when current. */
function tabSx(active: boolean): SxProps<Theme> {
  return {
    flexShrink: 0,
    display: 'inline-flex',
    alignItems: 'center',
    gap: 1,
    height: 36,
    px: 1.5,
    borderRadius: 2,
    fontSize: 14,
    fontWeight: active ? 600 : 500,
    lineHeight: 1,
    whiteSpace: 'nowrap',
    color: active ? 'primary.contrastText' : 'text.secondary',
    bgcolor: active ? 'primary.main' : 'transparent',
    transition: 'background-color 150ms ease, color 150ms ease',
    '& .MuiSvgIcon-root': { fontSize: 20 },
    '&:hover': {
      bgcolor: (theme) =>
        active
          ? theme.palette.primary.dark
          : alpha(theme.palette.text.primary, theme.palette.mode === 'dark' ? 0.12 : 0.08),
      color: active ? 'primary.contrastText' : 'text.primary',
    },
    '&.Mui-focusVisible, &:focus-visible': {
      outline: '2px solid',
      outlineColor: 'primary.main',
      outlineOffset: '2px',
    },
  };
}

function TopNavLink({ item, active }: { item: NavLinkItem; active: boolean }) {
  return (
    <ButtonBase
      component={RouterLink}
      to={item.path}
      aria-current={active ? 'page' : undefined}
      sx={tabSx(active)}
    >
      <NavIcon iconKey={item.iconKey} aria-hidden />
      {item.label}
    </ButtonBase>
  );
}

/** A labelled run of entries; groups are separated by a thin divider. */
function NavGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box
      component="ul"
      aria-label={label}
      sx={{ display: 'flex', alignItems: 'center', gap: 0.5, m: 0, p: 0, listStyle: 'none', flexShrink: 0 }}
    >
      {children}
    </Box>
  );
}

const GroupDivider = () => <Divider orientation="vertical" flexItem sx={{ mx: 1, my: 1 }} />;

function MyPagesTab({ active, ...triggerProps }: MyPagesTriggerProps & { active: boolean }) {
  return (
    <ButtonBase {...triggerProps} sx={tabSx(active)}>
      <FolderSpecialIcon aria-hidden />
      My pages
      <ExpandMoreIcon aria-hidden sx={{ ml: -0.5 }} />
    </ButtonBase>
  );
}

/**
 * Desktop navigation as a horizontal strip under the header (navPosition `top`): favorites,
 * the main sections, then pinned pages and the "My pages" menu. It never wraps or hides entries;
 * when they do not fit, the strip scrolls sideways.
 */
export function TopNavBar() {
  const { pathname } = useLocation();
  const favorites = useFavoriteNavItems();
  const items = useResolvedNavItems();
  const pinned = useCustomSidebarItems();
  const scrollerRef = useRef<HTMLDivElement>(null);

  // Keep the current entry in view when it sits beyond the visible part of the strip.
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const current = scroller?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!scroller || !current) return;
    const start = current.offsetLeft;
    const end = start + current.offsetWidth;
    if (start < scroller.scrollLeft) scroller.scrollLeft = Math.max(start - 16, 0);
    else if (end > scroller.scrollLeft + scroller.clientWidth) scroller.scrollLeft = end - scroller.clientWidth + 16;
  }, [pathname]);

  const renderGroup = (label: string, group: NavLinkItem[], keyPrefix: string) => (
    <NavGroup label={label}>
      {group.map((item) => (
        <li key={`${keyPrefix}-${item.id}`}>
          <TopNavLink item={item} active={isNavPathActive(pathname, item.path)} />
        </li>
      ))}
    </NavGroup>
  );

  return (
    <Box
      component="nav"
      aria-label={MAIN_NAV_LABEL}
      sx={{ bgcolor: 'background.default', borderBottom: '1px solid', borderColor: 'divider' }}
    >
      <Box
        ref={scrollerRef}
        sx={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          minHeight: 52,
          // The first entry's icon lines up with the header's 24px gutter.
          px: 1.5,
          py: 0.75,
          overflowX: 'auto',
          overflowY: 'hidden',
          ...thinHorizontalScrollbarSx,
        }}
      >
        {favorites.length > 0 && (
          <>
            {renderGroup('Favorites', favorites, 'fav')}
            <GroupDivider />
          </>
        )}
        {renderGroup('Sections', items, 'nav')}
        <GroupDivider />
        {pinned.length > 0 && renderGroup('Pinned pages', pinned, 'pin')}
        <Box sx={{ flexShrink: 0, ml: pinned.length > 0 ? 0.5 : 0 }}>
          <MyPagesMenu
            placement="below"
            renderTrigger={(props, active) => <MyPagesTab {...props} active={active} />}
          />
        </Box>
      </Box>
    </Box>
  );
}
