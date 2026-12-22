import { Fragment } from 'react';
import { Link as RouterLink } from 'react-router-dom';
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
import { shortcutGroups } from './keyboardShortcuts';
import { useShortcutsStore } from './shortcutsStore';
import { useShortcutBindingsStore } from './bindingsStore';
import { bindingSteps, chordLabels, formatBinding, isMacPlatform, parseChord } from './bindings';
import { GO_PREFIX_ID, KEYBOARD_SETTINGS_PATH, SEARCH_PALETTE_ID, isAlwaysOnPaletteBinding } from './shortcutDefinitions';
import { BindingChips, Key } from './ShortcutKeys';

const MAC = isMacPlatform();

/** Lists every shortcut with its keys in effect; turns single-key shortcuts off and on. */
export function KeyboardShortcutsDialog() {
  const open = useShortcutsStore((s) => s.dialogOpen);
  const enabled = useShortcutsStore((s) => s.enabled);
  const setOpen = useShortcutsStore((s) => s.setDialogOpen);
  const setEnabled = useShortcutsStore((s) => s.setEnabled);
  const bindings = useShortcutBindingsStore((s) => s.effective);
  const close = () => setOpen(false);
  const palette = bindings[SEARCH_PALETTE_ID];

  return (
    <Dialog open={open} onClose={close} maxWidth="xs" fullWidth aria-labelledby="keyboard-shortcuts-title">
      <DialogTitle id="keyboard-shortcuts-title">Keyboard shortcuts</DialogTitle>
      <DialogContent dividers>
        {!enabled && (
          <Alert severity="info" sx={{ mb: 2 }}>
            {palette && isAlwaysOnPaletteBinding(palette)
              ? `Shortcuts are off. ${formatBinding(palette, MAC)} search still works.`
              : 'Shortcuts are off.'}
          </Alert>
        )}
        {shortcutGroups(bindings).map((group) => (
          <Box key={group.title} component="section" sx={{ mb: 2, '&:last-of-type': { mb: 0 } }}>
            <Typography variant="overline" component="h3" color="text.secondary" sx={{ lineHeight: 2 }}>
              {group.title}
            </Typography>
            <Box
              component="dl"
              sx={{
                m: 0,
                display: 'grid',
                // Same key column in every group; wider when a binding needs it.
                gridTemplateColumns: 'minmax(7.5rem, max-content) 1fr',
                columnGap: 2,
                rowGap: 0.75,
              }}
            >
              {group.shortcuts.map((s) => (
                <Fragment key={s.id ?? s.description}>
                  <Box component="dt" sx={{ display: 'flex', alignItems: 'center' }}>
                    <BindingChips binding={s.binding} mac={MAC} />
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
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button component={RouterLink} to={KEYBOARD_SETTINGS_PATH} onClick={close}>
            Customize…
          </Button>
          <Button onClick={close} variant="contained">
            Close
          </Button>
        </Box>
      </DialogActions>
    </Dialog>
  );
}

/** A chord in the short form the hint uses: bare letters stay lower case (`g`, `d`). */
function compactChord(chord: string): string {
  const parsed = parseChord(chord);
  if (parsed && !parsed.mod && !parsed.alt && !parsed.shift && parsed.key.length === 1) return parsed.key;
  return chordLabels(chord, MAC).join('+');
}

/** Small bottom-left hint while a sequence prefix (`g`) waits for its second key. */
export function GoShortcutHint() {
  const pending = useShortcutsStore((s) => s.goPending);
  const pendingPrefix = useShortcutsStore((s) => s.pendingPrefix);
  const bindings = useShortcutBindingsStore((s) => s.effective);
  const prefix = pendingPrefix ?? bindings[GO_PREFIX_ID];
  const seconds = prefix
    ? Object.values(bindings).flatMap((binding) => {
        if (!binding) return [];
        const steps = bindingSteps(binding);
        return steps.length > 1 && steps[0] === prefix ? [compactChord(steps[1])] : [];
      })
    : [];
  return (
    <Snackbar
      open={pending && prefix !== null}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      message={
        <span>
          <Key>{prefix ? compactChord(prefix) : ''}</Key>… then{' '}
          <Box component="span" sx={{ fontFamily: 'monospace' }}>{seconds.join(' ')}</Box>
        </span>
      }
      slotProps={{ content: { sx: { minWidth: 0 } } }}
    />
  );
}
