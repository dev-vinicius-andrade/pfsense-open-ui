import { useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Tooltip,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import DeleteIcon from '@mui/icons-material/Delete';
import DownloadIcon from '@mui/icons-material/Download';
import EditIcon from '@mui/icons-material/Edit';
import type { CustomScene } from '@/config/schema';
import { useConfigStore } from '@/stores/configStore';
import { exportPack } from '@/packs/packExport';
import { SceneThumb } from '@/scenes/SceneThumb';
import { customSceneRef } from '@/scenes/resolveScene';
import { trySaveScene } from '@/scenes/custom/saveScene';
import { SCENE_TEMPLATES, freeSceneName, newSceneId, type SceneTemplate } from '@/scenes/custom/templates';
import { SceneEditorDialog } from './SceneEditorDialog';

const NO_SCENES: CustomScene[] = [];
const CARD_WIDTH = 256;

/** Downloads one scene as a layout pack with nothing else in it, ready to share or import. */
function downloadScene(scene: CustomScene) {
  const text = exportPack({ pageIds: [], includeTheme: false, sceneIds: [scene.id], name: scene.name });
  const url = URL.createObjectURL(new Blob([text], { type: 'application/toml' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${scene.id}.toml`;
  a.click();
  URL.revokeObjectURL(url);
}

/** UI Preferences > Scenes: the user's own scenes, to make, change, use, share and delete. */
export function ScenesTab() {
  const scenes = useConfigStore((s) => s.config.scenes ?? NO_SCENES);
  const backdrop = useConfigStore((s) => s.config.layout.backdrop);
  const loginScene = useConfigStore((s) => s.config.login?.scene);
  const updateLayout = useConfigStore((s) => s.updateLayout);
  const updateLogin = useConfigStore((s) => s.updateLogin);
  const removeScene = useConfigStore((s) => s.removeScene);

  const [editing, setEditing] = useState<{ scene: CustomScene; isNew: boolean } | null>(null);
  const [deleting, setDeleting] = useState<CustomScene | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const newButton = useRef<HTMLButtonElement>(null);

  const createFrom = (template: SceneTemplate) => {
    setMenuAnchor(null);
    setError(null);
    const name = freeSceneName(template.name, scenes);
    setEditing({ scene: { id: newSceneId(name, scenes), name, layers: template.layers }, isNew: true });
  };

  const duplicate = (scene: CustomScene) => {
    const name = freeSceneName(`${scene.name.slice(0, 35).trim()} copy`, scenes);
    setError(trySaveScene({ ...scene, id: newSceneId(name, scenes), name }));
  };

  const confirmDelete = () => {
    if (deleting) removeScene(deleting.id);
    setDeleting(null);
    setError(null);
    // The card that opened the dialog is gone.
    newButton.current?.focus();
  };

  return (
    <Box sx={{ py: 3 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 2, mb: 3 }}>
        <Box sx={{ flex: '1 1 300px', maxWidth: 640 }}>
          <Typography variant="h6">Your scenes</Typography>
          <Typography variant="body2" color="text.secondary">
            Build a background from a few layers and use it behind the app, on the sign-in screen, or both. A downloaded
            scene is a layout pack: others import it under Layout Packs.
          </Typography>
        </Box>
        <Button ref={newButton} variant="contained" startIcon={<AddIcon />} aria-haspopup="menu" onClick={(e) => setMenuAnchor(e.currentTarget)}>
          New scene
        </Button>
        <Menu open={menuAnchor !== null} anchorEl={menuAnchor} onClose={() => setMenuAnchor(null)}>
          {SCENE_TEMPLATES.map((template) => (
            <MenuItem key={template.name} onClick={() => createFrom(template)}>
              <ListItemText primary={template.name} secondary={template.hint} />
            </MenuItem>
          ))}
        </Menu>
      </Box>

      {error && (
        <Alert severity="error" onClose={() => setError(null)} sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {scenes.length === 0 ? (
        <Typography color="text.secondary">No scenes yet. Pick a starting point under New scene and change it to taste.</Typography>
      ) : (
        <Box component="ul" aria-label="Your scenes" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexWrap: 'wrap', gap: 2 }}>
          {scenes.map((scene) => {
            const ref = customSceneRef(scene.id);
            const isBackdrop = backdrop === ref;
            const isLogin = loginScene === ref;
            return (
              <Paper key={scene.id} component="li" variant="outlined" aria-label={scene.name} sx={{ width: CARD_WIDTH, overflow: 'hidden' }}>
                <SceneThumb scene={scene} surface="sign-in" width={CARD_WIDTH - 2} />
                <Box sx={{ p: 1.5 }}>
                  <Typography variant="subtitle2" noWrap title={scene.name}>
                    {scene.name}
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 1, my: 1 }}>
                    <Button
                      size="small"
                      variant={isBackdrop ? 'contained' : 'outlined'}
                      disableElevation
                      aria-pressed={isBackdrop}
                      aria-label={`Background: ${scene.name}`}
                      onClick={() => updateLayout({ backdrop: isBackdrop ? undefined : ref })}
                      sx={{ flex: 1 }}
                    >
                      Background
                    </Button>
                    <Button
                      size="small"
                      variant={isLogin ? 'contained' : 'outlined'}
                      disableElevation
                      aria-pressed={isLogin}
                      aria-label={`Sign-in: ${scene.name}`}
                      onClick={() => updateLogin({ scene: isLogin ? undefined : ref })}
                      sx={{ flex: 1 }}
                    >
                      Sign-in
                    </Button>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Tooltip title="Edit or rename">
                      <IconButton size="small" aria-label={`Edit or rename ${scene.name}`} onClick={() => setEditing({ scene, isNew: false })}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Duplicate">
                      <IconButton size="small" aria-label={`Duplicate ${scene.name}`} onClick={() => duplicate(scene)}>
                        <ContentCopyIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Download to share">
                      <IconButton size="small" aria-label={`Download ${scene.name}`} onClick={() => downloadScene(scene)}>
                        <DownloadIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <IconButton size="small" color="error" aria-label={`Delete ${scene.name}`} onClick={() => setDeleting(scene)}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </Box>
                </Box>
              </Paper>
            );
          })}
        </Box>
      )}

      {editing && (
        <SceneEditorDialog key={editing.scene.id} scene={editing.scene} isNew={editing.isNew} onClose={() => setEditing(null)} />
      )}

      <Dialog open={deleting !== null} onClose={() => setDeleting(null)}>
        <DialogTitle>Delete {deleting?.name}?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            This cannot be undone. A background or sign-in screen that uses the scene goes back to none.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleting(null)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={confirmDelete}>
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
