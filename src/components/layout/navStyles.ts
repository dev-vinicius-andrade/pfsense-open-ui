import type { Theme } from '@mui/material';

/**
 * A thin horizontal scrollbar for nav strips that scroll sideways instead of wrapping (spread it
 * into an `sx` object). Chromium/WebKit get the 6px pseudo-element bar, without arrow buttons; the
 * standard properties are limited to browsers without it, since Chromium lets them override it.
 */
export const thinHorizontalScrollbarSx = {
  '&::-webkit-scrollbar': { height: 6 },
  '&::-webkit-scrollbar-track': { background: 'transparent' },
  '&::-webkit-scrollbar-thumb': { backgroundColor: 'divider', borderRadius: 3 },
  '@supports not selector(::-webkit-scrollbar)': {
    scrollbarWidth: 'thin',
    scrollbarColor: (theme: Theme) => `${theme.palette.divider} transparent`,
  },
} as const;
