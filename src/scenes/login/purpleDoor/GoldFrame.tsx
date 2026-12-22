import { useId } from 'react';
import { Box } from '@mui/material';
import { GOLD_DARK, GOLD_LIGHT } from './palette';

// A hand-drawn, slightly wobbly rounded rectangle in a 400x320 box. The SVG stretches to the
// frame's size; strokes keep their width (non-scaling-stroke).
const FRAME_PATH = [
  'M 44 13',
  'C 120 9, 270 17, 356 12',
  'C 378 11, 389 24, 388 46',
  'C 386 120, 391 200, 387 272',
  'C 386 294, 372 307, 350 307',
  'C 260 311, 140 304, 48 309',
  'C 26 310, 12 297, 13 274',
  'C 15 200, 9 120, 13 48',
  'C 14 26, 25 13, 44 13 Z',
].join(' ');

/** The golden picture frame around the fields: a dark edge, three gold strokes and a highlight. */
export function GoldFrame() {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const band = `${id}-band`;
  const bead = `${id}-bead`;
  const line = `${id}-line`;
  const shine = `${id}-shine`;
  const stroke = { fill: 'none', vectorEffect: 'non-scaling-stroke', strokeLinejoin: 'round' } as const;

  return (
    <Box
      component="svg"
      aria-hidden
      focusable="false"
      viewBox="0 0 400 320"
      preserveAspectRatio="none"
      sx={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        overflow: 'visible',
        pointerEvents: 'none',
        filter: 'drop-shadow(0 8px 12px rgba(25, 8, 45, 0.55))',
      }}
    >
      <defs>
        <linearGradient id={band} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={GOLD_LIGHT} />
          <stop offset="0.5" stopColor={GOLD_DARK} />
          <stop offset="1" stopColor="#e2bd3a" />
        </linearGradient>
        <linearGradient id={bead} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={GOLD_DARK} />
          <stop offset="0.45" stopColor={GOLD_LIGHT} />
          <stop offset="1" stopColor={GOLD_DARK} />
        </linearGradient>
        <linearGradient id={line} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={GOLD_DARK} />
          <stop offset="1" stopColor="#7d5e0c" />
        </linearGradient>
        <linearGradient id={shine} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fffbe0" stopOpacity="0.95" />
          <stop offset="0.55" stopColor="#fffbe0" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={FRAME_PATH} {...stroke} stroke="#5e430a" strokeWidth={27} strokeOpacity={0.7} />
      <path d={FRAME_PATH} {...stroke} stroke={`url(#${band})`} strokeWidth={23} />
      <path d={FRAME_PATH} {...stroke} stroke={`url(#${bead})`} strokeWidth={12} />
      <path d={FRAME_PATH} {...stroke} stroke={`url(#${line})`} strokeWidth={3} />
      <path d={FRAME_PATH} {...stroke} stroke={`url(#${shine})`} strokeWidth={2.5} transform="translate(-1.6 -2)" />
    </Box>
  );
}
