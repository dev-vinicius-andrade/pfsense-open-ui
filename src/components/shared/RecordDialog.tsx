import { useState, type ReactNode } from 'react';
import {
  Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, TextField,
} from '@mui/material';
import type { QueryKey } from '@tanstack/react-query';
import { useFirewallWrite } from '@/pages/firewall/useFirewallWrite';
import { MutationErrorAlert } from './MutationErrorAlert';
import { toRecordBody, type RecordField, type RecordValues } from './recordBody';

interface Props {
  title: string;
  fields: RecordField[];
  initial: RecordValues;
  intro?: ReactNode;
  /** The list to reload once saved. */
  queryKey: QueryKey;
  submit: (body: Record<string, unknown>) => Promise<unknown>;
  onClose: () => void;
}

/** A create/edit dialog made from a field list: saves, applies the firewall changes and closes. Mount it per use. */
export function RecordDialog({ title, fields, initial, intro, queryKey, submit, onClose }: Props) {
  const [values, setValues] = useState<RecordValues>(initial);
  const save = useFirewallWrite(queryKey, submit, onClose);
  const visible = fields.filter((f) => !f.show || f.show(values));
  const incomplete = visible.some((f) => f.required && (values[f.key] === undefined || values[f.key] === null || String(values[f.key]).trim() === ''));
  const set = (key: string, value: unknown) => setValues((v) => ({ ...v, [key]: value }));

  return (
    <Dialog open onClose={save.isPending ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <MutationErrorAlert error={save.error} />
          {intro}
          {visible.map((field) => {
            if (field.type === 'custom') return <Box key={field.key}>{field.render?.(values[field.key], (v) => set(field.key, v))}</Box>;
            if (field.type === 'bool') {
              return (
                <FormControlLabel
                  key={field.key}
                  label={field.label}
                  control={<Checkbox checked={Boolean(values[field.key])} onChange={(e) => set(field.key, e.target.checked)} />}
                />
              );
            }
            return (
              <TextField
                key={field.key}
                label={field.label}
                select={field.type === 'select'}
                required={field.required}
                disabled={field.disabled}
                value={String(values[field.key] ?? '')}
                onChange={(e) => set(field.key, e.target.value)}
                helperText={field.help}
                slotProps={{ htmlInput: field.type === 'number' ? { inputMode: 'decimal' } : undefined }}
              >
                {field.type === 'select'
                  ? field.options?.map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)
                  : null}
              </TextField>
            );
          })}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={save.isPending}>Cancel</Button>
        <Button variant="contained" disabled={incomplete || save.isPending} onClick={() => save.mutate(toRecordBody(fields, values))}>
          {save.isPending ? 'Saving...' : 'Save'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
