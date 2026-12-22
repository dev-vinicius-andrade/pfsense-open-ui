import { Link as RouterLink, useLocation } from 'react-router-dom';
import { Box, ButtonBase, Divider, Tooltip, alpha, useTheme, type SxProps, type Theme } from '@mui/material';
import FolderSpecialIcon from '@mui/icons-material/FolderSpecial';
import {
  DOCK_GAP,
  DOCK_HEIGHT,
  DOCK_PADDING,
  MAIN_NAV_LABEL,
  dockRadius,
  isNavPathActive,
  useCustomSidebarItems,
  useFavoriteNavItems,
  useResolvedNavItems,
  type NavLinkItem,
} from './navModel';
import { NavIcon } from './NavIcon';
import { thinHorizontalScrollbarSx } from './navStyles';
import { MyPagesMenu, type MyPagesTriggerProps } from './MyPagesMenu';

const BUTTON_SIZE = DOCK_HEIGHT - DOCK_PADDING * 2;

/** Shared look of a dock button: a square icon button, filled with the primary colour when current. */
function dockButtonSx(active: boolean, radius: number): SxProps<Theme> {
  return {
    flexShrink: 0,
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: `${radius}px`,
    color: active ? 'primary.contrastText' : 'text.secondary',
    bgcolor: active ? 'primary.main' : 'transparent',
    transition: 'background-color 150ms ease, color 150ms ease',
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

function DockLink({ item, active, radius }: { item: NavLinkItem; active: boolean; radius: number }) {
  return (
    <Tooltip title={item.label} placement="top" arrow>
      <ButtonBase
        component={RouterLink}
        to={item.path}
        aria-label={item.label}
        aria-current={active ? 'page' : undefined}
        sx={dockButtonSx(active, radius)}
      >
        <NavIcon iconKey={item.iconKey} aria-hidden />
      </ButtonBase>
    </Tooltip>
  );
}

function MyPagesDockButton({ active, radius, ...triggerProps }: MyPagesTriggerProps & { active: boolean; radius: number }) {
  return (
    <Tooltip title="My pages" placement="top" arrow>
      <ButtonBase {...triggerProps} aria-label="My pages" sx={dockButtonSx(active, radius)}>
        <FolderSpecialIcon aria-hidden />
      </ButtonBase>
    </Tooltip>
  );
}

const DockDivider = () => <Divider orientation="vertical" flexItem sx={{ mx: 0.5, my: 1.5 }} />;

/**
 * Desktop navigation as a floating dock centred at the bottom of the viewport (navPosition
 * `bottom`): favorites, the main sections, pinned pages and the "My pages" menu as icon buttons,
 * labelled by tooltips. The shell reserves DOCK_RESERVED_SPACE below the content for it.
 */
export function BottomDock() {
  const theme = useTheme();
  const { pathname } = useLocation();
  const favorites = useFavoriteNavItems();
  const items = useResolvedNavItems();
  const pinned = useCustomSidebarItems();
  const outerRadius = dockRadius(theme.shape.borderRadius);
  // Concentric corners: the buttons' radius is the dock's minus the padding around them.
  const innerRadius = Math.max(outerRadius - DOCK_PADDING, 0);
  const shadow =
    theme.palette.mode === 'dark'
      ? '0 10px 30px rgba(0,0,0,0.5), 0 2px 8px rgba(0,0,0,0.35)'
      : '0 10px 30px rgba(15,23,42,0.14), 0 2px 8px rgba(15,23,42,0.08)';

  const renderGroup = (label: string, group: NavLinkItem[], keyPrefix: string) => (
    <Box
      component="ul"
      aria-label={label}
      sx={{ display: 'flex', alignItems: 'center', gap: 0.5, m: 0, p: 0, listStyle: 'none', flexShrink: 0 }}
    >
      {group.map((item) => (
        <li key={`${keyPrefix}-${item.id}`} style={{ display: 'flex' }}>
          <DockLink item={item} active={isNavPathActive(pathname, item.path)} radius={innerRadius} />
        </li>
      ))}
    </Box>
  );

  return (
    <Box
      component="nav"
      aria-label={MAIN_NAV_LABEL}
      sx={{
        position: 'fixed',
        left: '50%',
        bottom: DOCK_GAP,
        transform: 'translateX(-50%)',
        zIndex: theme.zIndex.appBar,
        // A fixed box at left: 50% would otherwise shrink to half the viewport.
        width: 'max-content',
        maxWidth: `calc(100vw - ${DOCK_GAP * 2}px)`,
        height: DOCK_HEIGHT,
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        gap: 0.5,
        px: `${DOCK_PADDING}px`,
        bgcolor: 'background.paper',
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: `${outerRadius}px`,
        boxShadow: shadow,
        overflowX: 'auto',
        overflowY: 'hidden',
        // Only reached with many favorites or pinned pages: scroll sideways, never hide entries.
        ...thinHorizontalScrollbarSx,
      }}
    >
      {favorites.length > 0 && (
        <>
          {renderGroup('Favorites', favorites, 'fav')}
          <DockDivider />
        </>
      )}
      {renderGroup('Sections', items, 'nav')}
      <DockDivider />
      {pinned.length > 0 && renderGroup('Pinned pages', pinned, 'pin')}
      <MyPagesMenu
        placement="above"
        renderTrigger={(props, active) => <MyPagesDockButton {...props} active={active} radius={innerRadius} />}
      />
    </Box>
  );
}
