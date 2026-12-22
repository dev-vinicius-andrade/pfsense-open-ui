import { Box, Button, Typography } from '@mui/material';
import { ThemeProvider } from '@mui/material/styles';
import { useSceneTheme } from '../sceneTheme';
import { SceneError, SceneFields, SubmitContent } from '../SceneFormParts';
import type { LoginFormSkinProps } from '../types';
import { chamferClip, chamferOutlineClip } from './chamfer';
import { STARFIELD_PALETTE, STAR_YELLOW } from './palette';

const CARD_CUT = 18;
const BUTTON_CUT = 9;
const TITLE_TRACKING = '0.22em';

const fieldSx = {
  '& .MuiOutlinedInput-root': { bgcolor: 'rgba(255, 255, 255, 0.04)' },
  '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255, 232, 31, 0.6)' },
  '& .MuiOutlinedInput-root:hover .MuiOutlinedInput-notchedOutline': { borderColor: STAR_YELLOW },
  '& .MuiInputLabel-root': { color: '#d6d6e0' },
  '& .MuiInputLabel-root.Mui-focused': { color: STAR_YELLOW },
  '& input:-webkit-autofill': {
    WebkitBoxShadow: '0 0 0 100px #16160a inset',
    WebkitTextFillColor: '#ffffff',
    caretColor: '#ffffff',
  },
} as const;

/** The deep space card: translucent black, chamfered corners with a thin yellow outline. */
export function StarfieldLoginForm(skin: LoginFormSkinProps) {
  const theme = useSceneTheme(STARFIELD_PALETTE);
  const { text, error, loading, canSubmit, onSubmit } = skin;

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
                color: STAR_YELLOW,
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
            <SceneFields skin={skin} sx={fieldSx} />
            <Button
              type="submit"
              variant="contained"
              disableElevation
              fullWidth
              size="large"
              disabled={!canSubmit}
              sx={{
                clipPath: chamferClip(BUTTON_CUT),
                bgcolor: STAR_YELLOW,
                color: '#000',
                fontWeight: 700,
                letterSpacing: '0.18em',
                textTransform: 'uppercase',
                '&:hover': { bgcolor: '#fff27a' },
                // The clip would hide an outer ring, so the focus ring is drawn inside.
                '&.Mui-focusVisible': { outline: '2px solid #000', outlineOffset: '-6px' },
                '&.Mui-disabled': { bgcolor: 'rgba(255, 232, 31, 0.24)', color: 'rgba(255, 255, 255, 0.62)' },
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
            bgcolor: STAR_YELLOW,
            clipPath: chamferOutlineClip(CARD_CUT, 1),
            pointerEvents: 'none',
          }}
        />
      </Box>
    </ThemeProvider>
  );
}
