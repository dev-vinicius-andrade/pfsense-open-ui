import { Box, Button, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useConfigStore } from '@/stores/configStore';
import { fontFamilyStacks, type FontFamily } from '@/theme/typography';

const FONT_OPTIONS: { value: FontFamily; label: string }[] = [
  { value: 'sans', label: 'Sans' },
  { value: 'mono', label: 'Mono' },
  { value: 'serif', label: 'Serif' },
  { value: 'rounded', label: 'Rounded' },
];

function isFontFamily(value: unknown): value is FontFamily {
  return FONT_OPTIONS.some((option) => option.value === value);
}

/** Picks the app-wide font (`layout.fontFamily`); each option is drawn in its own font as a preview. */
export function FontFamilyControl() {
  const fontFamily = useConfigStore((s) => s.config.layout.fontFamily);
  const adminFontFamily = useConfigStore((s) => s.baseConfig?.layout.fontFamily);
  const updateLayout = useConfigStore((s) => s.updateLayout);

  const current: FontFamily = fontFamily ?? adminFontFamily ?? 'sans';
  const isDefault = fontFamily === adminFontFamily;

  const handleChange = (_: React.MouseEvent<HTMLElement>, value: unknown) => {
    if (isFontFamily(value)) updateLayout({ fontFamily: value });
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1, maxWidth: 520 }}>
        <Typography variant="h6">Font</Typography>
        <Button size="small" onClick={() => updateLayout({ fontFamily: adminFontFamily })} disabled={isDefault}>
          Reset to default
        </Button>
      </Box>
      <ToggleButtonGroup value={current} exclusive onChange={handleChange} aria-label="Font" sx={{ mb: 4, flexWrap: 'wrap' }}>
        {FONT_OPTIONS.map((option) => (
          <ToggleButton
            key={option.value}
            value={option.value}
            aria-label={`${option.label} font`}
            sx={{ fontFamily: fontFamilyStacks[option.value], textTransform: 'none', px: 2 }}
          >
            {option.label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </Box>
  );
}
