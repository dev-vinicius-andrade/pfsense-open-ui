import { useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  List,
  ListItem,
  ListItemText,
  ToggleButton,
  Tooltip,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { defaultPanelDefaults } from '@/config/defaults';
import {
  MAX_CORNER_SIZE,
  MAX_CUSTOM_SHAPES,
  customShapeRef,
  type CustomPanelShape,
  type PanelShape,
  type ShapeSpec,
} from '@/config/panelShapeSchema';
import { copyName, newShapeId } from '@/layout/customShapes';
import { PANEL_SHAPE_OPTIONS, resolvePanelShape } from '@/layout/panelShape';
import { useConfigStore } from '@/stores/configStore';
import { PanelShapeEditorDialog } from './PanelShapeEditorDialog';
import { ShapeSwatch } from './PanelShapePreview';

const NO_SHAPES: CustomPanelShape[] = [];

const NEW_SHAPE: ShapeSpec = {
  corners: { topLeft: { style: 'cut', size: 16 }, bottomRight: { style: 'cut', size: 16 } },
};

/** The plain card as data, to start a copy from. */
function roundedSpec(radius: number): ShapeSpec {
  const corner = { style: 'round' as const, size: Math.min(MAX_CORNER_SIZE, radius) };
  return { corners: { topLeft: corner, topRight: corner, bottomRight: corner, bottomLeft: corner } };
}

interface ShapeTileProps {
  value: PanelShape;
  label: string;
  hint: string;
  spec: ShapeSpec | undefined;
  selected: boolean;
  onSelect: (value: PanelShape) => void;
}

function ShapeTile({ value, label, hint, spec, selected, onSelect }: ShapeTileProps) {
  return (
    <Tooltip title={hint}>
      <ToggleButton
        value={value}
        selected={selected}
        onChange={() => onSelect(value)}
        aria-label={`${label} panels`}
        sx={{ flexDirection: 'column', gap: 1, py: 1.5, px: 1, textTransform: 'none', borderRadius: 1, minWidth: 0 }}
      >
        <ShapeSwatch spec={spec} />
        <Typography component="span" variant="body2" noWrap sx={{ maxWidth: '100%' }}>
          {label}
        </Typography>
      </ToggleButton>
    </Tooltip>
  );
}

/** Picks the outline of every panel (`layout.panelShape`) and manages the user's own shapes (`customShapes`). */
export function PanelShapeControl() {
  const shape = useConfigStore((s) => s.config.layout.panelShape);
  const adminShape = useConfigStore((s) => s.baseConfig?.layout.panelShape);
  const customShapes = useConfigStore((s) => s.config.customShapes ?? NO_SHAPES);
  const radius = useConfigStore((s) => s.config.layout.panelDefaults?.borderRadius ?? defaultPanelDefaults.borderRadius);
  const updateLayout = useConfigStore((s) => s.updateLayout);
  const saveCustomShape = useConfigStore((s) => s.saveCustomShape);
  const removeCustomShape = useConfigStore((s) => s.removeCustomShape);

  const [editing, setEditing] = useState<{ shape: CustomPanelShape; isNew: boolean } | null>(null);
  const [deleting, setDeleting] = useState<CustomPanelShape | null>(null);

  const currentSpec = resolvePanelShape(shape, customShapes);
  // A shape that no longer exists draws as rounded, so that is the tile to mark.
  const current: PanelShape = shape && currentSpec ? shape : 'rounded';
  const currentName =
    customShapes.find((s) => customShapeRef(s.id) === current)?.name ??
    PANEL_SHAPE_OPTIONS.find((o) => o.value === current)?.label ??
    'Rounded';
  const isFull = customShapes.length >= MAX_CUSTOM_SHAPES;

  const select = (value: PanelShape) => updateLayout({ panelShape: value });

  const create = (name: string, spec: ShapeSpec) =>
    setEditing({ shape: { id: 'new', name, corners: spec.corners, edges: spec.edges }, isNew: true });

  const handleSave = (saved: CustomPanelShape) => {
    if (!editing?.isNew) {
      saveCustomShape(saved);
      return;
    }
    const id = newShapeId(saved.name, customShapes);
    saveCustomShape({ ...saved, id });
    select(customShapeRef(id));
  };

  const handleDelete = () => {
    if (deleting) removeCustomShape(deleting.id);
    setDeleting(null);
  };

  return (
    <Box sx={{ mb: 4 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
        <Typography variant="h6">Panel shape</Typography>
        <Button size="small" onClick={() => updateLayout({ panelShape: adminShape })} disabled={shape === adminShape}>
          Reset to default
        </Button>
      </Box>
      <Box
        role="group"
        aria-label="Panel shape"
        sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))', gap: 1 }}
      >
        {PANEL_SHAPE_OPTIONS.map((o) => (
          <ShapeTile key={o.value} {...o} spec={resolvePanelShape(o.value)} selected={current === o.value} onSelect={select} />
        ))}
        {customShapes.map((s) => {
          const ref = customShapeRef(s.id);
          return <ShapeTile key={ref} value={ref} label={s.name} hint={`${s.name} (your shape)`} spec={s} selected={current === ref} onSelect={select} />;
        })}
      </Box>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mt: 3, mb: 1 }}>
        <Typography variant="subtitle1" component="h3" sx={{ flexGrow: 1 }}>
          Your shapes
        </Typography>
        <Button size="small" startIcon={<ContentCopyIcon />} disabled={isFull} onClick={() => create(copyName(currentName, customShapes), currentSpec ?? roundedSpec(radius))}>
          Copy current shape
        </Button>
        <Button size="small" variant="outlined" startIcon={<AddIcon />} disabled={isFull} onClick={() => create('', NEW_SHAPE)}>
          New shape
        </Button>
      </Box>
      <Typography variant="body2" color="text.secondary">
        {isFull
          ? `You have the most shapes the app can keep (${MAX_CUSTOM_SHAPES}). Delete one to make another.`
          : 'Set each corner and edge yourself. To share your shapes, export them in Layout Packs.'}
      </Typography>
      {customShapes.length > 0 && (
        <List disablePadding aria-label="Your shapes" sx={{ mt: 1 }}>
          {customShapes.map((s) => (
            <ListItem key={s.id} divider disableGutters sx={{ gap: 2 }}>
              <ShapeSwatch spec={s} />
              <ListItemText primary={s.name} slotProps={{ primary: { noWrap: true } }} />
              <Box sx={{ display: 'flex', flexShrink: 0 }}>
                <Tooltip title="Edit or rename">
                  <IconButton onClick={() => setEditing({ shape: s, isNew: false })} aria-label={`Edit ${s.name}`}>
                    <EditIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Duplicate">
                  <span>
                    <IconButton disabled={isFull} onClick={() => create(copyName(s.name, customShapes), s)} aria-label={`Duplicate ${s.name}`}>
                      <ContentCopyIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
                <Tooltip title="Delete">
                  <IconButton onClick={() => setDeleting(s)} aria-label={`Delete ${s.name}`}>
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Box>
            </ListItem>
          ))}
        </List>
      )}

      {editing && (
        <PanelShapeEditorDialog initial={editing.shape} isNew={editing.isNew} onSave={handleSave} onClose={() => setEditing(null)} />
      )}
      <Dialog open={deleting !== null} onClose={() => setDeleting(null)} aria-labelledby="delete-shape-title">
        <DialogTitle id="delete-shape-title">Delete this shape?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {deleting?.name} will be removed for good.
            {deleting && customShapeRef(deleting.id) === shape ? ' Your panels use it now and will go back to the default shape.' : ''}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleting(null)}>Cancel</Button>
          <Button color="error" onClick={handleDelete}>
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
