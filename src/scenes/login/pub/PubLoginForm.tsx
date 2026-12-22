import { useMemo } from 'react';
import { Box, Button, Typography } from '@mui/material';
import { ThemeProvider, keyframes } from '@mui/material/styles';
import { REDUCED_MOTION, useSceneTheme } from '../sceneTheme';
import { SceneError, SceneFields, SubmitContent } from '../SceneFormParts';
import type { LoginFormSkinProps } from '../types';
import { BRASS, LEATHER, PUB_PALETTE, neonColours, type NeonColours } from './palette';

// Two short dips in seven seconds: a tired tube, well under any flash threshold.
const FLICKER = keyframes`
  0%, 40%, 43%, 71%, 73.5%, 100% { opacity: 1; }
  41.5% { opacity: 0.78; }
  72% { opacity: 0.88; }
`;

// Channel-tufted leather: vertical pleats with a soft bulge each, and a sheen from the lamps.
const LEATHER_BG = [
  'radial-gradient(ellipse 90% 60% at 30% 0%, rgba(255, 220, 190, 0.1), transparent 70%)',
  'repeating-linear-gradient(90deg, rgba(0, 0, 0, 0.28) 0 2px, rgba(255, 255, 255, 0.05) 2px 4px, rgba(255, 255, 255, 0.03) 4px 22px, rgba(0, 0, 0, 0.14) 22px 46px)',
  `linear-gradient(180deg, #6a1c1a, ${LEATHER} 60%, #4a1110)`,
].join(', ');

const fieldSx = (neon: string) =>
  ({
    '& .MuiOutlinedInput-root': { bgcolor: 'rgba(24, 4, 4, 0.6)' },
    '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(246, 220, 203, 0.55)' },
    '& .MuiOutlinedInput-root:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#f6dccb' },
    '& .MuiInputLabel-root': { color: '#f6dccb' },
    '& .MuiInputLabel-root.Mui-focused': { color: neon },
    '& input:-webkit-autofill': {
      WebkitBoxShadow: '0 0 0 100px #2a0b0a inset',
      WebkitTextFillColor: '#ffffff',
      caretColor: '#ffffff',
    },
  }) as const;

/** The neon sign on the wall, spelling the title in the neon colour (electric blue by default). */
function NeonSign({ title, colours }: { title: string; colours: NeonColours }) {
  return (
    <Box
      sx={{
        mb: { xs: 3.5, sm: 4.5 },
        maxWidth: '100%',
        px: { xs: 2.5, sm: 4 },
        py: { xs: 1.25, sm: 1.75 },
        borderRadius: '22px',
        border: `2px solid ${colours.core}`,
        bgcolor: 'rgba(6, 10, 18, 0.6)',
        boxShadow: colours.signShadow,
        animation: `${FLICKER} 7s linear infinite`,
        [REDUCED_MOTION]: { animation: 'none' },
      }}
    >
      <Typography
        component="h1"
        sx={{
          color: colours.core,
          textShadow: colours.signTextShadow,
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
  const { text, accent, error, loading, canSubmit, onSubmit } = skin;
  const colours = useMemo(() => neonColours(accent), [accent]);
  const fields = useMemo(() => fieldSx(colours.neon), [colours]);
  const theme = useSceneTheme(PUB_PALETTE, colours.neon === PUB_PALETTE.primary ? undefined : colours.neon);

  return (
    <ThemeProvider theme={theme}>
      {/* The sign may be wider than the booth card, so a long title stays on one line on wide screens. */}
      <Box sx={{ width: '100%', maxWidth: 760, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <NeonSign title={text.title} colours={colours} />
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
            <SceneFields skin={skin} sx={fields} />
            <Button
              type="submit"
              fullWidth
              size="large"
              disabled={!canSubmit}
              sx={{
                borderRadius: '999px',
                border: `2px solid ${colours.neon}`,
                bgcolor: 'rgba(0, 0, 0, 0.3)',
                color: colours.core,
                fontWeight: 700,
                letterSpacing: '0.08em',
                textShadow: colours.buttonTextShadow,
                boxShadow: colours.buttonShadow,
                '&:hover': {
                  bgcolor: colours.buttonHoverBg,
                  boxShadow: colours.buttonHoverShadow,
                },
                '&.Mui-focusVisible': { outline: '2px solid #ffffff', outlineOffset: '3px' },
                '&.Mui-disabled': {
                  color: colours.buttonDisabledText,
                  borderColor: colours.buttonDisabledBorder,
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
