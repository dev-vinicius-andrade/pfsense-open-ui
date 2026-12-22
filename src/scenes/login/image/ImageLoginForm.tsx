import { Box, Button, Card, CardContent, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import SecurityIcon from '@mui/icons-material/Security';
import { SceneError, SceneFields, SubmitContent } from '../SceneFormParts';
import { guardedCardAlpha } from './cardAlpha';
import type { LoginFormSkinProps } from '../types';

/**
 * Card opacity over the picture. At 0.88 the theme's paper colour dominates whatever is behind it,
 * so the theme's text keeps its contrast on a white or a black picture alike.
 */
export const FROSTED_CARD_ALPHA = 0.88;

const BLUR = 'blur(14px) saturate(120%)';

/**
 * The stock sign-in card as frosted glass, for the `image` scene and (`guarded`) every scene without a form
 * of its own. Solid paper where blur is unsupported.
 */
export function ImageLoginForm({ guarded = false, ...skin }: LoginFormSkinProps & { guarded?: boolean }) {
  const { text, loading, canSubmit, onSubmit, error } = skin;
  return (
    <Card
      data-testid="image-login-card"
      elevation={8}
      sx={(theme) => ({
        maxWidth: 420,
        width: '100%',
        mx: 2,
        bgcolor: alpha(theme.palette.background.paper, guarded ? guardedCardAlpha(theme.palette, FROSTED_CARD_ALPHA) : FROSTED_CARD_ALPHA),
        backdropFilter: BLUR,
        WebkitBackdropFilter: BLUR,
        border: `1px solid ${alpha(theme.palette.common.white, theme.palette.mode === 'dark' ? 0.12 : 0.5)}`,
        '@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))': {
          bgcolor: 'background.paper',
        },
      })}
    >
      <CardContent sx={{ p: 4 }}>
        <Box sx={{ textAlign: 'center', mb: 3 }}>
          <SecurityIcon sx={{ fontSize: 48, color: 'primary.main', mb: 1 }} />
          <Typography variant="h5" sx={{ fontWeight: 700 }}>
            {text.title}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {text.subtitle}
          </Typography>
        </Box>

        <SceneError error={error} />

        <form onSubmit={onSubmit}>
          <SceneFields skin={skin} />
          <Button type="submit" variant="contained" fullWidth size="large" disabled={!canSubmit}>
            <SubmitContent loading={loading} label={text.buttonLabel} />
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
