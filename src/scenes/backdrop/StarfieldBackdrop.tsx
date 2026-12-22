import { useMemo } from 'react';
import { Box } from '@mui/material';
import { vignette, type SceneDrawerProps } from './scenePalette';
import { NO_MOTION, breathe, driftByTile, wander } from './motion';
import { starTile, type StarLayer } from './tiles';

interface StarLayerConfig extends StarLayer {
  color: 'starFar' | 'starMid' | 'starNear';
  /** One full drift (one tile) takes this long: a few pixels a second at most. */
  seconds: number;
  twinkle?: boolean;
}

const LAYERS: StarLayerConfig[] = [
  { tile: 256, count: 24, radius: [0.4, 0.8], seed: 11, color: 'starFar', seconds: 240 },
  { tile: 384, count: 14, radius: [0.6, 1.1], seed: 23, color: 'starMid', seconds: 200 },
  { tile: 512, count: 8, radius: [0.9, 1.5], seed: 37, color: 'starNear', seconds: 160, twinkle: true },
];

const DRIFT = LAYERS.map((layer) => driftByTile(layer.tile));
const TWINKLE = breathe(0.55);

/** Deep space: three star layers drifting at different speeds over two faint nebula clouds. */
export function StarfieldBackdrop({ palette }: SceneDrawerProps) {
  const tiles = useMemo(() => LAYERS.map((layer) => starTile(layer, palette.lines[layer.color])), [palette]);

  return (
    <>
      <Box
        sx={{
          position: 'absolute',
          width: '70vmax',
          height: '70vmax',
          left: 'calc(80% - 35vmax)',
          top: 'calc(14% - 35vmax)',
          backgroundImage: `radial-gradient(closest-side, ${palette.overlays.nebulaViolet}, transparent)`,
          animation: `${wander} 90s ease-in-out infinite alternate`,
          ...NO_MOTION,
        }}
      />
      <Box
        sx={{
          position: 'absolute',
          width: '60vmax',
          height: '60vmax',
          left: 'calc(16% - 30vmax)',
          top: 'calc(86% - 30vmax)',
          backgroundImage: `radial-gradient(closest-side, ${palette.overlays.nebulaTeal}, transparent)`,
          animation: `${wander} 110s ease-in-out -40s infinite alternate-reverse`,
          ...NO_MOTION,
        }}
      />
      {LAYERS.map((layer, i) => (
        <Box
          key={layer.tile}
          data-star-layer={layer.color}
          sx={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: `calc(100% + ${layer.tile}px)`,
            height: `calc(100% + ${layer.tile}px)`,
            backgroundImage: tiles[i],
            backgroundSize: `${layer.tile}px ${layer.tile}px`,
            animation: layer.twinkle
              ? `${DRIFT[i]} ${layer.seconds}s linear infinite, ${TWINKLE} 7s ease-in-out infinite alternate`
              : `${DRIFT[i]} ${layer.seconds}s linear infinite`,
            ...NO_MOTION,
          }}
        />
      ))}
      <Box sx={vignette(palette.overlays.vignette)} />
    </>
  );
}
