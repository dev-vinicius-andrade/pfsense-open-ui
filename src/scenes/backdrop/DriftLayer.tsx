import type { CSSProperties } from 'react';
import { Box } from '@mui/material';
import { keyframes } from '@mui/material/styles';
import type { Tile } from './art';
import { NO_MOTION, breathe } from './motion';

// One set of keyframes for every distance: the tile size comes in through custom properties.
const DRIFT = keyframes`
  from { transform: translate3d(0, 0, 0); }
  to { transform: translate3d(var(--drift-x), var(--drift-y), 0); }
`;
const TWINKLE = breathe(0.45);

interface DriftLayerProps {
  tile: Tile;
  /** Drawn size of the tile relative to its own; default 1. */
  scale?: number;
  /** Direction of travel, one tile per loop: -1 left or up, 1 right or down, 0 none. */
  dx?: -1 | 0 | 1;
  dy?: -1 | 0 | 1;
  /** Time for one tile; 0 or undefined stands still. */
  seconds?: number;
  opacity?: number;
  /** Seconds of a slow brighten-and-dim on top of the drift; it replaces `opacity`. */
  twinkle?: number;
  /** `fill` tiles the whole box; `bottom` is one row along the bottom edge. */
  anchor?: 'fill' | 'bottom';
  name?: string;
}

/**
 * A repeating tile that slides by exactly one tile per loop, so the loop has no seam. The layer is one
 * tile larger than the box on the side it comes from. Transform and opacity only; still under reduced motion.
 */
export function DriftLayer({ tile, scale = 1, dx = 0, dy = 0, seconds = 0, opacity, twinkle, anchor = 'fill', name }: DriftLayerProps) {
  const width = tile.width * scale;
  const height = tile.height * scale;
  const moves = seconds > 0 && (dx !== 0 || dy !== 0);
  // The values change with every step of a slider in the scene editor: inline, so no stylesheet grows.
  const style: CSSProperties & Record<`--${string}`, string> = {
    width: moves && dx !== 0 ? `calc(100% + ${width}px)` : '100%',
    left: moves && dx > 0 ? -width : 0,
    height: anchor === 'bottom' ? height : moves && dy !== 0 ? `calc(100% + ${height}px)` : '100%',
    ...(anchor === 'bottom' ? { bottom: 0 } : { top: moves && dy > 0 ? -height : 0 }),
    backgroundImage: tile.image,
    backgroundSize: `${width}px ${height}px`,
    backgroundRepeat: anchor === 'bottom' ? 'repeat-x' : 'repeat',
    opacity,
    '--drift-x': `${dx * width}px`,
    '--drift-y': `${dy * height}px`,
    '--drift-time': `${seconds}s`,
    '--twinkle-time': `${twinkle ?? 0}s`,
  };

  return (
    <Box
      data-scene-layer={name}
      data-moving={moves || Boolean(twinkle)}
      style={style}
      sx={{
        position: 'absolute',
        animation:
          [
            moves && `${DRIFT} var(--drift-time) linear infinite`,
            twinkle && `${TWINKLE} var(--twinkle-time) ease-in-out infinite alternate`,
          ]
            .filter(Boolean)
            .join(', ') || 'none',
        ...NO_MOTION,
      }}
    />
  );
}
