import { Box, Button, Typography } from '@mui/material';
import { ThemeProvider, keyframes } from '@mui/material/styles';
import { REDUCED_MOTION, useSceneTheme } from '../sceneTheme';
import { SceneError, SceneFields, SubmitContent } from '../SceneFormParts';
import type { LoginFormSkinProps } from '../types';
import { BRASS, LEATHER, NEON_BLUE, NEON_CORE, PUB_PALETTE } from './palette';

// Two short dips in seven seconds: a tired tube, well under any flash threshold.
const FLICKER = keyframes`
  0%, 40%, 43%, 71%, 73.5%, 100% { opacity: 1; }
  41.5% { opacity: 0.78; }
  72% { opacity: 0.88; }
`;

const NEON_TEXT_GLOW = [
  '0 0 2px #ffffff',
  `0 0 6px ${NEON_BLUE}`,
  '0 0 14px #2fc8ff',
  '0 0 28px #0aa6ff',
  '0 0 52px #0080ff',
].join(', ');

// Channel-tufted leather: vertical pleats with a soft bulge each, and a sheen from the lamps.
const LEATHER_BG = [
  'radial-gradient(ellipse 90% 60% at 30% 0%, rgba(255, 220, 190, 0.1), transparent 70%)',
  'repeating-linear-gradient(90deg, rgba(0, 0, 0, 0.28) 0 2px, rgba(255, 255, 255, 0.05) 2px 4px, rgba(255, 255, 255, 0.03) 4px 22px, rgba(0, 0, 0, 0.14) 22px 46px)',
  `linear-gradient(180deg, #6a1c1a, ${LEATHER} 60%, #4a1110)`,
].join(', ');

const fieldSx = {
  '& .MuiOutlinedInput-root': { bgcolor: 'rgba(24, 4, 4, 0.6)' },
  '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(246, 220, 203, 0.55)' },
  '& .MuiOutlinedInput-root:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#f6dccb' },
  '& .MuiInputLabel-root': { color: '#f6dccb' },
  '& .MuiInputLabel-root.Mui-focused': { color: NEON_BLUE },
  '& input:-webkit-autofill': {
    WebkitBoxShadow: '0 0 0 100px #2a0b0a inset',
    WebkitTextFillColor: '#ffffff',
    caretColor: '#ffffff',
  },
} as const;

/** The neon sign on the wall, spelling the title in electric blue. */
function NeonSign({ title }: { title: string }) {
  return (
    <Box
      sx={{
        mb: { xs: 3.5, sm: 4.5 },
        maxWidth: '100%',
        px: { xs: 2.5, sm: 4 },
        py: { xs: 1.25, sm: 1.75 },
        borderRadius: '22px',
        border: `2px solid ${NEON_CORE}`,
        bgcolor: 'rgba(6, 10, 18, 0.6)',
        boxShadow: `0 0 4px ${NEON_BLUE}, 0 0 14px rgba(47, 200, 255, 0.65), 0 0 34px rgba(10, 140, 255, 0.35), inset 0 0 10px rgba(47, 200, 255, 0.45)`,
        animation: `${FLICKER} 7s linear infinite`,
        [REDUCED_MOTION]: { animation: 'none' },
      }}
    >
      <Typography
        component="h1"
        sx={{
          color: NEON_CORE,
          textShadow: NEON_TEXT_GLOW,
          fontSize: { xs: '1.9rem', sm: '2.5rem', md: '3rem' },
          fontWeight: 500,
          lineHeight: 1.15,
          letterSpacing: '0.04em',
          textAlign: 'center',
          overflowWrap: 'anywhere',
        }}
      >
        {title}
      </Typography>
    </Box>
  );
}

/** The corner pub form: a neon sign with the title above a red leather booth card. */
export function PubLoginForm(skin: LoginFormSkinProps) {
  const theme = useSceneTheme(PUB_PALETTE);
  const { text, error, loading, canSubmit, onSubmit } = skin;

  return (
    <ThemeProvider theme={theme}>
      {/* The sign may be wider than the booth card, so a long title stays on one line on wide screens. */}
      <Box sx={{ width: '100%', maxWidth: 760, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <NeonSign title={text.title} />
        <Box
          sx={{
            width: '100%',
            maxWidth: 440,
            borderRadius: '18px',
            border: `1.5px solid ${BRASS}`,
            background: LEATHER_BG,
            boxShadow: '0 20px 44px rgba(0, 0, 0, 0.6), inset 0 0 0 4px rgba(0, 0, 0, 0.22), inset 0 2px 0 rgba(255, 255, 255, 0.08)',
            px: { xs: 3, sm: 4 },
            py: { xs: 3, sm: 4 },
          }}
        >
          <Typography variant="body2" sx={{ color: '#f6dccb', textAlign: 'center', mb: 3, fontSize: '0.9rem' }}>
            {text.subtitle}
          </Typography>
          <SceneError error={error} />
          <form onSubmit={onSubmit}>
            <SceneFields skin={skin} sx={fieldSx} />
            <Button
              type="submit"
              fullWidth
              size="large"
              disabled={!canSubmit}
              sx={{
                borderRadius: '999px',
                border: `2px solid ${NEON_BLUE}`,
                bgcolor: 'rgba(0, 0, 0, 0.3)',
                color: NEON_CORE,
                fontWeight: 700,
                letterSpacing: '0.08em',
                textShadow: `0 0 6px ${NEON_BLUE}`,
                boxShadow: `0 0 8px rgba(47, 200, 255, 0.65), inset 0 0 8px rgba(47, 200, 255, 0.4)`,
                '&:hover': {
                  bgcolor: 'rgba(47, 200, 255, 0.16)',
                  boxShadow: `0 0 14px rgba(47, 200, 255, 0.85), inset 0 0 10px rgba(47, 200, 255, 0.5)`,
                },
                '&.Mui-focusVisible': { outline: '2px solid #ffffff', outlineOffset: '3px' },
                '&.Mui-disabled': {
                  color: 'rgba(232, 251, 255, 0.6)',
                  borderColor: 'rgba(95, 220, 255, 0.4)',
                  boxShadow: 'none',
                  textShadow: 'none',
                },
              }}
            >
              <SubmitContent loading={loading} label={text.buttonLabel} />
            </Button>
          </form>
        </Box>
      </Box>
    </ThemeProvider>
  );
}
