import type { ChangeEvent } from 'react';
import { Box, Button, FormHelperText, ListSubheader, MenuItem, TextField, Typography } from '@mui/material';
import { bundledFontSchema, fontFamilySchema } from '@/config/schema';
import { useConfigStore } from '@/stores/configStore';
import { registerBundledFont } from '@/theme/fonts/bundledFonts';
import { BUNDLED_FONTS } from '@/theme/fonts/catalog';
import { useUserFontStore } from '@/theme/fonts/userFontStore';
import { fontFamilyStacks, type FontFamily } from '@/theme/typography';
import { UserFontUpload } from './UserFontUpload';

interface FontOption {
  value: FontFamily;
  label: string;
}

const bundledOptions = (kind: 'reading' | 'nerd'): FontOption[] =>
  bundledFontSchema.options
    .filter((id) => BUNDLED_FONTS[id].kind === kind)
    .map((id) => ({ value: id, label: BUNDLED_FONTS[id].label }));

const FONT_GROUPS: { title: string; options: FontOption[] }[] = [
  {
    title: 'System fonts',
    options: [
      { value: 'sans', label: 'Sans' },
      { value: 'mono', label: 'Mono' },
      { value: 'serif', label: 'Serif' },
      { value: 'rounded', label: 'Rounded' },
    ],
  },
  { title: 'Reading fonts', options: bundledOptions('reading') },
  { title: 'Nerd Fonts (monospace, with icons)', options: bundledOptions('nerd') },
];

/**
 * Picks the app-wide font (`layout.fontFamily`) or uploads one. Each name is drawn in its own font; the
 * bundled ones are made available when the menu first opens, so the page itself loads only the font in use.
 */
export function FontFamilyControl() {
  const fontFamily = useConfigStore((s) => s.config.layout.fontFamily);
  const adminFontFamily = useConfigStore((s) => s.baseConfig?.layout.fontFamily);
  const updateLayout = useConfigStore((s) => s.updateLayout);
  const userFontName = useUserFontStore((s) => s.name);
  const userFontLoaded = useUserFontStore((s) => s.loaded);

  const current: FontFamily = fontFamily ?? adminFontFamily ?? 'sans';
  const userFontMissing = current === 'custom' && userFontLoaded && userFontName === null;

  const groups =
    userFontName !== null || current === 'custom'
      ? [...FONT_GROUPS, { title: 'Your font', options: [{ value: 'custom' as const, label: userFontName ?? 'Uploaded font' }] }]
      : FONT_GROUPS;

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    // A click on a group title reports no value.
    const parsed = fontFamilySchema.safeParse(event.target.value);
    if (parsed.success) updateLayout({ fontFamily: parsed.data });
  };

  const handleRemoved = () => {
    if (current === 'custom') updateLayout({ fontFamily: adminFontFamily === 'custom' ? 'sans' : adminFontFamily });
  };

  return (
    <Box sx={{ maxWidth: 520, mb: 4 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
        <Typography variant="h6">Font</Typography>
        <Button
          size="small"
          onClick={() => updateLayout({ fontFamily: adminFontFamily })}
          disabled={fontFamily === adminFontFamily}
        >
          Reset to default
        </Button>
      </Box>
      <TextField
        select
        fullWidth
        size="small"
        value={current}
        onChange={handleChange}
        slotProps={{
          htmlInput: { 'aria-label': 'Font' },
          select: {
            onOpen: () => bundledFontSchema.options.forEach(registerBundledFont),
            sx: { fontFamily: fontFamilyStacks[current] },
          },
        }}
      >
        {groups.flatMap((group) => [
          <ListSubheader key={group.title}>{group.title}</ListSubheader>,
          ...group.options.map((option) => (
            <MenuItem key={option.value} value={option.value} sx={{ fontFamily: fontFamilyStacks[option.value] }}>
              {option.label}
            </MenuItem>
          )),
        ])}
      </TextField>
      {userFontMissing && (
        <FormHelperText>
          The uploaded font is not in this browser, so the default font is shown. Upload it here or pick another one.
        </FormHelperText>
      )}
      <UserFontUpload onUploaded={() => updateLayout({ fontFamily: 'custom' })} onRemoved={handleRemoved} />
    </Box>
  );
}
