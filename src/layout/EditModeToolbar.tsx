import { useState } from 'react';
import {
  Box,
  Button,
  Typography,
  Paper,
  Divider,
  IconButton,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import AddIcon from '@mui/icons-material/Add';
import CheckIcon from '@mui/icons-material/Check';
import CloseIcon from '@mui/icons-material/Close';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import AspectRatioIcon from '@mui/icons-material/AspectRatio';
import AlignHorizontalLeftIcon from '@mui/icons-material/AlignHorizontalLeft';
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';
import UnfoldMoreIcon from '@mui/icons-material/UnfoldMore';
import UndoIcon from '@mui/icons-material/Undo';
import RedoIcon from '@mui/icons-material/Redo';
import { useUiStore } from '@/stores/uiStore';
import { EDIT_HINT_TEXT, dismissEditHint, isEditHintDismissed } from './editHint';
import { touchTargetsSx } from './touchTargets';

interface EditModeToolbarProps {
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  /** Discards this editing session's changes and leaves edit mode. */
  onCancel: () => void;
  /** True when the session changed the layout; Cancel then asks before discarding. */
  hasChanges: boolean;
  onReset: () => void;
  onFitWidth: () => void;
  onFitHeight: () => void;
  onAlignLeft: () => void;
  onAutoArrange: () => void;
  /** Opens the Add widget gallery. The button is shown only when this is given. */
  onAddWidget?: () => void;
  /** Width (px) taken on the right by the docked panel inspector; the toolbar centres on the remaining area. */
  rightInset?: number;
}

const RESET_MESSAGE =
  "Reset this page's layout to the default? You can undo this while you are still editing.";

const DISCARD_MESSAGE = 'Discard changes made in this editing session?';

function isMacPlatform(): boolean {
  return typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform ?? '');
}

export function EditModeToolbar({
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onCancel,
  hasChanges,
  onReset,
  onFitWidth,
  onFitHeight,
  onAlignLeft,
  onAutoArrange,
  onAddWidget,
  rightInset = 0,
}: EditModeToolbarProps) {
  const theme = useTheme();
  // Below ~900px the arrange tools collapse to icons (tooltips keep their names).
  const compact = useMediaQuery(theme.breakpoints.down('md'));
  const setLayoutEditMode = useUiStore((state) => state.setLayoutEditMode);
  const [showHint, setShowHint] = useState(() => !isEditHintDismissed());
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const mod = isMacPlatform() ? 'Cmd' : 'Ctrl';

  const historyActions = [
    { key: 'undo', label: 'Undo', shortcut: `${mod}+Z`, icon: <UndoIcon fontSize="small" />, onClick: onUndo, enabled: canUndo },
    { key: 'redo', label: 'Redo', shortcut: `${mod}+Shift+Z`, icon: <RedoIcon fontSize="small" />, onClick: onRedo, enabled: canRedo },
  ];

  const tools = [
    { key: 'fit-width', label: 'Fit width', description: 'Make every panel full width', icon: <AspectRatioIcon fontSize="small" />, onClick: onFitWidth },
    { key: 'fit-height', label: 'Fit height', description: 'Give every panel the standard height', icon: <UnfoldMoreIcon fontSize="small" />, onClick: onFitHeight },
    { key: 'align-left', label: 'Align left', description: 'Move every panel to the left edge', icon: <AlignHorizontalLeftIcon fontSize="small" />, onClick: onAlignLeft },
    { key: 'auto-arrange', label: 'Auto arrange', description: 'Stack all visible panels in one full-width column', icon: <AutoFixHighIcon fontSize="small" />, onClick: onAutoArrange },
  ];

  const handleDismissHint = () => {
    dismissEditHint();
    setShowHint(false);
  };

  const handleConfirmReset = () => {
    setConfirmResetOpen(false);
    onReset();
  };

  const handleCancelClick = () => {
    if (hasChanges) setConfirmCancelOpen(true);
    else onCancel();
  };

  const handleConfirmCancel = () => {
    setConfirmCancelOpen(false);
    onCancel();
  };

  return (
    <>
      <Paper
        elevation={4}
        role="toolbar"
        aria-label="Layout editing"
        sx={{
          position: 'fixed',
          bottom: 24,
          left: rightInset ? `calc(50% - ${rightInset / 2}px)` : '50%',
          transform: 'translateX(-50%)',
          transition: 'left 200ms ease',
          zIndex: (t) => t.zIndex.tooltip + 1,
          display: 'flex',
          flexDirection: 'column',
          gap: 1,
          px: compact ? 1.5 : 2,
          py: 1,
          // A fixed box at left:50% would otherwise shrink to half the viewport and wrap early.
          width: 'max-content',
          maxWidth: `calc(100vw - ${32 + rightInset}px)`,
          borderRadius: 3,
          bgcolor: 'background.paper',
          border: '1px solid',
          borderColor: 'primary.main',
          boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
          ...touchTargetsSx(theme),
        }}
      >
        {showHint && (
          <Box
            role="note"
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              pb: 1,
              borderBottom: '1px solid',
              borderColor: 'divider',
            }}
          >
            <InfoOutlinedIcon fontSize="small" color="primary" />
            <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>
              {EDIT_HINT_TEXT}
            </Typography>
            <IconButton size="small" onClick={handleDismissHint} aria-label="dismiss hint">
              <CloseIcon fontSize="small" />
            </IconButton>
          </Box>
        )}

        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexWrap: 'wrap',
            columnGap: 1,
            rowGap: 0.5,
          }}
        >
          {!compact && (
            <>
              <Typography variant="body2" color="primary" sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                Edit Layout Mode
              </Typography>
              <Divider orientation="vertical" flexItem />
            </>
          )}

          <Box role="group" aria-label="History" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            {historyActions.map((action) => (
              <Tooltip key={action.key} title={`${action.label} (${action.shortcut})`} describeChild>
                {/* A disabled button fires no events; the span keeps the tooltip working. */}
                <span>
                  {compact ? (
                    <IconButton
                      size="small"
                      onClick={action.onClick}
                      disabled={!action.enabled}
                      aria-label={action.label}
                    >
                      {action.icon}
                    </IconButton>
                  ) : (
                    <Button
                      size="small"
                      color="inherit"
                      startIcon={action.icon}
                      onClick={action.onClick}
                      disabled={!action.enabled}
                      sx={{ paddingInline: 1, whiteSpace: 'nowrap' }}
                    >
                      {action.label}
                    </Button>
                  )}
                </span>
              </Tooltip>
            ))}
          </Box>
          <Divider orientation="vertical" flexItem />

          {onAddWidget &&
            (compact ? (
              <Tooltip title="Add widget" describeChild>
                <IconButton size="small" color="primary" onClick={onAddWidget} aria-label="Add widget">
                  <AddIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            ) : (
              <Button
                size="small"
                variant="outlined"
                startIcon={<AddIcon />}
                onClick={onAddWidget}
                sx={{ paddingInline: 1.5, whiteSpace: 'nowrap' }}
              >
                Add widget
              </Button>
            ))}
          {onAddWidget && <Divider orientation="vertical" flexItem />}

          <Box
            role="group"
            aria-labelledby="edit-toolbar-arrange-label"
            sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}
          >
            <Typography
              id="edit-toolbar-arrange-label"
              variant="caption"
              color="text.secondary"
              sx={{ fontWeight: 600, mr: 0.5 }}
            >
              Arrange
            </Typography>
            {tools.map((tool) =>
              compact ? (
                <Tooltip key={tool.key} title={tool.label} describeChild>
                  <IconButton size="small" onClick={tool.onClick} aria-label={tool.label}>
                    {tool.icon}
                  </IconButton>
                </Tooltip>
              ) : (
                <Tooltip key={tool.key} title={tool.description} describeChild>
                  <Button
                    size="small"
                    color="inherit"
                    startIcon={tool.icon}
                    onClick={tool.onClick}
                    sx={{ paddingInline: 1, whiteSpace: 'nowrap' }}
                  >
                    {tool.label}
                  </Button>
                </Tooltip>
              ),
            )}
          </Box>

          <Divider orientation="vertical" flexItem />

          <Button
            startIcon={<RestartAltIcon />}
            size="small"
            variant="outlined"
            onClick={() => setConfirmResetOpen(true)}
            sx={{ paddingInline: 1.5, whiteSpace: 'nowrap' }}
          >
            Reset to Default
          </Button>
          <Tooltip title="Discard this session's changes and exit edit mode" describeChild>
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              onClick={handleCancelClick}
              sx={{ paddingInline: 1.5 }}
            >
              Cancel
            </Button>
          </Tooltip>
          <Button
            startIcon={<CheckIcon />}
            size="small"
            variant="contained"
            onClick={() => setLayoutEditMode(false)}
            aria-label="Done, exit edit mode"
            sx={{ paddingInline: 1.5 }}
          >
            Done
          </Button>
        </Box>
      </Paper>

      <Dialog
        open={confirmCancelOpen}
        onClose={() => setConfirmCancelOpen(false)}
        aria-labelledby="discard-layout-dialog-title"
        sx={{ zIndex: (t) => t.zIndex.tooltip + 3 }}
      >
        <DialogTitle id="discard-layout-dialog-title">Discard changes?</DialogTitle>
        <DialogContent>
          <DialogContentText>{DISCARD_MESSAGE}</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmCancelOpen(false)}>Keep editing</Button>
          <Button onClick={handleConfirmCancel} color="error" variant="contained" autoFocus>
            Discard
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        aria-labelledby="reset-layout-dialog-title"
        // The toolbar sits above the default modal layer; keep the dialog and its backdrop over it.
        sx={{ zIndex: (t) => t.zIndex.tooltip + 3 }}
      >
        <DialogTitle id="reset-layout-dialog-title">Reset layout?</DialogTitle>
        <DialogContent>
          <DialogContentText>{RESET_MESSAGE}</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmResetOpen(false)}>Cancel</Button>
          <Button onClick={handleConfirmReset} color="error" variant="contained" autoFocus>
            Reset
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
