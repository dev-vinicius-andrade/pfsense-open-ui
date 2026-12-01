import type { Components, Theme } from '@mui/material/styles';
import type { ResolvedPanelStyle } from './theme';

type ThemeWithPanelDefaults = Theme & { panelDefaults?: ResolvedPanelStyle };

export const components: Components<Theme> = {
  MuiButton: {
    styleOverrides: {
      root: {
        borderRadius: 6,
        paddingInline: 20,
      },
    },
    defaultProps: {
      disableElevation: true,
    },
  },
  MuiCard: {
    styleOverrides: {
      root: ({ theme }) => {
        const t = theme as ThemeWithPanelDefaults;
        const pd = t.panelDefaults;
        return {
          borderRadius: pd?.borderRadius ?? 12,
          padding: pd?.padding ?? undefined,
          opacity: pd?.opacity ?? 1,
          letterSpacing: pd?.letterSpacing ?? undefined,
          fontSize: pd?.fontSize ?? undefined,
          border: '1px solid',
          borderColor: theme.palette.divider,
          backgroundImage: 'none',
          boxShadow: theme.shadows[pd?.elevation ?? 2] ?? theme.shadows[2],
          transition: 'box-shadow 0.2s ease, border-color 0.2s ease',
        };
      },
    },
    defaultProps: {
      variant: 'outlined',
    },
  },
  MuiTextField: {
    defaultProps: {
      size: 'small',
      variant: 'outlined',
    },
  },
  MuiAppBar: {
    defaultProps: {
      elevation: 0,
    },
    styleOverrides: {
      root: {
        borderBottom: '1px solid',
        borderColor: 'divider',
      },
    },
  },
  MuiDrawer: {
    styleOverrides: {
      paper: {
        borderRight: '1px solid',
        borderColor: 'divider',
      },
    },
  },
  MuiListItemButton: {
    styleOverrides: {
      root: {
        borderRadius: 6,
        marginBlock: 2,
        marginInline: 8,
        transition: 'background-color 200ms ease, transform 200ms ease, color 200ms ease',
        '&.Mui-selected': {
          fontWeight: 600,
        },
      },
    },
  },
  MuiChip: {
    styleOverrides: {
      root: {
        fontWeight: 500,
      },
    },
  },
  MuiDialog: {
    defaultProps: {
      maxWidth: 'sm',
      fullWidth: true,
    },
  },
  MuiPaper: {
    styleOverrides: {
      root: ({ theme }) => {
        const t = theme as ThemeWithPanelDefaults;
        const pd = t.panelDefaults;
        return {
          border: '1px solid',
          borderColor: theme.palette.divider,
          backgroundImage: 'none',
          borderRadius: pd?.borderRadius ?? undefined,
          padding: pd?.padding ?? undefined,
          opacity: pd?.opacity ?? 1,
          boxShadow: pd ? theme.shadows[pd.elevation] : undefined,
        };
      },
    },
  },
  MuiTypography: {
    styleOverrides: {
      subtitle2: ({ theme }) => ({
        color: theme.palette.text.secondary,
      }),
    },
  },
};