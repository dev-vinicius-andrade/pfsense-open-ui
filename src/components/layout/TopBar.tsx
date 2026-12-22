import { AppBar, Toolbar, IconButton, Button, Tooltip, Typography, Box, Menu, MenuItem, useMediaQuery, useTheme } from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import AccountCircleIcon from '@mui/icons-material/AccountCircle';
import Brightness4Icon from '@mui/icons-material/Brightness4';
import Brightness7Icon from '@mui/icons-material/Brightness7';
import CodeIcon from '@mui/icons-material/Code';
import SearchIcon from '@mui/icons-material/Search';
import EditIcon from '@mui/icons-material/Edit';
import CheckIcon from '@mui/icons-material/Check';
import KeyboardIcon from '@mui/icons-material/Keyboard';
import SecurityIcon from '@mui/icons-material/Security';
import { useState, lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUiStore } from '@/stores/uiStore';
import { useConfigStore } from '@/stores/configStore';
import { resolveHeaderTitle } from '@/scenes/loginText';
import { useAuth } from '@/auth/useAuth';
import { HealthChip } from '@/health/HealthChip';
import { useShortcutsStore } from '@/shortcuts/shortcutsStore';
import { useCanEditLayout } from './useCanEditLayout';
import { useNavToggle } from './useNavToggle';
import { navUsesSidebar, useNavPosition } from './navModel';

const TerminalFloatingPanel = lazy(() =>
 import('@/components/terminal/TerminalFloatingPanel').then((m) => ({ default: m.TerminalFloatingPanel })),
);

const TERMINAL_PRIVILEGE = 'page-diagnostics-command-prompt';

interface TopBarProps {
  onSearchClick?: () => void;
}

export function TopBar({ onSearchClick }: TopBarProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const isTablet = useMediaQuery(theme.breakpoints.between('sm', 'md'));
  const isPhone = useMediaQuery(theme.breakpoints.down('sm'));
  const { floatingTerminalOpen, toggleFloatingTerminal, layoutEditMode, toggleLayoutEditMode } = useUiStore();
  const toggleNav = useNavToggle();
  // The saved theme mode (what ThemedApp renders) is the one to flip; 'auto' follows the system until the first click.
  const configMode = useConfigStore((s) => s.config.theme.mode);
  const updateTheme = useConfigStore((s) => s.updateTheme);
  const shownMode = configMode === 'auto' ? (theme.palette.mode === 'dark' ? 'dark' : 'light') : configMode;
  // With the desktop nav in a top bar or bottom dock there is no sidebar to toggle: show the logo instead.
  const navPosition = useNavPosition();
  const hasNavToggle = isMobile || navUsesSidebar(navPosition);
  const openShortcuts = useShortcutsStore((s) => s.setDialogOpen);
  const { user, logout } = useAuth();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const canEditLayout = useCanEditLayout();
  const brandName = useConfigStore((s) => s.config.brand?.name);

  const isMac = typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/.test(navigator.platform);
  const shortcutHint = isMac ? '⌘K' : 'Ctrl+K';

  const hasTerminalPrivilege = user?.privileges.includes(TERMINAL_PRIVILEGE) ?? false;

  const handleUserMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleUserMenuClose = () => {
    setAnchorEl(null);
  };

  const navigate = useNavigate();
  const goTo = (path: string) => {
    handleUserMenuClose();
    void navigate(path);
  };

  const handleLogout = async () => {
    handleUserMenuClose();
    await logout();
  };

  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={{
        bgcolor: 'background.default',
        color: 'text.primary',
        borderBottom: '1px solid',
        borderColor: 'divider',
      }}
    >
      {/* Touch widths: every header icon button is at least a 40px square (density can shrink them). */}
      <Toolbar sx={{ [theme.breakpoints.down('md')]: { '& .MuiIconButton-root': { minWidth: 40, minHeight: 40 } } }}>
        {hasNavToggle ? (
          <IconButton
            edge="start"
            color="inherit"
            aria-label="toggle sidebar"
            onClick={toggleNav}
            sx={{ mr: 2 }}
          >
            <MenuIcon />
          </IconButton>
        ) : (
          <SecurityIcon color="primary" aria-hidden sx={{ mr: 1.5 }} />
        )}

        <Typography variant="h6" noWrap component="div" sx={{ flexGrow: 1 }}>
          {resolveHeaderTitle(brandName, import.meta.env.VITE_APP_TITLE)}
        </Typography>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <HealthChip />

          <Box sx={{ display: 'flex', alignItems: 'center', mr: 0.5 }}>
            <IconButton
              color="inherit"
              aria-label="search"
              onClick={onSearchClick}
              title={`Search (${shortcutHint})`}
            >
              <SearchIcon />
            </IconButton>
            {/* Keyboard shortcut hint: hidden on mobile/tablet */}
            {!isMobile && !isTablet && (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ ml: 0.5, fontFamily: 'monospace', opacity: 0.7 }}
              >
                {shortcutHint}
              </Typography>
            )}
          </Box>

          {canEditLayout && isMobile && (
            <Tooltip title={layoutEditMode ? 'Done customizing' : 'Customize this page'}>
              <IconButton
                color={layoutEditMode ? 'primary' : 'inherit'}
                aria-label={layoutEditMode ? 'done customizing page layout' : 'customize page layout'}
                onClick={toggleLayoutEditMode}
              >
                {layoutEditMode ? <CheckIcon /> : <EditIcon />}
              </IconButton>
            </Tooltip>
          )}

          {canEditLayout && !isMobile && (
            <Button
              size="small"
              color={layoutEditMode ? 'primary' : 'inherit'}
              variant={layoutEditMode ? 'contained' : 'outlined'}
              startIcon={layoutEditMode ? <CheckIcon /> : <EditIcon />}
              aria-label={layoutEditMode ? 'done customizing page layout' : 'customize page layout'}
              onClick={toggleLayoutEditMode}
              sx={{ paddingInline: 1.5, whiteSpace: 'nowrap' }}
            >
              {layoutEditMode ? 'Done' : 'Customize'}
            </Button>
          )}

          {/* Terminal toggle: hidden on mobile */}
          {!isMobile && hasTerminalPrivilege && (
            <IconButton
              color={floatingTerminalOpen ? 'primary' : 'inherit'}
              aria-label="toggle floating terminal"
              onClick={toggleFloatingTerminal}
              title="Toggle Terminal"
            >
              <CodeIcon />
            </IconButton>
          )}

          {/* Phones rarely have a keyboard and the header is already full there. */}
          {!isPhone && (
            <Tooltip title="Keyboard shortcuts (?)">
              <IconButton color="inherit" aria-label="keyboard shortcuts" onClick={() => openShortcuts(true)}>
                <KeyboardIcon />
              </IconButton>
            </Tooltip>
          )}

          <IconButton
            color="inherit"
            aria-label="toggle theme"
            onClick={() => updateTheme({ mode: shownMode === 'light' ? 'dark' : 'light' })}
          >
            {shownMode === 'light' ? <Brightness4Icon /> : <Brightness7Icon />}
          </IconButton>

          <IconButton
            color="inherit"
            aria-label="user menu"
            onClick={handleUserMenuOpen}
          >
            <AccountCircleIcon />
          </IconButton>

          <Menu
            anchorEl={anchorEl}
            open={Boolean(anchorEl)}
            onClose={handleUserMenuClose}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          >
            <MenuItem disabled>
              <Typography variant="body2">{user?.username ?? 'Unknown'}</Typography>
            </MenuItem>
            <MenuItem onClick={() => goTo('/ui-preferences')}>UI preferences</MenuItem>
            <MenuItem onClick={() => goTo('/ui-preferences?tab=branding')}>Customise sign-in screen</MenuItem>
            <MenuItem onClick={handleLogout}>Logout</MenuItem>
          </Menu>
        </Box>
      </Toolbar>

      {hasTerminalPrivilege && (
        <Suspense fallback={null}>
          <TerminalFloatingPanel
            open={floatingTerminalOpen}
            onClose={() => useUiStore.getState().setFloatingTerminalOpen(false)}
          />
        </Suspense>
      )}
    </AppBar>
  );
}