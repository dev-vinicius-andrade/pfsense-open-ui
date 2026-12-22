import { Box, ButtonBase, CircularProgress, Typography } from '@mui/material';
import { ThemeProvider } from '@mui/material/styles';
import { useSceneTheme } from '../sceneTheme';
import { SceneError, SceneFields } from '../SceneFormParts';
import type { LoginFormSkinProps } from '../types';
import { GoldFrame } from './GoldFrame';
import { GOLD_DARK, GOLD_LIGHT, PURPLE_DOOR_PALETTE } from './palette';

const fieldSx = {
  '& .MuiOutlinedInput-root': { bgcolor: 'rgba(0, 0, 0, 0.28)' },
  '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(241, 212, 74, 0.6)' },
  '& .MuiOutlinedInput-root:hover .MuiOutlinedInput-notchedOutline': { borderColor: GOLD_LIGHT },
  '& .MuiInputLabel-root': { color: '#e4dbf2' },
  '& .MuiInputLabel-root.Mui-focused': { color: GOLD_LIGHT },
  '& input:-webkit-autofill': {
    WebkitBoxShadow: '0 0 0 100px #21152f inset',
    WebkitTextFillColor: '#ffffff',
    caretColor: '#ffffff',
  },
} as const;

const BELL_BRASS = `radial-gradient(circle at 34% 28%, #fff8d2 0%, ${GOLD_LIGHT} 20%, #c9a227 50%, #8a6510 84%, #5e430a 100%)`;
const BUTTON_BRASS = `radial-gradient(circle at 38% 32%, #fffbe6 0%, #f6e07a 30%, ${GOLD_DARK} 78%, #7d5e0c 100%)`;

/** The round brass doorbell that submits the form; its label sits underneath. */
function Doorbell({ label, loading, disabled }: { label: string; loading: boolean; disabled: boolean }) {
  return (
    <ButtonBase
      type="submit"
      disabled={disabled}
      focusRipple
      sx={{
        mt: { xs: 3, sm: 3.5 },
        p: 1.25,
        borderRadius: '18px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 1.5,
        color: '#ffffff',
        '&.Mui-focusVisible': { outline: '3px solid #ffffff', outlineOffset: '2px' },
        '&:hover .bell': { filter: 'brightness(1.07)' },
        '&:active .bell-button': {
          transform: 'translateY(1px) scale(0.97)',
          boxShadow: 'inset 0 2px 5px rgba(60, 40, 0, 0.6)',
        },
        '&.Mui-disabled .bell': { filter: 'saturate(0.55) brightness(0.85)' },
        '&.Mui-disabled .bell-label': { opacity: 0.8 },
      }}
    >
      <Box
        aria-hidden
        className="bell"
        sx={{
          position: 'relative',
          width: 78,
          height: 78,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          background: BELL_BRASS,
          boxShadow: `0 0 0 5px ${GOLD_DARK}, 0 0 0 7px #5e430a, 0 8px 16px rgba(25, 8, 45, 0.55)`,
          // The gloss on the top left of the plate.
          '&::after': {
            content: '""',
            position: 'absolute',
            left: '16%',
            top: '11%',
            width: '38%',
            height: '24%',
            borderRadius: '50%',
            background: 'radial-gradient(ellipse at center, rgba(255, 255, 245, 0.85), rgba(255, 255, 245, 0))',
            transform: 'rotate(-28deg)',
          },
        }}
      >
        <Box
          className="bell-button"
          sx={{
            position: 'relative',
            zIndex: 1,
            width: 36,
            height: 36,
            borderRadius: '50%',
            display: 'grid',
            placeItems: 'center',
            background: BUTTON_BRASS,
            boxShadow: 'inset 0 2px 3px rgba(255, 255, 240, 0.7), inset 0 -3px 4px rgba(60, 40, 0, 0.45), 0 2px 3px rgba(40, 20, 0, 0.5)',
            transition: 'transform 80ms ease-out',
          }}
        >
          {loading && <CircularProgress size={22} thickness={5} sx={{ color: '#3a2a05' }} />}
        </Box>
      </Box>
      <Box
        component="span"
        className="bell-label"
        sx={{ fontWeight: 700, fontSize: '1rem', letterSpacing: '0.03em', textShadow: '0 1px 2px rgba(30, 10, 50, 0.6)' }}
      >
        {label}
      </Box>
    </ButtonBase>
  );
}

/** The purple door form: fields on dark glass inside a golden frame, and the doorbell below it. */
export function PurpleDoorLoginForm(skin: LoginFormSkinProps) {
  const theme = useSceneTheme(PURPLE_DOOR_PALETTE);
  const { text, error, loading, canSubmit, onSubmit } = skin;

  return (
    <ThemeProvider theme={theme}>
      <Box
        component="form"
        onSubmit={onSubmit}
        sx={{ width: '100%', maxWidth: 500, display: 'flex', flexDirection: 'column', alignItems: 'center' }}
      >
        <Box sx={{ position: 'relative', width: '100%', p: { xs: '22px', sm: '28px' } }}>
          <Box
            sx={{
              borderRadius: { xs: '14px', sm: '20px' },
              background: [
                'linear-gradient(135deg, rgba(255, 255, 255, 0.12) 0%, rgba(255, 255, 255, 0) 38%)',
                'linear-gradient(160deg, rgba(28, 16, 44, 0.86), rgba(16, 9, 26, 0.94))',
              ].join(', '),
              backdropFilter: 'blur(4px)',
              boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.08), inset 0 10px 24px rgba(0, 0, 0, 0.35)',
              px: { xs: 2.5, sm: 4 },
              pt: { xs: 3, sm: 3.5 },
              pb: { xs: 1, sm: 1.5 },
            }}
          >
            <Box sx={{ textAlign: 'center', mb: 3 }}>
              <Typography
                component="h1"
                sx={{ color: GOLD_LIGHT, fontWeight: 700, fontSize: { xs: '1.3rem', sm: '1.5rem' }, lineHeight: 1.25, mb: 0.75 }}
              >
                {text.title}
              </Typography>
              <Typography variant="body2" sx={{ color: '#e4dbf2' }}>
                {text.subtitle}
              </Typography>
            </Box>
            <SceneError error={error} />
            <SceneFields skin={skin} sx={fieldSx} />
          </Box>
          <GoldFrame />
        </Box>
        <Doorbell label={text.buttonLabel} loading={loading} disabled={!canSubmit} />
      </Box>
    </ThemeProvider>
  );
}
