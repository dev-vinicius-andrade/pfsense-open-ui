import { useCallback, useId, useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Chip,
  Link,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Grid,
  List,
  ListItem,
  ListItemText,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import DownloadIcon from '@mui/icons-material/Download';
import { STARTERS } from '@/packs/starters';
import { starterToToml } from '@/packs/starterToml';
import type { StarterDefinition } from '@/packs/starters/types';
import {
  applyStarter,
  countPages,
  countViews,
  densityLabel,
  formatApplySummary,
  starterCustomPages,
  type StarterApplyMode,
} from './starterHelpers';

interface ApplyOutcome {
  severity: 'success' | 'error';
  message: string;
}

export function StartersTab() {
  const navigate = useNavigate();
  const [previewId, setPreviewId] = useState<string | null>(null);
  // `pending` outlives `confirmOpen` so the dialog keeps its text while it fades out.
  const [pending, setPending] = useState<{ def: StarterDefinition; mode: StarterApplyMode } | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [outcome, setOutcome] = useState<ApplyOutcome | null>(null);

  const previewDef = STARTERS.find((s) => s.id === previewId) ?? null;

  const requestApply = useCallback((def: StarterDefinition, mode: StarterApplyMode) => {
    setPending({ def, mode });
    setConfirmOpen(true);
  }, []);

  const confirmApply = useCallback(() => {
    if (!pending) return;
    try {
      const summary = applyStarter(pending.def, pending.mode);
      setOutcome({ severity: 'success', message: formatApplySummary(pending.def.name, summary) });
    } catch (e) {
      setOutcome({
        severity: 'error',
        message: `Could not apply ${pending.def.name}: ${e instanceof Error ? e.message : String(e)}`,
      });
    }
    setConfirmOpen(false);
    setPreviewId(null);
  }, [pending]);

  return (
    <Box sx={{ py: 3 }}>
      <Typography variant="h6" component="h2" gutterBottom>
        Built-in setups
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Pick the setup closest to how you work. Applying changes layouts, pages, navigation and density; you can still
        customise everything afterwards, and the Layout Packs section can export what you end up with. The sign-in
        screen is yours too: see{' '}
        <Link component={RouterLink} to="/ui-preferences?tab=branding">Branding &amp; login</Link>.
      </Typography>

      {outcome && (
        <Alert
          // Applying from a card further down would otherwise leave the result off-screen.
          ref={(el: HTMLDivElement | null) => el?.scrollIntoView?.({ block: 'nearest' })}
          severity={outcome.severity}
          onClose={() => setOutcome(null)}
          sx={{ mb: 3 }}
          action={
            outcome.severity === 'success' ? (
              <Button color="inherit" size="small" onClick={() => navigate('/dashboard')}>
                Go to dashboard
              </Button>
            ) : undefined
          }
        >
          {outcome.message}
        </Alert>
      )}

      <Grid container spacing={2}>
        {STARTERS.map((def) => (
          <Grid size={{ xs: 12, md: 4 }} key={def.id}>
            <StarterCard
              def={def}
              onPreview={() => setPreviewId(def.id)}
              onApply={(mode) => requestApply(def, mode)}
            />
          </Grid>
        ))}
      </Grid>

      {previewDef && (
        <StarterPreviewDialog
          def={previewDef}
          onClose={() => setPreviewId(null)}
          onApply={(mode) => requestApply(previewDef, mode)}
        />
      )}

      <ApplyConfirmDialog
        open={confirmOpen}
        pending={pending}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={confirmApply}
      />
    </Box>
  );
}

function StarterCard({
  def,
  onPreview,
  onApply,
}: {
  def: StarterDefinition;
  onPreview: () => void;
  onApply: (mode: StarterApplyMode) => void;
}) {
  const titleId = useId();
  const density = densityLabel(def);
  const pages = countPages(def);
  const views = countViews(def);

  return (
    <Card
      variant="outlined"
      component="section"
      aria-labelledby={titleId}
      sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}
    >
      <CardContent sx={{ flexGrow: 1 }}>
        <Typography id={titleId} variant="subtitle1" component="h3" sx={{ fontWeight: 600 }}>
          {def.name}
        </Typography>
        <Typography variant="body2" sx={{ mb: 1 }}>
          {def.tagline}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          {def.audience}
        </Typography>
        <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap', mb: 1.5 }}>
          {density && <Chip label={density} size="small" variant="outlined" />}
          <Chip label={`${pages} ${pages === 1 ? 'page' : 'pages'}`} size="small" variant="outlined" />
          <Chip label={`${views} ${views === 1 ? 'view' : 'views'}`} size="small" variant="outlined" />
        </Stack>
        <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 0.5 }}>
          What changes
        </Typography>
        <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
          {def.highlights.map((h) => (
            <Typography component="li" variant="body2" key={h}>
              {h}
            </Typography>
          ))}
        </Box>
      </CardContent>
      <CardActions disableSpacing sx={{ px: 2, pb: 2, flexWrap: 'wrap', gap: 1 }}>
        <Button size="small" variant="outlined" onClick={onPreview} aria-label={`Preview details of ${def.name}`}>
          Preview details
        </Button>
        <ApplyButtons def={def} onApply={onApply} />
      </CardActions>
    </Card>
  );
}

function ApplyButtons({ def, onApply }: { def: StarterDefinition; onApply: (mode: StarterApplyMode) => void }) {
  return (
    <>
      <Button
        size="small"
        variant="contained"
        onClick={() => onApply('merge')}
        aria-label={`Merge ${def.name} into my setup`}
      >
        Merge into my setup
      </Button>
      <Button
        size="small"
        color="warning"
        onClick={() => onApply('replace')}
        aria-label={`Replace my setup with ${def.name}`}
      >
        Replace my setup
      </Button>
    </>
  );
}

function StarterPreviewDialog({
  def,
  onClose,
  onApply,
}: {
  def: StarterDefinition;
  onClose: () => void;
  onApply: (mode: StarterApplyMode) => void;
}) {
  const titleId = useId();
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const customPages = starterCustomPages(def);

  const toml = useMemo(() => {
    try {
      return { text: starterToToml(def), error: null };
    } catch (e) {
      return { text: '', error: e instanceof Error ? e.message : String(e) };
    }
  }, [def]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(toml.text);
      setCopyError(null);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopyError('Copy failed. Select the text and copy it manually.');
    }
  };

  const handleDownload = () => {
    const url = URL.createObjectURL(new Blob([toml.text], { type: 'application/toml' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${def.id}-starter.toml`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open onClose={onClose} maxWidth="md" fullWidth aria-labelledby={titleId}>
      <DialogTitle id={titleId}>{def.name}</DialogTitle>
      <DialogContent dividers>
        <Typography variant="subtitle2" component="h3" gutterBottom>
          Who it is for
        </Typography>
        <Typography variant="body2" sx={{ mb: 2 }}>
          {def.audience}
        </Typography>

        <Typography variant="subtitle2" component="h3" gutterBottom>
          What changes
        </Typography>
        <Box component="ul" sx={{ mt: 0, mb: 2, pl: 2.5 }}>
          {def.highlights.map((h) => (
            <Typography component="li" variant="body2" key={h}>
              {h}
            </Typography>
          ))}
        </Box>

        {def.note && (
          <Alert severity="info" sx={{ mb: 2 }}>
            {def.note}
          </Alert>
        )}

        <Typography variant="subtitle2" component="h3" gutterBottom>
          Custom pages
        </Typography>
        {customPages.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            This starter adds no custom pages.
          </Typography>
        ) : (
          <List dense disablePadding sx={{ mb: 2 }} aria-label={`Custom pages in ${def.name}`}>
            {customPages.map((page) => (
              <ListItem key={page.id} disableGutters>
                <ListItemText
                  primary={page.title}
                  secondary={page.path}
                  slotProps={{ secondary: { sx: { fontFamily: 'monospace' } } }}
                />
              </ListItem>
            ))}
          </List>
        )}

        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
          <Typography variant="subtitle2" component="h3" sx={{ flexGrow: 1 }}>
            TOML
          </Typography>
          <Button
            size="small"
            variant="outlined"
            startIcon={<ContentCopyIcon />}
            onClick={() => void handleCopy()}
            disabled={!toml.text}
            aria-label={`Copy ${def.name} TOML`}
          >
            {copied ? 'Copied' : 'Copy'}
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<DownloadIcon />}
            onClick={handleDownload}
            disabled={!toml.text}
            aria-label={`Download ${def.name} as .toml`}
          >
            Download .toml
          </Button>
        </Stack>
        {copyError && (
          <Alert severity="warning" sx={{ mb: 1 }}>
            {copyError}
          </Alert>
        )}
        {toml.error ? (
          <Alert severity="error">Could not build the TOML preview: {toml.error}</Alert>
        ) : (
          <Paper
            variant="outlined"
            component="pre"
            tabIndex={0}
            aria-label={`${def.name} TOML preview`}
            sx={{ m: 0, p: 2, maxHeight: 320, overflow: 'auto', fontFamily: 'monospace', fontSize: 13, whiteSpace: 'pre' }}
          >
            {toml.text}
          </Paper>
        )}
      </DialogContent>
      <DialogActions disableSpacing sx={{ flexWrap: 'wrap', gap: 1 }}>
        <Button onClick={onClose}>Close</Button>
        <ApplyButtons def={def} onApply={onApply} />
      </DialogActions>
    </Dialog>
  );
}

function ApplyConfirmDialog({
  open,
  pending,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  pending: { def: StarterDefinition; mode: StarterApplyMode } | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const titleId = useId();
  const replace = pending?.mode === 'replace';
  const name = pending?.def.name ?? '';
  const settings = pending?.def.pack.theme ? 'theme, navigation and density settings' : 'navigation and density settings';

  return (
    <Dialog open={open && pending !== null} onClose={onCancel} aria-labelledby={titleId}>
      <DialogTitle id={titleId}>{replace ? `Replace your setup with ${name}?` : `Merge ${name} into your setup?`}</DialogTitle>
      <DialogContent>
        <DialogContentText>
          {replace
            ? `All your saved page layouts and custom pages are removed and replaced by those of ${name}. Your saved views for the pages it covers are replaced too (views of other pages are kept), and its ${settings} overwrite yours. This cannot be undone.`
            : `Your existing layouts, pages and views stay as they are. ${name} adds its layouts for pages that have none yet, adds its pages and views alongside yours, and applies its ${settings}.`}
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>Cancel</Button>
        <Button onClick={onConfirm} color={replace ? 'warning' : 'primary'} variant="contained">
          {replace ? 'Replace' : 'Merge'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
