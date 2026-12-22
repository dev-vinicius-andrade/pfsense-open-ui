import { useMemo } from 'react';
import { Box } from '@mui/material';
import { FILL, vignette, type SceneDrawerProps } from './scenePalette';
import { NO_MOTION, breathe } from './motion';
import { DIAMOND_TILE, WAINSCOT_PANEL_WIDTH, diamondTile, wainscotTile } from './tiles';

/** Height of the wainscot band at the foot of the wall. */
const WAINSCOT = '28%';
const BREATHE = breathe(0.7);

/** An apartment wall: diamond wallpaper above a panelled wainscot and a thin gilded chair rail. */
export function PurpleDoorBackdrop({ palette }: SceneDrawerProps) {
  const wallpaper = useMemo(() => diamondTile(palette), [palette]);
  const panels = useMemo(() => wainscotTile(palette), [palette]);
  const { rail, railShade } = palette.lines;

  return (
    <>
      <Box
        sx={{
          ...FILL,
          bottom: WAINSCOT,
          backgroundImage: wallpaper,
          backgroundSize: `${DIAMOND_TILE.width}px ${DIAMOND_TILE.height}px`,
          backgroundPosition: 'center top',
        }}
      />
      <Box
        sx={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: WAINSCOT,
          backgroundColor: palette.overlays.wainscot,
          backgroundImage: panels,
          backgroundSize: `${WAINSCOT_PANEL_WIDTH}px 100%`,
          backgroundRepeat: 'repeat-x',
          backgroundPosition: 'center bottom',
        }}
      />
      <Box
        sx={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: WAINSCOT,
          height: 8,
          transform: 'translateY(50%)',
          backgroundImage: `linear-gradient(180deg, ${rail} 0 2px, ${railShade} 2px 3px, transparent 3px 5px, ${rail} 5px 6px, ${railShade} 6px 100%)`,
        }}
      />
      <Box
        sx={{
          ...FILL,
          backgroundImage: `radial-gradient(ellipse 60% 45% at 50% 0%, ${palette.overlays.lightPool}, transparent 70%)`,
          animation: `${BREATHE} 16s ease-in-out infinite alternate`,
          ...NO_MOTION,
        }}
      />
      <Box sx={vignette(palette.overlays.vignette)} />
    </>
  );
}
