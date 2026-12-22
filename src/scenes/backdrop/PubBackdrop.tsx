import { useMemo } from 'react';
import { Box } from '@mui/material';
import { FILL, vignette, type SceneDrawerProps } from './scenePalette';
import { NO_MOTION, breathe } from './motion';
import { PLANK, plankTile } from './tiles';

const GLOW = breathe(0.8);

/** A corner pub: wood-panelled wall under the warm pools of three hanging lamps. */
export function PubBackdrop({ palette }: SceneDrawerProps) {
  const boards = useMemo(() => plankTile(palette), [palette]);
  const { lampGlow } = palette.overlays;
  const lamp = (x: string) => `radial-gradient(ellipse 22% 40% at ${x} 0%, ${lampGlow}, transparent 70%)`;

  return (
    <>
      <Box
        sx={{
          ...FILL,
          backgroundImage: boards,
          backgroundSize: `${PLANK.width * PLANK.count}px ${PLANK.height}px`,
          backgroundPosition: 'center top',
        }}
      />
      <Box
        sx={{
          ...FILL,
          backgroundImage: [lamp('18%'), lamp('50%'), lamp('82%')].join(', '),
          animation: `${GLOW} 9s ease-in-out infinite alternate`,
          ...NO_MOTION,
        }}
      />
      <Box sx={vignette(palette.overlays.vignette)} />
    </>
  );
}
