import { useId, useState, type ChangeEvent } from 'react';
import { Box, Button, ButtonBase, TextField, Typography } from '@mui/material';
import { useConfigStore } from '@/stores/configStore';
import { sceneSchema, type SceneId } from '@/config/schema';
import { normaliseHex } from '@/scenes/login/sceneAccent';
import { STAR_YELLOW } from '@/scenes/login/starfield/palette';
import { DOOR_PURPLE } from '@/scenes/login/purpleDoor/palette';
import { NEON_BLUE } from '@/scenes/login/pub/palette';

const TITLE = 'Scene colour';

interface Swatch {
  name: string;
  hex: string;
}

interface SceneAccentInfo {
  /** The scene's own colour, used when none is set. */
  fallback: string;
  hint: string;
  swatches: Swatch[];
}

/** Per built-in scene: what the colour paints, and six starting points (the scene's own first). */
const SCENE_ACCENTS: Record<SceneId, SceneAccentInfo> = {
  starfield: {
    fallback: STAR_YELLOW,
    hint: 'Crawl and button colour.',
    swatches: [
      { name: 'Yellow', hex: STAR_YELLOW },
      { name: 'Amber', hex: '#ffb000' },
      { name: 'Cyan', hex: '#4dd8ff' },
      { name: 'Green', hex: '#5cff8a' },
      { name: 'Red', hex: '#ff5a4d' },
      { name: 'White', hex: '#ffffff' },
    ],
  },
  'purple-door': {
    fallback: DOOR_PURPLE,
    hint: 'Door colour.',
    swatches: [
      { name: 'Purple', hex: DOOR_PURPLE },
      { name: 'Teal', hex: '#2f6f73' },
      { name: 'Red', hex: '#8c2f39' },
      { name: 'Blue', hex: '#2f4f8c' },
      { name: 'Green', hex: '#3f6b3a' },
      { name: 'Charcoal', hex: '#3a3a40' },
    ],
  },
  pub: {
    fallback: NEON_BLUE,
    hint: 'Neon colour.',
    swatches: [
      { name: 'Blue', hex: NEON_BLUE },
      { name: 'Pink', hex: '#ff5fd2' },
      { name: 'Green', hex: '#5fff8f' },
      { name: 'Orange', hex: '#ffa24f' },
      { name: 'Red', hex: '#ff4f5f' },
      { name: 'Violet', hex: '#b78cff' },
    ],
  },
};

const isBuiltInScene = (scene: string | undefined): scene is SceneId =>
  (sceneSchema.options as readonly (string | undefined)[]).includes(scene);

/** UI Preferences > Branding & login: the main colour of the built-in sign-in scene (`login.accent`). */
export function AccentControl() {
  const accent = useConfigStore((s) => s.config.login?.accent);
  const adminAccent = useConfigStore((s) => s.baseConfig?.login?.accent);
  const scene = useConfigStore((s) => s.config.login?.scene);
  const updateLogin = useConfigStore((s) => s.updateLogin);
  const hintId = useId();

  // What is typed in the hex field. Follows the saved colour when that changes elsewhere (picker,
  // swatch, reset), but not while the typed text already means the saved colour.
  const [draft, setDraft] = useState(accent ?? '');
  const [syncedAccent, setSyncedAccent] = useState(accent);
  if (accent !== syncedAccent) {
    setSyncedAccent(accent);
    if (normaliseHex(draft) !== accent) setDraft(accent ?? '');
  }

  const info = isBuiltInScene(scene) ? SCENE_ACCENTS[scene] : undefined;
  const pickerValue = accent ?? info?.fallback ?? '#808080';
  const draftInvalid = draft.trim() !== '' && normaliseHex(draft) === undefined;

  const save = (value: string | undefined) => updateLogin({ accent: value });

  const handleDraftChange = (value: string) => {
    setDraft(value);
    if (value.trim() === '') save(undefined);
    else {
      const hex = normaliseHex(value);
      if (hex) save(hex);
    }
  };

  const hint = info
    ? `${info.hint} Adjusted where needed so text stays readable. Empty uses the scene's own colour.`
    : "Main colour of the Deep space, Purple door and Corner pub scenes. Empty uses the scene's own colour.";

  return (
    <Box sx={{ maxWidth: 640 }}>
      <Box sx={{ mb: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
          <Typography variant="h6">{TITLE}</Typography>
          <Button
            size="small"
            onClick={() => save(adminAccent)}
            disabled={accent === adminAccent}
            aria-label={`Reset to default: ${TITLE}`}
          >
            Reset to default
          </Button>
        </Box>
        <Typography id={hintId} variant="body2" color="text.secondary">
          {hint}
        </Typography>
      </Box>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 2 }}>
        <Box
          component="input"
          type="color"
          aria-label={TITLE}
          aria-describedby={hintId}
          value={pickerValue}
          onChange={(e: ChangeEvent<HTMLInputElement>) => {
            const hex = normaliseHex(e.target.value);
            if (hex) save(hex);
          }}
          sx={{
            width: 48,
            height: 40,
            p: 0.5,
            border: 1,
            borderColor: 'divider',
            borderRadius: 1,
            bgcolor: 'transparent',
            cursor: 'pointer',
            '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
          }}
        />
        <TextField
          size="small"
          label="Hex colour"
          value={draft}
          placeholder={info?.fallback ?? '#rrggbb'}
          onChange={(e) => handleDraftChange(e.target.value)}
          error={draftInvalid}
          helperText={draftInvalid ? 'Use a colour like #ffe81f. Not saved.' : ' '}
          slotProps={{
            inputLabel: { shrink: true },
            htmlInput: { maxLength: 7, spellCheck: false, autoCapitalize: 'off', autoCorrect: 'off' },
          }}
          sx={{ width: 200 }}
        />
        {info && (
          <Box role="group" aria-label="Suggested colours" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, pt: 0.75 }}>
            {info.swatches.map((swatch) => {
              const selected = (accent ?? info.fallback) === swatch.hex;
              return (
                <ButtonBase
                  key={swatch.hex}
                  onClick={() => save(swatch.hex)}
                  aria-label={`${swatch.name} ${swatch.hex}`}
                  aria-pressed={selected}
                  title={swatch.name}
                  sx={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    bgcolor: swatch.hex,
                    border: 1,
                    borderColor: 'divider',
                    boxShadow: (theme) =>
                      selected ? `0 0 0 2px ${theme.palette.background.paper}, 0 0 0 4px ${theme.palette.text.primary}` : 'none',
                    '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 4 },
                  }}
                />
              );
            })}
          </Box>
        )}
      </Box>
    </Box>
  );
}
