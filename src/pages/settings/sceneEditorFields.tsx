import { useId, useState, type ChangeEvent } from 'react';
import { Box, Button, FormHelperText, IconButton, MenuItem, Slider, TextField, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CloseIcon from '@mui/icons-material/Close';
import UploadIcon from '@mui/icons-material/Upload';
import {
  MAX_SCENE_IMAGE_CHARS,
  loginImageSchema,
  sceneParticleSchema,
  scenePatternSchema,
  type SceneLayer,
} from '@/config/schema';
import { normaliseHex } from '@/scenes/login/sceneAccent';
import { ACCEPTED_IMAGE_TYPES, prepareImage } from '@/scenes/login/image/prepareImage';
import { PARTICLE_LABELS, PATTERN_LABELS } from '@/scenes/custom/paintScene';

const COLUMNS = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 2, alignItems: 'start' } as const;

/** A colour as a swatch that opens the system picker, next to its editable hex value. */
function ColorField({ label, value, onChange, onRemove }: { label: string; value: string; onChange: (hex: string) => void; onRemove?: () => void }) {
  const [draft, setDraft] = useState(value);
  const [synced, setSynced] = useState(value);
  if (value !== synced) {
    setSynced(value);
    if (normaliseHex(draft) !== value) setDraft(value);
  }
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <Box
        component="input"
        type="color"
        aria-label={label}
        value={value}
        onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
        sx={{
          width: 40,
          height: 40,
          p: 0.5,
          flexShrink: 0,
          border: 1,
          borderColor: 'divider',
          borderRadius: 1,
          bgcolor: 'transparent',
          cursor: 'pointer',
          '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
        }}
      />
      <TextField
        size="small"
        label={`${label} (hex)`}
        value={draft}
        error={normaliseHex(draft) === undefined}
        onChange={(e) => {
          setDraft(e.target.value);
          const hex = normaliseHex(e.target.value);
          if (hex) onChange(hex);
        }}
        onBlur={() => setDraft(value)}
        slotProps={{ htmlInput: { maxLength: 7, spellCheck: false, autoCapitalize: 'off', autoCorrect: 'off' } }}
        sx={{ flex: 1, minWidth: 0 }}
      />
      {onRemove && (
        <IconButton size="small" onClick={onRemove} aria-label={`Remove ${label.toLowerCase()}`}>
          <CloseIcon fontSize="small" />
        </IconButton>
      )}
    </Box>
  );
}

interface NumberFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format?: (value: number) => string;
  onChange: (value: number) => void;
}

const percent = (value: number) => `${Math.round(value * 100)}%`;
const plain = (value: number) => String(value);

function NumberField({ label, value, min, max, step, format = plain, onChange }: NumberFieldProps) {
  const id = useId();
  return (
    <Box sx={{ px: 0.5 }}>
      <Typography id={id} variant="body2" sx={{ display: 'flex', justifyContent: 'space-between' }}>
        <span>{label}</span>
        <Box component="span" sx={{ color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>
          {format(value)}
        </Box>
      </Typography>
      <Slider
        size="small"
        value={value}
        min={min}
        max={max}
        step={step}
        aria-label={label}
        getAriaValueText={format}
        onChange={(_, next) => onChange(next as number)}
      />
    </Box>
  );
}

function ChoiceField<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { value: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <TextField select fullWidth size="small" label={label} value={value} onChange={(e) => onChange(e.target.value as T)}>
      {options.map((option) => (
        <MenuItem key={option.value} value={option.value}>
          {option.label}
        </MenuItem>
      ))}
    </TextField>
  );
}

/** The picture of an `image` layer: uploaded (made small enough for a scene) or an address. */
function PictureField({ src, onChange }: { src: string; onChange: (src: string) => void }) {
  const uploaded = src.startsWith('data:');
  const [address, setAddress] = useState(uploaded ? '' : src);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const result = await prepareImage(file, undefined, MAX_SCENE_IMAGE_CHARS);
      if (result.ok) {
        onChange(result.dataUrl);
        setAddress('');
      } else setError(result.error);
    } finally {
      setBusy(false);
    }
  };

  const commitAddress = () => {
    const value = address.trim();
    if (value === '' || value === src) return;
    if (loginImageSchema.safeParse(value).success) {
      setError(null);
      onChange(value);
    } else setError('Enter an https:// address or a /path on this server, without spaces or quotes.');
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2, mb: 1.5 }}>
        <Button component="label" variant="outlined" size="small" startIcon={<UploadIcon />} disabled={busy}>
          {busy ? 'Preparing picture…' : 'Upload picture'}
          <input hidden type="file" accept={ACCEPTED_IMAGE_TYPES.join(',')} aria-label="Upload scene picture" onChange={(e) => void handleFile(e)} />
        </Button>
        <Typography variant="body2" color="text.secondary">
          {src === '' ? 'No picture yet' : uploaded ? `Uploaded picture, ${Math.round(src.length / 1024)} KB` : 'Loaded from an address'}
        </Typography>
      </Box>
      <TextField
        fullWidth
        size="small"
        label="Or use an address"
        placeholder="https://example.com/picture.jpg or /images/picture.jpg"
        value={address}
        onChange={(e) => {
          setAddress(e.target.value);
          setError(null);
        }}
        onBlur={commitAddress}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commitAddress();
          }
        }}
        slotProps={{ inputLabel: { shrink: true } }}
      />
      {error && (
        <FormHelperText error role="alert">
          {error}
        </FormHelperText>
      )}
    </Box>
  );
}

const PATTERN_CHOICES = scenePatternSchema.options.map((value) => ({ value, label: PATTERN_LABELS[value] }));
const PARTICLE_CHOICES = sceneParticleSchema.options.map((value) => ({ value, label: PARTICLE_LABELS[value] }));
const SHAPE_CHOICES = [
  { value: 'linear', label: 'Straight' },
  { value: 'radial', label: 'Round' },
] as const;

/** The controls of one layer. Every control hands back a value the schema accepts, so the preview never breaks. */
export function LayerFields({ layer, onChange }: { layer: SceneLayer; onChange: (layer: SceneLayer) => void }) {
  const opacity = (
    <NumberField label="Strength" value={layer.opacity} min={0} max={1} step={0.05} format={percent} onChange={(v) => onChange({ ...layer, opacity: v })} />
  );
  const speedText = (value: number) => (value === 0 ? 'Still' : `${value}x`);

  switch (layer.type) {
    case 'solid':
      return (
        <Box sx={COLUMNS}>
          <ColorField label="Colour" value={layer.color} onChange={(color) => onChange({ ...layer, color })} />
          {opacity}
        </Box>
      );
    case 'gradient': {
      const { colors } = layer;
      return (
        <Box sx={COLUMNS}>
          {colors.map((color, i) => (
            <ColorField
              key={i}
              label={`Colour ${i + 1}`}
              value={color}
              onChange={(hex) => onChange({ ...layer, colors: colors.map((c, j) => (j === i ? hex : c)) })}
              onRemove={colors.length > 2 ? () => onChange({ ...layer, colors: colors.filter((_, j) => j !== i) }) : undefined}
            />
          ))}
          {colors.length < 4 && (
            <Button size="small" startIcon={<AddIcon />} onClick={() => onChange({ ...layer, colors: [...colors, colors[colors.length - 1]] })} sx={{ justifySelf: 'start', my: 0.5 }}>
              Add colour
            </Button>
          )}
          <ChoiceField label="Shape" value={layer.shape} options={SHAPE_CHOICES} onChange={(shape) => onChange({ ...layer, shape })} />
          {layer.shape === 'linear' ? (
            <NumberField label="Direction" value={layer.angle} min={0} max={360} step={5} format={(v) => `${v}°`} onChange={(angle) => onChange({ ...layer, angle })} />
          ) : (
            <>
              <NumberField label="Centre, left to right" value={layer.x} min={0} max={100} step={1} format={(v) => `${v}%`} onChange={(x) => onChange({ ...layer, x })} />
              <NumberField label="Centre, top to bottom" value={layer.y} min={0} max={100} step={1} format={(v) => `${v}%`} onChange={(y) => onChange({ ...layer, y })} />
            </>
          )}
          {opacity}
        </Box>
      );
    }
    case 'pattern':
      return (
        <Box sx={COLUMNS}>
          <ChoiceField label="Pattern" value={layer.pattern} options={PATTERN_CHOICES} onChange={(pattern) => onChange({ ...layer, pattern })} />
          <ColorField label="Colour" value={layer.color} onChange={(color) => onChange({ ...layer, color })} />
          {opacity}
          <NumberField label="Size" value={layer.scale} min={0.5} max={3} step={0.1} format={(v) => `${v}x`} onChange={(scale) => onChange({ ...layer, scale })} />
          <NumberField label="Movement" value={layer.speed} min={0} max={3} step={0.25} format={speedText} onChange={(speed) => onChange({ ...layer, speed })} />
        </Box>
      );
    case 'particles':
      return (
        <Box sx={COLUMNS}>
          <ChoiceField label="Kind" value={layer.kind} options={PARTICLE_CHOICES} onChange={(kind) => onChange({ ...layer, kind })} />
          <ColorField label="Colour" value={layer.color} onChange={(color) => onChange({ ...layer, color })} />
          {opacity}
          <NumberField label="Amount" value={layer.density} min={1} max={60} step={1} onChange={(density) => onChange({ ...layer, density })} />
          <NumberField label="Size" value={layer.size} min={0.5} max={2} step={0.1} format={(v) => `${v}x`} onChange={(size) => onChange({ ...layer, size })} />
          <NumberField label="Movement" value={layer.speed} min={0} max={3} step={0.25} format={speedText} onChange={(speed) => onChange({ ...layer, speed })} />
        </Box>
      );
    case 'image':
      return (
        <Box sx={{ display: 'grid', gap: 2 }}>
          <PictureField src={layer.src} onChange={(src) => onChange({ ...layer, src })} />
          <Box sx={{ maxWidth: 260 }}>{opacity}</Box>
        </Box>
      );
  }
}
