import { useState, type FormEvent } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Menu,
  MenuItem,
  Snackbar,
  TextField,
  Typography,
} from '@mui/material';
import ViewQuiltOutlinedIcon from '@mui/icons-material/ViewQuiltOutlined';
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown';
import CheckIcon from '@mui/icons-material/Check';
import AddIcon from '@mui/icons-material/Add';
import DriveFileRenameOutlineIcon from '@mui/icons-material/DriveFileRenameOutline';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import {
  DEFAULT_VIEW_ID,
  DEFAULT_VIEW_NAME,
  MAX_VIEW_NAME_LENGTH,
  activeViewName,
  deleteView,
  duplicateView,
  loadViewsState,
  renameView,
  saveCurrentAsView,
  switchView,
  validateViewName,
  type LayoutViewsState,
  type ViewResult,
} from './layoutViews';
import type { PageLayout } from './types';

interface LayoutViewsMenuProps {
  pageId: string;
  /** The layout on screen; used when the page has nothing stored (it shows its default). */
  currentLayout: PageLayout;
  /** Edit mode adds Rename / Duplicate / Delete. */
  editMode: boolean;
  /**
   * Called before an action that changes the active view or the stored layout. The caller ends
   * the edit session here (keeping its changes) so undo/cancel never act across views.
   */
  onBeforeActivate: () => void;
  /** Called after the stored layout changed, so the canvas re-reads it. */
  onChanged: () => void;
}

type NameDialog = { mode: 'save' } | { mode: 'rename'; id: string; initial: string };

// The edit toolbar and docked inspector sit above the default modal layer.
const OVERLAY_Z = { zIndex: (t: { zIndex: { tooltip: number } }) => t.zIndex.tooltip + 3 };

/** Compact switcher for the page's saved layouts ("views"). */
export function LayoutViewsMenu({ pageId, currentLayout, editMode, onBeforeActivate, onChanged }: LayoutViewsMenuProps) {
  const [state, setState] = useState<LayoutViewsState>(() => loadViewsState(pageId));
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [nameDialog, setNameDialog] = useState<NameDialog | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeName = activeViewName(state);
  const activeIsSaved = state.activeId !== DEFAULT_VIEW_ID;

  const openMenu = (event: React.MouseEvent<HTMLElement>) => {
    // Re-read: a pack import or another tab may have changed storage.
    setState(loadViewsState(pageId));
    setAnchorEl(event.currentTarget);
  };
  const closeMenu = () => setAnchorEl(null);

  /** Applies a result; returns the error message, if any. */
  const apply = (result: ViewResult, layoutChanged: boolean): string | null => {
    if (!result.ok) return result.error;
    setState(result.state);
    if (layoutChanged) onChanged();
    return null;
  };

  const handleSwitch = (id: string) => {
    closeMenu();
    if (id === state.activeId) return;
    onBeforeActivate();
    setError(apply(switchView(pageId, id, currentLayout), true));
  };

  const openNameDialog = (dialog: NameDialog) => {
    closeMenu();
    setNameInput(dialog.mode === 'rename' ? dialog.initial : '');
    setNameDialog(dialog);
  };

  const exceptId = nameDialog?.mode === 'rename' ? nameDialog.id : undefined;
  const nameError = nameInput.trim() ? validateViewName(state.views, nameInput, exceptId) : null;

  const handleNameSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!nameDialog || validateViewName(state.views, nameInput, exceptId)) return;
    let message: string | null;
    if (nameDialog.mode === 'save') {
      onBeforeActivate();
      message = apply(saveCurrentAsView(pageId, nameInput, currentLayout), true);
    } else {
      message = apply(renameView(pageId, nameDialog.id, nameInput), false);
    }
    if (message) {
      setError(message);
      return;
    }
    setNameDialog(null);
  };

  const handleDuplicate = () => {
    closeMenu();
    setError(apply(duplicateView(pageId, state.activeId, currentLayout), false));
  };

  const handleConfirmDelete = () => {
    setConfirmDelete(false);
    onBeforeActivate();
    setError(apply(deleteView(pageId, state.activeId), true));
  };

  return (
    <>
      <Button
        size="small"
        color="inherit"
        startIcon={<ViewQuiltOutlinedIcon fontSize="small" />}
        endIcon={<ArrowDropDownIcon />}
        onClick={openMenu}
        aria-haspopup="menu"
        aria-expanded={anchorEl ? 'true' : undefined}
        aria-label={`Layout view: ${activeName}`}
        sx={{ textTransform: 'none', paddingInline: 1, maxWidth: 280, '& .MuiButton-endIcon': { ml: 0 } }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{activeName}</span>
      </Button>

      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={closeMenu}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        sx={OVERLAY_Z}
        slotProps={{ list: { dense: true, 'aria-label': 'Layout views' } }}
      >
        <ListSubheader sx={{ lineHeight: '32px' }}>Views</ListSubheader>
        {editMode && (
          <Typography variant="caption" color="text.secondary" component="li" sx={{ display: 'block', px: 2, pb: 0.5, maxWidth: 260 }}>
            Switching views ends this editing session and keeps its changes.
          </Typography>
        )}
        {[{ id: DEFAULT_VIEW_ID, name: DEFAULT_VIEW_NAME }, ...state.views].map((view) => {
          const active = view.id === state.activeId;
          return (
            <MenuItem key={view.id} selected={active} onClick={() => handleSwitch(view.id)} sx={{ minWidth: 220 }}>
              <ListItemIcon>{active && <CheckIcon fontSize="small" />}</ListItemIcon>
              <ListItemText primary={view.name} slotProps={{ primary: { noWrap: true } }} />
            </MenuItem>
          );
        })}
        <Divider />
        <MenuItem onClick={() => openNameDialog({ mode: 'save' })}>
          <ListItemIcon>
            <AddIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText primary="Save current layout as view…" />
        </MenuItem>
        {editMode && [
          <MenuItem
            key="rename"
            disabled={!activeIsSaved}
            onClick={() => openNameDialog({ mode: 'rename', id: state.activeId, initial: activeName })}
          >
            <ListItemIcon>
              <DriveFileRenameOutlineIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText primary="Rename view…" />
          </MenuItem>,
          <MenuItem key="duplicate" disabled={!activeIsSaved} onClick={handleDuplicate}>
            <ListItemIcon>
              <ContentCopyIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText primary="Duplicate view" />
          </MenuItem>,
          <MenuItem
            key="delete"
            disabled={!activeIsSaved}
            onClick={() => {
              closeMenu();
              setConfirmDelete(true);
            }}
          >
            <ListItemIcon>
              <DeleteOutlineIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText primary="Delete view…" />
          </MenuItem>,
        ]}
      </Menu>

      <Dialog
        open={nameDialog != null}
        onClose={() => setNameDialog(null)}
        aria-labelledby="layout-view-name-title"
        sx={OVERLAY_Z}
        maxWidth="xs"
        fullWidth
      >
        <form onSubmit={handleNameSubmit} noValidate>
          <DialogTitle id="layout-view-name-title">
            {nameDialog?.mode === 'rename' ? 'Rename view' : 'Save layout as view'}
          </DialogTitle>
          <DialogContent>
            {nameDialog?.mode === 'save' && editMode && (
              <DialogContentText variant="body2" sx={{ mb: 1 }}>
                Saving ends this editing session and keeps its changes.
              </DialogContentText>
            )}
            <TextField
              autoFocus
              fullWidth
              margin="dense"
              label="View name"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              error={nameError != null}
              helperText={nameError ?? `${nameInput.trim().length}/${MAX_VIEW_NAME_LENGTH}`}
              slotProps={{ htmlInput: { maxLength: MAX_VIEW_NAME_LENGTH + 10 } }}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setNameDialog(null)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={!nameInput.trim() || nameError != null}>
              {nameDialog?.mode === 'rename' ? 'Rename' : 'Save view'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        aria-labelledby="layout-view-delete-title"
        sx={OVERLAY_Z}
      >
        <DialogTitle id="layout-view-delete-title">Delete view?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Delete the view “{activeName}”? This cannot be undone. The page switches to the {DEFAULT_VIEW_NAME} layout
            {editMode ? ' and this editing session ends' : ''}.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDelete(false)}>Cancel</Button>
          <Button onClick={handleConfirmDelete} color="error" variant="contained" autoFocus>
            Delete
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={error != null} autoHideDuration={6000} onClose={() => setError(null)} sx={OVERLAY_Z}>
        <Alert severity="error" onClose={() => setError(null)} variant="filled">
          {error}
        </Alert>
      </Snackbar>
    </>
  );
}
