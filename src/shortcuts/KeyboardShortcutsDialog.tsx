import { Fragment } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Snackbar,
  Typography,
} from '@mui/material';
import { GO_TARGETS, shortcutGroups } from './keyboardShortcuts';
import { useShortcutsStore } from './shortcutsStore';

const isMac = typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/.test(navigator.platform);
const MOD_KEY = isMac ? '⌘' : 'Ctrl';

function Key({ children }: { children: string }) {
  return (
    <Box
      component="kbd"
      sx={{
        display: 'inline-block',
        minWidth: 22,
        px: 0.75,
        py: 0.125,
        borderRadius: 0.75,
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: 'action.hover',
        fontFamily: 'monospace',
        fontSize: '0.75rem',
        lineHeight: 1.6,
        textAlign: 'center',
      }}
    >
      {children}
    </Box>
  );
}

/** Lists every shortcut; the only place to turn single-key shortcuts off and on. */
export function KeyboardShortcutsDialog() {
  const open = useShortcutsStore((s) => s.dialogOpen);
  const enabled = useShortcutsStore((s) => s.enabled);
  const setOpen = useShortcutsStore((s) => s.setDialogOpen);
  const setEnabled = useShortcutsStore((s) => s.setEnabled);
  const close = () => setOpen(false);

  return (
    <Dialog open={open} onClose={close} maxWidth="xs" fullWidth aria-labelledby="keyboard-shortcuts-title">
      <DialogTitle id="keyboard-shortcuts-title">Keyboard shortcuts</DialogTitle>
      <DialogContent dividers>
        {!enabled && (
          <Alert severity="info" sx={{ mb: 2 }}>
            Shortcuts are off. {MOD_KEY}+K search still works.
          </Alert>
        )}
        {shortcutGroups(MOD_KEY).map((group) => (
          <Box key={group.title} component="section" sx={{ mb: 2, '&:last-of-type': { mb: 0 } }}>
            <Typography variant="overline" component="h3" color="text.secondary" sx={{ lineHeight: 2 }}>
              {group.title}
            </Typography>
            <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: '7.5rem 1fr' /* same key column in every group */, columnGap: 2, rowGap: 0.75 }}>
              {group.shortcuts.map((s) => (
                <Fragment key={`${s.keys.join('+')}-${s.description}`}>
                  <Box component="dt" sx={{ display: 'flex', gap: 0.5, alignItems: 'center', whiteSpace: 'nowrap' }}>
                    {s.keys.map((k, i) => (
                      <Fragment key={k + i}>
                        {i > 0 && (
                          <Typography component="span" variant="caption" color="text.secondary">
                            {group.sequence ? 'then' : '+'}
                          </Typography>
                        )}
                        <Key>{k}</Key>
                      </Fragment>
                    ))}
                  </Box>
                  <Box component="dd" sx={{ m: 0, alignSelf: 'center' }}>
                    <Typography variant="body2">{s.description}</Typography>
                  </Box>
                </Fragment>
              ))}
            </Box>
          </Box>
        ))}
      </DialogContent>
      <DialogActions sx={{ justifyContent: 'space-between' }}>
        <Button onClick={() => setEnabled(!enabled)} color={enabled ? 'inherit' : 'primary'}>
          {enabled ? 'Turn shortcuts off' : 'Turn shortcuts on'}
        </Button>
        <Button onClick={close} variant="contained">
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}

const GO_KEYS = GO_TARGETS.map((t) => t.key).join(' ');

/** Small bottom-left hint while `g` waits for its second key. */
export function GoShortcutHint() {
  const pending = useShortcutsStore((s) => s.goPending);
  return (
    <Snackbar
      open={pending}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      message={
        <span>
          <Key>g</Key>… then <Box component="span" sx={{ fontFamily: 'monospace' }}>{GO_KEYS}</Box>
        </span>
      }
      slotProps={{ content: { sx: { minWidth: 0 } } }}
    />
  );
}
