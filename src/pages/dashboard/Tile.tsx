import { Box, type SxProps, type Theme } from '@mui/material';
import type { ReactNode } from 'react';

interface TileProps {
  children: ReactNode;
  sx?: SxProps<Theme>;
}

/** Borderless tonal tile: one frame level inside a panel (the panel itself is the card). */
export function Tile({ children, sx }: TileProps) {
  return (
    <Box
      sx={[
        { bgcolor: 'action.hover', borderRadius: 1, p: 1.25, minWidth: 0 },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
    >
      {children}
    </Box>
  );
}

/** Small uppercase caption used for tile labels. */
export const tileLabelSx = {
  fontSize: 12,
  fontWeight: 500,
  color: 'text.secondary',
  lineHeight: 1.4,
} as const;
