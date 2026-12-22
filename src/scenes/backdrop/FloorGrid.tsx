import { Box } from '@mui/material';
import type { Tile } from './art';
import { DriftLayer } from './DriftLayer';

/** Height of the floor, from the bottom of the screen to the horizon. */
export const FLOOR_HEIGHT = '38%';

/** A grid floor running to the horizon, rolling towards the viewer (`seconds` per cell; 0 stands still). */
export function FloorGrid({ tile, scale = 1, seconds = 0, opacity }: { tile: Tile; scale?: number; seconds?: number; opacity?: number }) {
  return (
    <Box
      sx={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: FLOOR_HEIGHT,
        overflow: 'hidden',
        perspective: '220px',
        perspectiveOrigin: '50% 0%',
        // The far lines crowd together at the horizon: fade them out before they turn into a solid bar.
        maskImage: 'linear-gradient(180deg, transparent 0%, #000 34%)',
      }}
      style={{ opacity }}
    >
      <Box
        sx={{
          position: 'absolute',
          left: '-150%',
          right: '-150%',
          bottom: 0,
          height: 1800,
          overflow: 'hidden',
          transformOrigin: '50% 100%',
          transform: 'rotateX(80deg)',
        }}
      >
        <DriftLayer name="floor" tile={tile} scale={scale} dy={1} seconds={seconds} />
      </Box>
    </Box>
  );
}
