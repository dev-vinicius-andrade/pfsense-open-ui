import { Box, Button, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material';
import { panelShapeSchema, type PanelShape } from '@/config/schema';
import { PANEL_SHAPE_OPTIONS, panelShapeStyle } from '@/layout/panelShape';
import { useConfigStore } from '@/stores/configStore';

/** Picks the outline of every panel (`layout.panelShape`); each option draws a small swatch of its own shape. */
export function PanelShapeControl() {
  const shape = useConfigStore((s) => s.config.layout.panelShape);
  const adminShape = useConfigStore((s) => s.baseConfig?.layout.panelShape);
  const updateLayout = useConfigStore((s) => s.updateLayout);

  const current: PanelShape = shape ?? adminShape ?? 'rounded';

  const handleChange = (_: React.MouseEvent<HTMLElement>, value: unknown) => {
    const parsed = panelShapeSchema.safeParse(value);
    if (parsed.success) updateLayout({ panelShape: parsed.data });
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1, maxWidth: 520 }}>
        <Typography variant="h6">Panel shape</Typography>
        <Button size="small" onClick={() => updateLayout({ panelShape: adminShape })} disabled={shape === adminShape}>
          Reset to default
        </Button>
      </Box>
      <ToggleButtonGroup value={current} exclusive onChange={handleChange} aria-label="Panel shape" sx={{ mb: 4, flexWrap: 'wrap' }}>
        {PANEL_SHAPE_OPTIONS.map((option) => {
          const style = panelShapeStyle(option.value, 0.4);
          return (
            <Tooltip key={option.value} title={option.hint}>
              <ToggleButton value={option.value} aria-label={`${option.label} panels`} sx={{ textTransform: 'none', px: 2, gap: 1 }}>
                <Box
                  aria-hidden
                  sx={{
                    width: 26,
                    height: 18,
                    bgcolor: 'currentColor',
                    opacity: 0.8,
                    borderRadius: style.borderRadius ?? '3px',
                    clipPath: style.clipPath,
                    maskImage: style.maskImage,
                    WebkitMaskImage: style.maskImage,
                    maskComposite: 'intersect',
                    WebkitMaskComposite: 'source-in',
                  }}
                />
                {option.label}
              </ToggleButton>
            </Tooltip>
          );
        })}
      </ToggleButtonGroup>
    </Box>
  );
}
