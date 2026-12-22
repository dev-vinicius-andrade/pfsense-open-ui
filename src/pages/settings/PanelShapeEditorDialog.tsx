import { useId, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Slider,
  TextField,
  Typography,
} from '@mui/material';
import {
  MAX_CORNER_SIZE,
  MAX_EDGE_COUNT,
  MAX_EDGE_DEPTH,
  MAX_EDGE_WIDTH,
  MAX_SHAPE_NAME_LENGTH,
  MIN_EDGE_DEPTH,
  MIN_EDGE_WIDTH,
  customPanelShapeSchema,
  type CustomPanelShape,
  type ShapeCorner,
  type ShapeCornerStyle,
  type ShapeEdge,
  type ShapeEdgeStyle,
} from '@/config/panelShapeSchema';
import { PanelShapePreview } from './PanelShapePreview';

type CornerKey = keyof NonNullable<CustomPanelShape['corners']>;
type EdgeKey = keyof NonNullable<CustomPanelShape['edges']>;

const CORNERS: { key: CornerKey; label: string }[] = [
  { key: 'topLeft', label: 'Top left corner' },
  { key: 'topRight', label: 'Top right corner' },
  { key: 'bottomRight', label: 'Bottom right corner' },
  { key: 'bottomLeft', label: 'Bottom left corner' },
];

const EDGES: { key: EdgeKey; label: string }[] = [
  { key: 'top', label: 'Top edge' },
  { key: 'right', label: 'Right edge' },
  { key: 'bottom', label: 'Bottom edge' },
  { key: 'left', label: 'Left edge' },
];

const CORNER_STYLES: { value: ShapeCornerStyle; label: string }[] = [
  { value: 'square', label: 'Square' },
  { value: 'round', label: 'Round' },
  { value: 'cut', label: 'Cut' },
  { value: 'scoop', label: 'Scoop' },
  { value: 'step', label: 'Step' },
];

const EDGE_STYLES: { value: ShapeEdgeStyle; label: string }[] = [
  { value: 'straight', label: 'Straight' },
  { value: 'notch', label: 'Notch' },
  { value: 'bite', label: 'Round bite' },
  { value: 'bump', label: 'Bump' },
  { value: 'wave', label: 'Wave' },
  { value: 'point', label: 'Point' },
  { value: 'lean', label: 'Lean' },
];

const NEW_CORNER: ShapeCorner = { style: 'square', size: 16 };
const NEW_EDGE: ShapeEdge = { style: 'straight', depth: 10, width: 48, count: 1 };

const HAS_WIDTH = new Set<ShapeEdgeStyle>(['notch', 'bite', 'bump']);
const HAS_COUNT = new Set<ShapeEdgeStyle>(['notch', 'bite', 'bump', 'wave']);

const SAMPLE_BODY =
  'Sample content, first line to last. The app keeps this text and the title clear of every cut corner and edge, at any panel size.';

interface StyleSelectProps<S extends string> {
  label: string;
  value: S;
  options: { value: S; label: string }[];
  onChange: (value: S) => void;
}

function StyleSelect<S extends string>({ label, value, options, onChange }: StyleSelectProps<S>) {
  const id = useId();
  return (
    <TextField
      select
      size="small"
      fullWidth
      id={id}
      label={label}
      value={value}
      onChange={(e) => {
        const next = options.find((o) => o.value === e.target.value);
        if (next) onChange(next.value);
      }}
      slotProps={{ select: { native: true } }}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </TextField>
  );
}

interface NumberSliderProps {
  part: string;
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  onChange: (value: number) => void;
}

function NumberSlider({ part, label, value, min, max, unit = 'px', onChange }: NumberSliderProps) {
  const text = `${value}${unit}`;
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: '48px 1fr 48px', alignItems: 'center', gap: 1.5, px: 0.5 }}>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Slider
        size="small"
        value={value}
        min={min}
        max={max}
        onChange={(_, v) => onChange(v as number)}
        aria-label={`${part} ${label.toLowerCase()}`}
        getAriaValueText={() => text}
      />
      <Typography variant="caption" sx={{ textAlign: 'right' }}>
        {text}
      </Typography>
    </Box>
  );
}

interface PanelShapeEditorDialogProps {
  /** The shape as it starts out; its id does not change, so renaming keeps it in use. */
  initial: CustomPanelShape;
  isNew: boolean;
  onSave: (shape: CustomPanelShape) => void;
  onClose: () => void;
}

/** Mount it to open it: the draft lives as long as the dialog. */
export function PanelShapeEditorDialog({ initial, isNew, onSave, onClose }: PanelShapeEditorDialogProps) {
  const titleId = useId();
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<string | null>(null);

  const setCorner = (key: CornerKey, patch: Partial<ShapeCorner>) =>
    setDraft((d) => ({ ...d, corners: { ...d.corners, [key]: { ...NEW_CORNER, ...d.corners?.[key], ...patch } } }));
  const setEdge = (key: EdgeKey, patch: Partial<ShapeEdge>) =>
    setDraft((d) => ({ ...d, edges: { ...d.edges, [key]: { ...NEW_EDGE, ...d.edges?.[key], ...patch } } }));

  const copyFirstCorner = () => {
    const corner = draft.corners?.topLeft ?? NEW_CORNER;
    setDraft((d) => ({ ...d, corners: { topLeft: corner, topRight: corner, bottomRight: corner, bottomLeft: corner } }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim()) {
      setError('Give the shape a name.');
      return;
    }
    const parsed = customPanelShapeSchema.safeParse(draft);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'This shape is not valid.');
      return;
    }
    onSave(parsed.data);
    onClose();
  };

  const title = draft.name.trim() || 'Panel title';

  return (
    <Dialog open onClose={onClose} maxWidth="md" fullWidth aria-labelledby={titleId}>
      <Box component="form" onSubmit={handleSubmit} noValidate sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <DialogTitle id={titleId}>{isNew ? 'New panel shape' : 'Edit panel shape'}</DialogTitle>
        <DialogContent dividers>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) 320px' }, gap: 3 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, order: { xs: 2, md: 1 } }}>
              {error && <Alert severity="error">{error}</Alert>}
              <TextField
                autoFocus
                fullWidth
                size="small"
                label="Shape name"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                slotProps={{ htmlInput: { maxLength: MAX_SHAPE_NAME_LENGTH } }}
              />

              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Typography variant="subtitle2" component="h3">
                  Corners
                </Typography>
                <Button size="small" onClick={copyFirstCorner}>
                  Use top left for all
                </Button>
              </Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                {CORNERS.map(({ key, label }) => {
                  const corner = draft.corners?.[key] ?? NEW_CORNER;
                  return (
                    <Box key={key}>
                      <StyleSelect label={label} value={corner.style} options={CORNER_STYLES} onChange={(style) => setCorner(key, { style })} />
                      {corner.style !== 'square' && (
                        <NumberSlider part={label} label="Size" value={corner.size} min={0} max={MAX_CORNER_SIZE} onChange={(size) => setCorner(key, { size })} />
                      )}
                    </Box>
                  );
                })}
              </Box>

              <Typography variant="subtitle2" component="h3">
                Edges
              </Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                {EDGES.map(({ key, label }) => {
                  const edge = draft.edges?.[key] ?? NEW_EDGE;
                  return (
                    <Box key={key}>
                      <StyleSelect label={label} value={edge.style} options={EDGE_STYLES} onChange={(style) => setEdge(key, { style })} />
                      {edge.style !== 'straight' && (
                        <NumberSlider part={label} label="Depth" value={edge.depth} min={MIN_EDGE_DEPTH} max={MAX_EDGE_DEPTH} onChange={(depth) => setEdge(key, { depth })} />
                      )}
                      {HAS_WIDTH.has(edge.style) && (
                        <NumberSlider part={label} label="Width" value={edge.width} min={MIN_EDGE_WIDTH} max={MAX_EDGE_WIDTH} onChange={(width) => setEdge(key, { width })} />
                      )}
                      {HAS_COUNT.has(edge.style) && (
                        <NumberSlider part={label} label="Count" value={edge.count} min={1} max={MAX_EDGE_COUNT} unit="" onChange={(count) => setEdge(key, { count })} />
                      )}
                    </Box>
                  );
                })}
              </Box>
            </Box>

            <Box
              role="group"
              aria-label="Preview"
              // Stays in view while the form scrolls, also above it on a phone.
              sx={{
                order: { xs: 1, md: 2 },
                position: 'sticky',
                top: 0,
                zIndex: 1,
                py: { xs: 1, md: 0 },
                bgcolor: 'background.paper',
                alignSelf: 'start',
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
                minWidth: 0,
              }}
            >
              <PanelShapePreview spec={draft} title={title} body={SAMPLE_BODY} width="100%" height={{ xs: 130, md: 200 }} />
              <Box sx={{ display: { xs: 'none', md: 'block' } }}>
                <PanelShapePreview spec={draft} title={title} body="A small panel" width={180} height={110} />
              </Box>
            </Box>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained">
            {isNew ? 'Create' : 'Save'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
