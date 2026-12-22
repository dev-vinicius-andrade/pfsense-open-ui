import { useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Menu,
  MenuItem,
  Paper,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import DeleteIcon from '@mui/icons-material/Delete';
import { MAX_SCENE_LAYERS, type CustomScene, type SceneLayer, type SceneLayerType } from '@/config/schema';
import { SceneThumb } from '@/scenes/SceneThumb';
import { trySaveScene } from '@/scenes/custom/saveScene';
import { newLayer } from '@/scenes/custom/templates';
import { LayerFields } from './sceneEditorFields';

const LAYER_LABELS: Record<SceneLayerType, string> = {
  solid: 'Solid colour',
  gradient: 'Gradient',
  pattern: 'Pattern',
  particles: 'Particles',
  image: 'Picture',
};
const LAYER_TYPES = Object.keys(LAYER_LABELS) as SceneLayerType[];

type Surface = 'app' | 'sign-in';

/** Stand-in page content, so the preview shows how the scene sits behind text, panels or the sign-in card. */
function PageMock({ surface }: { surface: Surface }) {
  if (surface === 'sign-in') {
    return (
      <Paper elevation={8} sx={{ position: 'absolute', left: 430, top: 190, width: 420, height: 420, borderRadius: 2, p: 5 }}>
        <Typography sx={{ fontSize: 30, fontWeight: 700, textAlign: 'center', mb: 5 }}>Sign in</Typography>
        <Box sx={{ height: 56, mb: 3, border: 1, borderColor: 'divider', borderRadius: 1 }} />
        <Box sx={{ height: 56, mb: 3, border: 1, borderColor: 'divider', borderRadius: 1 }} />
        <Box sx={{ height: 48, bgcolor: 'primary.main', borderRadius: 1 }} />
      </Paper>
    );
  }
  return (
    <Box sx={{ position: 'absolute', inset: 0, p: 6 }}>
      <Typography sx={{ fontSize: 40, fontWeight: 700 }}>Dashboard</Typography>
      <Typography sx={{ fontSize: 26, color: 'text.secondary', mb: 4 }}>Text stays readable on your scene</Typography>
      <Box sx={{ display: 'flex', gap: 5 }}>
        <Paper sx={{ width: 480, height: 280 }} />
        <Paper sx={{ width: 480, height: 280 }} />
      </Box>
    </Box>
  );
}

interface DraftLayer {
  /** Stable across moves, so a control keeps its focus and typed text. */
  key: number;
  layer: SceneLayer;
}

interface SceneEditorDialogProps {
  /** The scene to start from: a saved one, or a new one with a fresh id. */
  scene: CustomScene;
  isNew: boolean;
  onClose: () => void;
}

/** Creates or edits a user-defined scene with a live preview. Mount it with a `key` per scene. */
export function SceneEditorDialog({ scene, isNew, onClose }: SceneEditorDialogProps) {
  const theme = useTheme();
  const small = useMediaQuery(theme.breakpoints.down('sm'));
  const [name, setName] = useState(scene.name);
  const [layers, setLayers] = useState<DraftLayer[]>(() => scene.layers.map((layer, key) => ({ key, layer })));
  const nextKey = useRef(scene.layers.length);
  const [surface, setSurface] = useState<Surface>('app');
  const [error, setError] = useState<string | null>(null);
  const [addAnchor, setAddAnchor] = useState<HTMLElement | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);

  const draft: CustomScene = { id: scene.id, name, layers: layers.map((l) => l.layer) };
  const full = layers.length >= MAX_SCENE_LAYERS;
  const hasPicture = layers.some((l) => l.layer.type === 'image');

  const change = (next: DraftLayer[]) => {
    setLayers(next);
    setError(null);
  };
  const move = (index: number, step: -1 | 1) => {
    const next = [...layers];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    change(next);
  };
  const add = (type: SceneLayerType) => {
    setAddAnchor(null);
    change([...layers, { key: nextKey.current++, layer: newLayer(type) }]);
  };
  const remove = (key: number) => {
    change(layers.filter((l) => l.key !== key));
    // The pressed button is gone: hand the focus to the nearest control that stays.
    addButton.current?.focus();
  };
  const save = () => {
    const problem = trySaveScene(draft);
    if (problem) setError(problem);
    else onClose();
  };

  return (
    <Dialog open onClose={onClose} maxWidth="lg" fullWidth fullScreen={small} aria-labelledby="scene-editor-title">
      <DialogTitle id="scene-editor-title">{isNew ? 'New scene' : 'Edit scene'}</DialogTitle>
      <DialogContent dividers sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: 'flex-start', gap: 3 }}>
        <Box sx={{ position: { md: 'sticky' }, top: 0, flexShrink: 0 }}>
          <Box sx={{ borderRadius: 1, overflow: 'hidden', width: 'fit-content', boxShadow: (t) => `0 0 0 1px ${t.palette.divider}` }}>
            <SceneThumb scene={draft} surface={surface} width={small ? 300 : 440} moving>
              <PageMock surface={surface} />
            </SceneThumb>
          </Box>
          <ToggleButtonGroup
            exclusive
            size="small"
            value={surface}
            onChange={(_, value: Surface | null) => value && setSurface(value)}
            aria-label="Preview as"
            sx={{ mt: 1.5 }}
          >
            <ToggleButton value="app" sx={{ textTransform: 'none' }}>
              Behind the app
            </ToggleButton>
            <ToggleButton value="sign-in" sx={{ textTransform: 'none' }}>
              Sign-in screen
            </ToggleButton>
          </ToggleButtonGroup>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1, maxWidth: small ? 300 : 440 }}>
            {surface === 'app'
              ? 'Behind the app, colours follow your light or dark theme and fade where text would be hard to read.'
              : 'The sign-in screen shows the scene at full strength.'}
          </Typography>
        </Box>

        <Box sx={{ flex: 1, minWidth: 0, width: '100%' }}>
          <TextField
            fullWidth
            autoFocus
            label="Name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            slotProps={{ htmlInput: { maxLength: 40 } }}
            sx={{ mt: 0.75, mb: 3 }}
          />

          <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 600 }}>
            Layers
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            The first layer is at the back, the last one in front.
          </Typography>

          <Box component="ol" aria-label="Layers" sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {layers.map(({ key, layer }, i) => {
              const label = `${LAYER_LABELS[layer.type]}, layer ${i + 1}`;
              return (
                <Paper key={key} component="li" variant="outlined" aria-label={label} sx={{ p: 2, mb: 1.5 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 1.5 }}>
                    <Typography variant="subtitle2" sx={{ flex: 1 }}>
                      {i + 1}. {LAYER_LABELS[layer.type]}
                    </Typography>
                    <IconButton size="small" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move back: ${label}`}>
                      <ArrowUpwardIcon fontSize="small" />
                    </IconButton>
                    <IconButton size="small" onClick={() => move(i, 1)} disabled={i === layers.length - 1} aria-label={`Move forward: ${label}`}>
                      <ArrowDownwardIcon fontSize="small" />
                    </IconButton>
                    <IconButton size="small" onClick={() => remove(key)} disabled={layers.length === 1} aria-label={`Remove: ${label}`}>
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Box>
                  <LayerFields layer={layer} onChange={(next) => change(layers.map((l) => (l.key === key ? { key, layer: next } : l)))} />
                </Paper>
              );
            })}
          </Box>

          {/* Stays focusable when full, so removing and adding by keyboard never loses its place. */}
          <Button
            ref={addButton}
            startIcon={<AddIcon />}
            aria-haspopup="menu"
            aria-disabled={full}
            onClick={(e) => !full && setAddAnchor(e.currentTarget)}
            sx={full ? { opacity: 0.6 } : undefined}
          >
            {full ? `${MAX_SCENE_LAYERS} layers is the most` : 'Add layer'}
          </Button>
          <Menu open={addAnchor !== null} anchorEl={addAnchor} onClose={() => setAddAnchor(null)}>
            {LAYER_TYPES.map((type) => (
              <MenuItem key={type} onClick={() => add(type)} disabled={type === 'image' && hasPicture}>
                {LAYER_LABELS[type]}
              </MenuItem>
            ))}
          </Menu>
        </Box>
      </DialogContent>
      {error && (
        <Alert severity="error" sx={{ mx: 3, mt: 2 }}>
          {error}
        </Alert>
      )}
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={save}>
          Save scene
        </Button>
      </DialogActions>
    </Dialog>
  );
}
