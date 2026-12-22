import { keyframes } from '@mui/material/styles';

/**
 * Backdrop motion: transform and opacity only (both run on the compositor, no layout or repaint),
 * slow enough to read as ambience, and switched off for people who ask for reduced motion.
 */
export const NO_MOTION = { '@media (prefers-reduced-motion: reduce)': { animation: 'none' } } as const;

/** Moves a repeating layer up and to the left by one tile, then starts over where it began: a seamless loop. */
export const driftByTile = (tile: number) => keyframes`
  from { transform: translate3d(0, 0, 0); }
  to { transform: translate3d(-${tile}px, -${tile}px, 0); }
`;

/** A slow wander of a few viewport units, played back and forth. */
export const wander = keyframes`
  from { transform: translate3d(0, 0, 0); }
  to { transform: translate3d(-4vmax, 3vmax, 0); }
`;

/** Soft brightening and dimming, played back and forth. */
export const breathe = (low: number) => keyframes`
  from { opacity: ${low}; }
  to { opacity: 1; }
`;
