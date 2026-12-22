import type { Theme } from '@mui/material';

/**
 * Dashboard type scale. Every dashboard panel text uses one of these, never anything below 12px.
 * Sizes follow the user's font scale upwards (`pxToRem`) but never drop below the token size: the
 * compact presets scale text to 95%, which would put captions at 11.4px.
 *
 *   caption 12 · body 14 · tile label 12 uppercase · tile value 28 (compact) / 32 (large)
 */
export const TYPE_PX = {
  caption: 12,
  body: 14,
  label: 12,
  valueCompact: 28,
  valueLarge: 32,
} as const;

const rem = (px: number) => (theme: Theme) => `max(${px}px, ${theme.typography.pxToRem(px)})`;

/** Secondary text: descriptions, context lines, table meta. */
export const captionSx = { fontSize: rem(TYPE_PX.caption), lineHeight: 1.4 } as const;

/** Default text inside panels. */
export const bodySx = { fontSize: rem(TYPE_PX.body), lineHeight: 1.45 } as const;

/** Tile and column labels: small, uppercase, muted. */
export const labelSx = {
  fontSize: rem(TYPE_PX.label),
  fontWeight: 600,
  lineHeight: 1.4,
  letterSpacing: '0.06em',
  textTransform: 'uppercase',
  color: 'text.secondary',
} as const;

/** The big number on a hero tile. */
export function valueSx(size: 'compact' | 'large') {
  return {
    fontSize: rem(size === 'large' ? TYPE_PX.valueLarge : TYPE_PX.valueCompact),
    fontWeight: 700,
    lineHeight: 1.1,
    letterSpacing: '-0.02em',
    fontVariantNumeric: 'tabular-nums',
  } as const;
}

/** Shrinks MUI chip labels (StatusChip, Chip) inside a dashboard panel to the caption size. */
export const chipCaptionSx = { '& .MuiChip-label': { fontSize: rem(TYPE_PX.caption) } } as const;
