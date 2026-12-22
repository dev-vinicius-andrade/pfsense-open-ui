import { Box, Button, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material';
import { sceneSchema } from '@/config/schema';
import { SCENE_OPTIONS } from '@/scenes/scenes';
import { BACKDROP_HINTS } from '@/scenes/backdrop/backdropHints';
import { useConfigStore } from '@/stores/configStore';

const NONE = 'none';

/** Picks the scene drawn behind the whole app (`layout.backdrop`), or none. */
export function BackdropControl() {
  const backdrop = useConfigStore((s) => s.config.layout.backdrop);
  const adminBackdrop = useConfigStore((s) => s.baseConfig?.layout.backdrop);
  const updateLayout = useConfigStore((s) => s.updateLayout);

  const current = backdrop ?? NONE;

  const handleChange = (_: React.MouseEvent<HTMLElement>, value: unknown) => {
    if (value === NONE) {
      updateLayout({ backdrop: undefined });
      return;
    }
    const parsed = sceneSchema.safeParse(value);
    if (parsed.success) updateLayout({ backdrop: parsed.data });
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1, maxWidth: 520 }}>
        <Typography variant="h6">Background scene</Typography>
        <Button size="small" onClick={() => updateLayout({ backdrop: adminBackdrop })} disabled={backdrop === adminBackdrop}>
          Reset to default
        </Button>
      </Box>
      <ToggleButtonGroup value={current} exclusive onChange={handleChange} aria-label="Background scene" sx={{ mb: 4, flexWrap: 'wrap' }}>
        <Tooltip title="The plain theme background">
          <ToggleButton value={NONE} aria-label="No background scene" sx={{ textTransform: 'none', px: 2 }}>
            None
          </ToggleButton>
        </Tooltip>
        {SCENE_OPTIONS.map((option) => (
          <Tooltip key={option.id} title={BACKDROP_HINTS[option.id]}>
            <ToggleButton value={option.id} aria-label={`${option.label} background`} sx={{ textTransform: 'none', px: 2 }}>
              {option.label}
            </ToggleButton>
          </Tooltip>
        ))}
      </ToggleButtonGroup>
    </Box>
  );
}
