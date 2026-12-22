import { useMemo, type ComponentType } from 'react';
import { Box, useTheme } from '@mui/material';
import type { SceneId } from '@/config/schema';
import { resolveScenePalette, type SceneDrawerProps } from './scenePalette';
import { StarfieldBackdrop } from './StarfieldBackdrop';
import { PurpleDoorBackdrop } from './PurpleDoorBackdrop';
import { PubBackdrop } from './PubBackdrop';

const DRAWERS: Record<SceneId, ComponentType<SceneDrawerProps>> = {
  starfield: StarfieldBackdrop,
  'purple-door': PurpleDoorBackdrop,
  pub: PubBackdrop,
};

/**
 * The scene behind the whole app (`layout.backdrop`), seen in the margins and between panels.
 * Fixed under everything, never takes clicks, hidden from assistive tech. Each scene has a dark and a
 * light variant picked from the theme mode, toned so the theme's text stays readable on it.
 * Renders nothing when no scene is set.
 */
export function AppBackdrop({ scene }: { scene?: SceneId }) {
  const theme = useTheme();
  const { mode, background, text } = theme.palette;
  const palette = useMemo(
    () =>
      scene
        ? resolveScenePalette(scene, mode, { background: background.default, texts: [text.primary, text.secondary] })
        : null,
    [scene, mode, background.default, text.primary, text.secondary],
  );

  if (!scene || !palette) return null;
  const Drawer = DRAWERS[scene];

  return (
    <Box
      aria-hidden="true"
      data-testid="app-backdrop"
      data-scene={scene}
      sx={{
        position: 'fixed',
        inset: 0,
        zIndex: -1,
        pointerEvents: 'none',
        overflow: 'hidden',
        contain: 'strict',
        backgroundColor: palette.base[1],
        backgroundImage: `linear-gradient(180deg, ${palette.base[0]}, ${palette.base[1]})`,
      }}
    >
      <Drawer palette={palette} />
    </Box>
  );
}
