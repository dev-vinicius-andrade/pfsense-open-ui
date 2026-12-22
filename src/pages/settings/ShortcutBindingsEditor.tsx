import { Fragment, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import {
  Alert,
  Box,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { chordFromEvent, chordToString, formatBinding, isMacPlatform, isNamedKey, isReservedChord } from '@/shortcuts/bindings';
import { useShortcutBindingsStore } from '@/shortcuts/bindingsStore';
import { useShortcutsStore } from '@/shortcuts/shortcutsStore';
import { BindingChips } from '@/shortcuts/ShortcutKeys';
import {
  CAPTURE_SEQUENCE_PAUSE_MS,
  GO_PREFIX_ID,
  SHORTCUT_DEFINITIONS,
  SHORTCUT_GROUP_TITLES,
  checkBindingChange,
  defaultBindingFor,
  getShortcutDefinition,
  shortcutDisplayName,
  type BindingCheck,
  type ShortcutGroupId,
} from '@/shortcuts/shortcutDefinitions';

const MAC = isMacPlatform();

const visuallyHidden = {
  border: 0,
  clip: 'rect(0 0 0 0)',
  height: '1px',
  margin: '-1px',
  overflow: 'hidden',
  padding: 0,
  position: 'absolute',
  whiteSpace: 'nowrap',
  width: '1px',
} as const;

type FailedCheck = Exclude<BindingCheck, { ok: true }>;

interface Capture {
  id: string;
  /** The first key of a possible two-step shortcut, waiting for a second key or the pause. */
  first: string | null;
}

interface Problem {
  id: string;
  binding: string | null;
  check: FailedCheck;
}

const GROUP_IDS = Object.keys(SHORTCUT_GROUP_TITLES) as ShortcutGroupId[];

/**
 * UI Preferences → Keyboard shortcuts: change, unbind or reset each shortcut. "Change"
 * records the next keys pressed: a combination (`Ctrl+J`), a single key (kept after a short
 * pause) or two keys one after the other (`G` then `X`).
 */
export function ShortcutBindingsEditor() {
  const overrides = useShortcutBindingsStore((s) => s.overrides);
  const effective = useShortcutBindingsStore((s) => s.effective);
  const setOverrides = useShortcutBindingsStore((s) => s.setOverrides);
  const resetAllBindings = useShortcutBindingsStore((s) => s.resetAll);
  const enabled = useShortcutsStore((s) => s.enabled);
  const setEnabled = useShortcutsStore((s) => s.setEnabled);

  const [capture, setCapture] = useState<Capture | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const pauseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Set when a recorded key went down, so its keyup does not also click the button. */
  const swallowKeyUp = useRef(false);
  const changeButtons = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(
    () => () => {
      if (pauseTimer.current !== null) clearTimeout(pauseTimer.current);
    },
    [],
  );

  const clearPauseTimer = () => {
    if (pauseTimer.current === null) return;
    clearTimeout(pauseTimer.current);
    pauseTimer.current = null;
  };

  /** Checks and saves a change; on a clash or a reserved key shows why instead. */
  const apply = (id: string, binding: string | null, extraPatch: Record<string, string | null> = {}) => {
    const check = checkBindingChange(useShortcutBindingsStore.getState().overrides, id, binding, extraPatch, MAC);
    if (!check.ok) {
      setProblem({ id, binding, check });
      setAnnouncement(check.message);
      return;
    }
    setOverrides(check.overrides);
    setProblem(null);
    const now = useShortcutBindingsStore.getState().effective[id];
    setAnnouncement(
      now
        ? `${shortcutDisplayName(id)} is now ${formatBinding(now, MAC)}.`
        : `${shortcutDisplayName(id)} has no shortcut now.`,
    );
    // Unbind and Reset can become disabled; keep focus in the row.
    changeButtons.current[id]?.focus();
  };

  const startCapture = (id: string) => {
    clearPauseTimer();
    setProblem(null);
    setCapture({ id, first: null });
    setAnnouncement(`Press the new keys for ${shortcutDisplayName(id)}. Esc cancels.`);
    changeButtons.current[id]?.focus();
  };

  const cancelCapture = () => {
    clearPauseTimer();
    setCapture(null);
    setAnnouncement('Change cancelled.');
  };

  const finishCapture = (id: string, binding: string) => {
    clearPauseTimer();
    setCapture(null);
    apply(id, binding);
  };

  const handleCaptureKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, id: string) => {
    if (!capture || capture.id !== id) return;
    // Tab keeps moving focus (it cannot be bound); leaving the button cancels.
    if (event.key === 'Tab') return;
    event.preventDefault();
    event.stopPropagation();
    swallowKeyUp.current = true;
    const chord = chordFromEvent(event);
    if (!chord || event.repeat) return; // a modifier on its own: wait for the key
    const pressed = chordToString(chord);
    if (pressed === 'escape') {
      cancelCapture();
      return;
    }
    if (capture.first) {
      finishCapture(id, `${capture.first} ${pressed}`);
      return;
    }
    const bareKey = !chord.mod && !chord.alt && !isNamedKey(chord.key) && !isReservedChord(chord);
    if (!bareKey || getShortcutDefinition(id)?.kind === 'prefix') {
      finishCapture(id, pressed);
      return;
    }
    // A bare key may start a two-step shortcut: wait a moment for the second key.
    setCapture({ id, first: pressed });
    const label = formatBinding(pressed, MAC);
    setAnnouncement(`${label}. Press a second key for a two-step shortcut, or wait to keep ${label} on its own.`);
    clearPauseTimer();
    pauseTimer.current = setTimeout(() => finishCapture(id, pressed), CAPTURE_SEQUENCE_PAUSE_MS);
  };

  const handleCaptureKeyUp = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (!swallowKeyUp.current) return;
    swallowKeyUp.current = false;
    event.preventDefault();
  };

  const handleReset = (id: string) => {
    const prefix = useShortcutBindingsStore.getState().effective[GO_PREFIX_ID];
    apply(id, defaultBindingFor(id, id === GO_PREFIX_ID ? null : prefix));
  };

  const handleResetAll = () => {
    clearPauseTimer();
    setCapture(null);
    setProblem(null);
    resetAllBindings();
    setAnnouncement('All shortcuts are back to their defaults.');
  };

  const renderProblem = (current: Problem) => {
    const { check } = current;
    if (check.reason !== 'conflict') {
      return (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => setProblem(null)}>
              Dismiss
            </Button>
          }
        >
          {check.message}
        </Alert>
      );
    }
    const otherName = shortcutDisplayName(check.otherId);
    const old = effective[current.id];
    // The prefix can only take a single chord.
    const canSwap = old !== null && !(check.otherId === GO_PREFIX_ID && old.includes(' '));
    return (
      <Alert
        severity="warning"
        action={
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, justifyContent: 'flex-end' }}>
            {canSwap && (
              <Button color="inherit" size="small" onClick={() => apply(current.id, current.binding, { [check.otherId]: old })}>
                Swap
              </Button>
            )}
            <Button color="inherit" size="small" onClick={() => apply(current.id, current.binding, { [check.otherId]: null })}>
              Unbind {otherName}
            </Button>
            <Button color="inherit" size="small" onClick={() => setProblem(null)}>
              Cancel
            </Button>
          </Box>
        }
      >
        {check.message}
        {canSwap && ` Swap gives "${otherName}" ${formatBinding(old, MAC)} instead.`}
      </Alert>
    );
  };

  return (
    <Box sx={{ py: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, mb: 1 }}>
        <Typography variant="h6">Keyboard shortcuts</Typography>
        <Button size="small" onClick={handleResetAll}>
          Reset all
        </Button>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Change the keys for any shortcut. For a two-step shortcut, press one key and then another (like G then D).
        Changes are saved in this browser.
      </Typography>

      {!enabled && (
        <Alert
          severity="info"
          sx={{ mb: 2 }}
          action={
            <Button color="inherit" size="small" onClick={() => setEnabled(true)}>
              Turn on
            </Button>
          }
        >
          Shortcuts are turned off, so these keys do nothing until you turn them on.
        </Alert>
      )}

      <Box role="status" aria-live="polite" sx={visuallyHidden}>
        {announcement}
      </Box>

      <TableContainer>
        <Table size="small" aria-label="Keyboard shortcuts">
          <TableHead>
            <TableRow>
              <TableCell>Action</TableCell>
              <TableCell>Keys</TableCell>
              <TableCell align="right">
                <Box component="span" sx={visuallyHidden}>
                  Changes
                </Box>
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {GROUP_IDS.map((groupId) => (
              <Fragment key={groupId}>
                <TableRow>
                  <TableCell component="th" scope="colgroup" colSpan={3} sx={{ pt: 2 }}>
                    <Typography variant="overline" color="text.secondary">
                      {SHORTCUT_GROUP_TITLES[groupId]}
                    </Typography>
                  </TableCell>
                </TableRow>
                {SHORTCUT_DEFINITIONS.filter((d) => d.group === groupId).map((definition) => {
                  const { id } = definition;
                  const name = shortcutDisplayName(id);
                  const capturing = capture?.id === id;
                  const binding = effective[id];
                  return (
                    <Fragment key={id}>
                      <TableRow selected={capturing}>
                        <TableCell component="th" scope="row">
                          <Typography variant="body2">{definition.label}</Typography>
                        </TableCell>
                        <TableCell>
                          {capturing ? (
                            <Typography variant="body2" color="primary" component="span" sx={{ display: 'inline-flex', gap: 0.5, alignItems: 'center' }}>
                              {capture.first ? (
                                <>
                                  <BindingChips binding={capture.first} mac={MAC} /> then…
                                </>
                              ) : (
                                'Press the new keys… (Esc cancels)'
                              )}
                            </Typography>
                          ) : (
                            <BindingChips binding={binding} mac={MAC} />
                          )}
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                          <Button
                            size="small"
                            ref={(el: HTMLButtonElement | null) => {
                              changeButtons.current[id] = el;
                            }}
                            variant={capturing ? 'contained' : 'text'}
                            aria-label={capturing ? `Cancel changing ${name}` : `Change ${name}`}
                            onClick={() => (capturing ? cancelCapture() : startCapture(id))}
                            onKeyDown={(event) => handleCaptureKeyDown(event, id)}
                            onKeyUp={handleCaptureKeyUp}
                            onBlur={() => {
                              if (capturing) cancelCapture();
                            }}
                          >
                            {capturing ? 'Cancel' : 'Change'}
                          </Button>
                          <Button
                            size="small"
                            color="inherit"
                            aria-label={`Unbind ${name}`}
                            disabled={binding === null || capturing}
                            onClick={() => apply(id, null)}
                          >
                            Unbind
                          </Button>
                          <Button
                            size="small"
                            color="inherit"
                            aria-label={`Reset ${name}`}
                            disabled={!(id in overrides) || capturing}
                            onClick={() => handleReset(id)}
                          >
                            Reset
                          </Button>
                        </TableCell>
                      </TableRow>
                      {problem?.id === id && (
                        <TableRow>
                          <TableCell colSpan={3} sx={{ borderBottom: 'none', pt: 0 }}>
                            {renderProblem(problem)}
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  );
                })}
              </Fragment>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}
