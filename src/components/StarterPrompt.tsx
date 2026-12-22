import { useId, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  CardActions,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Grid,
  Typography,
} from '@mui/material';
import { STARTERS } from '@/packs/starters';
import type { StarterDefinition } from '@/packs/starters/types';
import { useAuthStore } from '@/auth/authStore';
import { useUiStore } from '@/stores/uiStore';
import {
  STARTER_PROMPT_DISMISSED,
  applyStarter,
  isStarterPromptEligible,
  saveStarterDecision,
} from '@/pages/settings/starterHelpers';

interface StarterPromptProps {
  /** Called after a starter was applied, so the shell can re-mount the current page. */
  onApplied?: () => void;
}

/**
 * First-login dialog offering the starter setups. Shown once to a fresh user
 * (no saved layouts, no earlier decision); the choice is kept in localStorage.
 */
export function StarterPrompt({ onApplied }: StarterPromptProps) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const layoutEditMode = useUiStore((s) => s.layoutEditMode);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const titleId = useId();
  const descriptionId = useId();
  // Decided once per mount: a layout saved later in the session must not make the prompt vanish mid-read,
  // and a user who already customised something before mount is not fresh.
  const [eligible, setEligible] = useState(isStarterPromptEligible);
  const [error, setError] = useState<string | null>(null);

  const open = eligible && isAuthenticated && !layoutEditMode && pathname !== '/login';

  const dismiss = () => {
    saveStarterDecision(STARTER_PROMPT_DISMISSED);
    setEligible(false);
  };

  const handleApply = (def: StarterDefinition) => {
    try {
      applyStarter(def, 'merge');
      setEligible(false);
      onApplied?.();
    } catch (e) {
      setError(`Could not apply ${def.name}: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const handleBrowse = () => {
    dismiss();
    navigate('/ui-preferences?tab=starters');
  };

  return (
    <Dialog
      open={open}
      onClose={dismiss}
      maxWidth="md"
      fullWidth
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
    >
      <DialogTitle id={titleId}>How do you use your firewall?</DialogTitle>
      <DialogContent>
        <DialogContentText id={descriptionId} sx={{ mb: 2 }}>
          Pick a starter setup to arrange pages, navigation and density for the way you work. You can change
          everything afterwards.
        </DialogContentText>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        <Grid container spacing={2}>
          {STARTERS.map((def) => (
            <Grid size={{ xs: 12, sm: 4 }} key={def.id}>
              <StarterChoiceCard def={def} onApply={() => handleApply(def)} />
            </Grid>
          ))}
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleBrowse}>Browse in UI Preferences</Button>
        <Button onClick={dismiss}>Not now</Button>
      </DialogActions>
    </Dialog>
  );
}

function StarterChoiceCard({ def, onApply }: { def: StarterDefinition; onApply: () => void }) {
  const nameId = useId();
  return (
    <Card
      variant="outlined"
      component="section"
      aria-labelledby={nameId}
      sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}
    >
      <CardContent sx={{ flexGrow: 1 }}>
        <Typography id={nameId} variant="subtitle1" component="h3" sx={{ fontWeight: 600 }}>
          {def.name}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {def.tagline}
        </Typography>
      </CardContent>
      <CardActions sx={{ px: 2, pb: 2 }}>
        <Button size="small" variant="contained" onClick={onApply} aria-label={`Apply the ${def.name} setup`}>
          Apply this setup
        </Button>
      </CardActions>
    </Card>
  );
}
