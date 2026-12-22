import { useMemo } from 'react';
import { createTheme, useTheme, type Theme } from '@mui/material/styles';
import { bestTextOn } from './sceneAccent';

/** Media query that turns scene animation off. */
export const REDUCED_MOTION = '@media (prefers-reduced-motion: reduce)';

export interface ScenePalette {
  primary: string;
  primaryContrast: string;
  text: string;
  textSecondary: string;
  surface: string;
  radius: number;
}

/**
 * A dark MUI theme for one scene. Scenes are artwork with fixed colours, so fields, alerts and
 * spinners get colours that read on that artwork whatever the app theme is; the app's font is kept.
 * Pass a module-level palette so the theme is built once. `primary` replaces the palette's primary
 * (the user's scene colour, already made readable on the scene); the theme is rebuilt only when it
 * changes.
 */
export function useSceneTheme(palette: ScenePalette, primary?: string): Theme {
  const fontFamily = useTheme().typography.fontFamily;
  return useMemo(
    () =>
      createTheme({
        palette: {
          mode: 'dark',
          primary: primary
            ? { main: primary, contrastText: bestTextOn(primary) }
            : { main: palette.primary, contrastText: palette.primaryContrast },
          text: { primary: palette.text, secondary: palette.textSecondary },
          background: { default: palette.surface, paper: palette.surface },
        },
        typography: { fontFamily, button: { textTransform: 'none', fontWeight: 600 } },
        shape: { borderRadius: palette.radius },
      }),
    [fontFamily, palette, primary],
  );
}
