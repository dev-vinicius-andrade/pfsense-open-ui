import { Box, Paper, Typography } from '@mui/material';
import type { ShapeSpec } from '@/config/panelShapeSchema';
import { defaultPanelDefaults } from '@/config/defaults';
import { SHAPE_GLOW, shapeBodySx, shapeCardSx, shapeSpecStyle } from '@/layout/panelShape';
import { HEADER_HEIGHT_PX, HEADER_PADDING_PX } from '@/layout/shapeGeometry';
import { useConfigStore } from '@/stores/configStore';

/** A small drawing of a shape; `undefined` is the plain card. */
export function ShapeSwatch({ spec }: { spec: ShapeSpec | undefined }) {
  const style = shapeSpecStyle(spec, 0.5);
  return (
    <Box
      aria-hidden
      sx={{
        width: 64,
        height: 40,
        flexShrink: 0,
        bgcolor: 'currentColor',
        opacity: 0.75,
        borderRadius: style.borderRadius ?? '4px',
        clipPath: style.clipPath,
      }}
    />
  );
}

interface PanelShapePreviewProps {
  spec: ShapeSpec | undefined;
  title: string;
  body: string;
  width: number | string;
  height: number | { xs: number; md: number };
}

/** A sample panel at real size, with the spacing real panels get from the shape. */
export function PanelShapePreview({ spec, title, body, width, height }: PanelShapePreviewProps) {
  const padding = useConfigStore((s) => s.config.layout.panelDefaults?.padding ?? defaultPanelDefaults.padding);
  const shape = shapeSpecStyle(spec);
  return (
    <Box sx={{ width, height, maxWidth: '100%', ...(shape.clipped ? { filter: (t) => SHAPE_GLOW(t.palette.primary.main) } : {}) }}>
      <Paper
        elevation={0}
        sx={{
          height: '100%',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: shape.borderRadius ?? 1,
          ...shapeCardSx(shape),
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            pl: `${HEADER_PADDING_PX + shape.headerInset}px`,
            pr: `${HEADER_PADDING_PX + shape.headerInsetRight}px`,
            minHeight: HEADER_HEIGHT_PX,
            flexShrink: 0,
            borderBottom: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Typography variant="subtitle2" noWrap sx={{ fontWeight: 600 }}>
            {title}
          </Typography>
        </Box>
        <Box sx={{ flexGrow: 1, overflow: 'auto', ...shapeBodySx(shape, padding) }}>
          <Typography variant="body2">{body}</Typography>
        </Box>
      </Paper>
    </Box>
  );
}
