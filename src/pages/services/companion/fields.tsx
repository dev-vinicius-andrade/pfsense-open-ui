import type { ReactNode } from 'react';
import { Box, Button, Checkbox, FormControlLabel, IconButton, ListItemText, MenuItem, TextField, Typography } from '@mui/material';
import type { SxProps, Theme } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';

export function Check({ label, checked, onChange, disabled }: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return <FormControlLabel label={label} disabled={disabled} control={<Checkbox checked={checked} onChange={(e) => onChange(e.target.checked)} />} />;
}

export function Text({ label, value, onChange, helperText, type, placeholder, sx, multiline }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  helperText?: string;
  type?: string;
  placeholder?: string;
  sx?: SxProps<Theme>;
  multiline?: boolean;
}) {
  return (
    <TextField
      label={label}
      value={value}
      type={type}
      multiline={multiline}
      minRows={multiline ? 3 : undefined}
      placeholder={placeholder}
      helperText={helperText}
      // Keeps the browser from filling in the sign-in password of this UI.
      autoComplete={type === 'password' ? 'new-password' : 'off'}
      onChange={(e) => onChange(e.target.value)}
      sx={{ flex: 1, minWidth: 200, ...sx }}
    />
  );
}

export type Option = [value: string, label: string];

/** A select; a stored value that is no longer offered stays visible. */
export function Select({ label, value, options, onChange, helperText }: {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  helperText?: string;
}) {
  const all: Option[] = options.some(([v]) => v === value) ? options : [...options, [value, value]];
  return (
    <TextField select label={label} value={value} helperText={helperText} onChange={(e) => onChange(e.target.value)} sx={{ flex: 1, minWidth: 200 }} slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}>
      {all.map(([v, text]) => <MenuItem key={v} value={v}>{text}</MenuItem>)}
    </TextField>
  );
}

export function MultiSelect({ label, value, options, onChange, helperText }: {
  label: string;
  value: string[];
  options: Option[];
  onChange: (value: string[]) => void;
  helperText?: string;
}) {
  const labels = Object.fromEntries(options);
  return (
    <TextField
      select
      label={label}
      value={value}
      helperText={helperText}
      onChange={(e) => onChange(typeof e.target.value === 'string' ? e.target.value.split(',') : e.target.value)}
      slotProps={{ select: { multiple: true, renderValue: (chosen) => (chosen as string[]).map((v) => labels[v] ?? v).join(', ') } }}
      sx={{ flex: 1, minWidth: 240 }}
    >
      {[...new Set([...options.map(([v]) => v), ...value])].map((v) => (
        <MenuItem key={v} value={v}>
          <Checkbox size="small" checked={value.includes(v)} />
          <ListItemText primary={labels[v] ?? v} />
        </MenuItem>
      ))}
    </TextField>
  );
}

export const Row = ({ children }: { children: ReactNode }) => (
  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'flex-start' }}>{children}</Box>
);

/** A list of entries, each with its own fields and a remove button. */
export function Entries<E>({ title, noun, items, onChange, create, children }: {
  title: string;
  /** One entry, for the buttons. */
  noun: string;
  items: E[];
  onChange: (items: E[]) => void;
  create: () => E;
  children: (item: E, change: (changes: Partial<E>) => void) => ReactNode;
}) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="subtitle1">{title}</Typography>
      {items.map((item, index) => (
        // Entries have no id of their own; fields are controlled, so the position is a safe key.
        <Box key={index} role="group" aria-label={`${noun} ${index + 1}`} sx={{ display: 'flex', gap: 1, p: 2, border: 1, borderColor: 'divider', borderRadius: 1 }}>
          <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
            {children(item, (changes) => onChange(items.map((it, i) => (i === index ? { ...it, ...changes } : it))))}
          </Box>
          <IconButton aria-label={`Remove ${noun} ${index + 1}`} onClick={() => onChange(items.filter((_, i) => i !== index))} sx={{ alignSelf: 'flex-start' }}>
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Box>
      ))}
      <Box>
        <Button startIcon={<AddIcon />} onClick={() => onChange([...items, create()])}>Add {noun}</Button>
      </Box>
    </Box>
  );
}
