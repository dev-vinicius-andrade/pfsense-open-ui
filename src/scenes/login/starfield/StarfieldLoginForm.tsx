import { useMemo } from 'react';
import { Box, Button, Typography } from '@mui/material';
import { ThemeProvider } from '@mui/material/styles';
import { useSceneTheme } from '../sceneTheme';
import { SceneError, SceneFields, SubmitContent } from '../SceneFormParts';
import type { LoginFormSkinProps } from '../types';
import { chamferClip, chamferOutlineClip } from './chamfer';
import { STARFIELD_PALETTE, starfieldColours, type StarfieldColours } from './palette';

const CARD_CUT = 18;
const BUTTON_CUT = 9;
const TITLE_TRACKING = '0.22em';

const fieldSx = (colours: StarfieldColours) =>
  ({
    '& .MuiOutlinedInput-root': { bgcolor: 'rgba(255, 255, 255, 0.04)' },
    '& .MuiOutlinedInput-notchedOutline': { borderColor: colours.fieldBorder },
    '& .MuiOutlinedInput-root:hover .MuiOutlinedInput-notchedOutline': { borderColor: colours.primary },
    '& .MuiInputLabel-root': { color: '#d6d6e0' },
    '& .MuiInputLabel-root.Mui-focused': { color: colours.primary },
    '& input:-webkit-autofill': {
      WebkitBoxShadow: '0 0 0 100px #16160a inset',
      WebkitTextFillColor: '#ffffff',
      caretColor: '#ffffff',
    },
  }) as const;

/** The deep space card: translucent black, chamfered corners with a thin outline in the scene colour (yellow by default). */
export function StarfieldLoginForm(skin: LoginFormSkinProps) {
  const { text, accent, error, loading, canSubmit, onSubmit } = skin;
  const colours = useMemo(() => starfieldColours(accent), [accent]);
  const fields = useMemo(() => fieldSx(colours), [colours]);
  const theme = useSceneTheme(STARFIELD_PALETTE, colours.primary === STARFIELD_PALETTE.primary ? undefined : colours.primary);

  return (
    <ThemeProvider theme={theme}>
      <Box sx={{ position: 'relative', width: 'calc(100% - 32px)', maxWidth: 420, mx: 2 }}>
        <Box
          sx={{
            clipPath: chamferClip(CARD_CUT),
            bgcolor: 'rgba(0, 0, 0, 0.74)',
            backdropFilter: 'blur(3px)',
            px: { xs: 3, sm: 4 },
            py: { xs: 3.5, sm: 4 },
          }}
        >
          <Box sx={{ textAlign: 'center', mb: 3 }}>
            <Typography
              component="h1"
              sx={{
                color: colours.primary,
                fontWeight: 700,
                fontSize: { xs: '1.2rem', sm: '1.4rem' },
                letterSpacing: TITLE_TRACKING,
                // Letter spacing trails the last letter; indent by the same amount to stay centred.
                textIndent: TITLE_TRACKING,
                textTransform: 'uppercase',
                lineHeight: 1.3,
                mb: 1,
              }}
            >
              {text.title}
            </Typography>
            <Typography variant="body2" sx={{ color: '#cfd0db' }}>
              {text.subtitle}
            </Typography>
          </Box>

          <SceneError error={error} />

          <form onSubmit={onSubmit}>
            <SceneFields skin={skin} sx={fields} />
            <Button
              type="submit"
              variant="contained"
              disableElevation
              fullWidth
              size="large"
              disabled={!canSubmit}
              sx={{
                clipPath: chamferClip(BUTTON_CUT),
                bgcolor: colours.primary,
                color: colours.onPrimary,
                fontWeight: 700,
                letterSpacing: '0.18em',
                textTransform: 'uppercase',
                '&:hover': { bgcolor: colours.buttonHover },
                // The clip would hide an outer ring, so the focus ring is drawn inside.
                '&.Mui-focusVisible': { outline: '2px solid #000', outlineOffset: '-6px' },
                '&.Mui-disabled': { bgcolor: colours.buttonDisabled, color: 'rgba(255, 255, 255, 0.62)' },
              }}
            >
              <SubmitContent loading={loading} label={text.buttonLabel} />
            </Button>
          </form>
        </Box>
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            inset: 0,
            bgcolor: colours.primary,
            clipPath: chamferOutlineClip(CARD_CUT, 1),
            pointerEvents: 'none',
          }}
        />
      </Box>
    </ThemeProvider>
  );
}
