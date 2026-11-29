import { Box } from '@mui/material';

interface GridOverlayProps {
  snapGridSize: number;
  /** Dynamic canvas width to cover all panel positions */
  canvasWidth?: number;
  /** Dynamic canvas height to cover all panel positions */
  canvasHeight?: number;
}

export function GridOverlay({ snapGridSize, canvasWidth, canvasHeight }: GridOverlayProps) {
  const gridSize = Math.max(1, snapGridSize);

  return (
    <Box
      sx={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: canvasWidth != null ? canvasWidth : '100%',
        height: canvasHeight != null ? canvasHeight : '100%',
        pointerEvents: 'none',
        zIndex: 0,
        opacity: 0.12,
        backgroundImage: (theme) => `
          linear-gradient(to right, ${theme.palette.divider} 1px, transparent 1px),
          linear-gradient(to bottom, ${theme.palette.divider} 1px, transparent 1px)
        `,
        backgroundSize: `${gridSize}px ${gridSize}px`,
      }}
    />
  );
}