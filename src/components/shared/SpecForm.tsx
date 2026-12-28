import { Box, Checkbox, FormControlLabel, MenuItem, TextField } from '@mui/material';
import type { FormValues } from '@/api/modules/openui';

export interface Field {
  key: string;
  label: string;
  type?: 'text' | 'password' | 'check' | 'select' | 'multi' | 'lines';
  options?: [value: string, label: string][];
  help?: string;
  required?: boolean;
  /** Hidden fields keep their value. */
  show?: (values: FormValues) => boolean;
}

/** A form drawn from a list of fields, for the pages that are mostly a long list of settings. */
export function SpecForm({ fields, values, onChange }: { fields: Field[]; values: FormValues; onChange: (values: FormValues) => void }) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, pt: 1 }}>
      {fields.filter((f) => !f.show || f.show(values)).map((f) => {
        const value = values[f.key];
        const set = (next: FormValues[string]) => onChange({ ...values, [f.key]: next });
        if (f.type === 'check') {
          return (
            <FormControlLabel
              key={f.key}
              label={f.label}
              control={<Checkbox checked={value === true} onChange={(e) => set(e.target.checked)} />}
            />
          );
        }
        const select = f.type === 'select' || f.type === 'multi';
        const multi = f.type === 'multi';
        return (
          <TextField
            key={f.key}
            size="small"
            fullWidth
            label={f.label}
            required={f.required}
            helperText={f.help}
            type={f.type === 'password' ? 'password' : 'text'}
            autoComplete={f.type === 'password' ? 'new-password' : 'off'}
            multiline={f.type === 'lines'}
            minRows={f.type === 'lines' ? 2 : undefined}
            select={select}
            slotProps={{ select: { multiple: multi, displayEmpty: true }, inputLabel: select ? { shrink: true } : undefined }}
            value={multi ? (Array.isArray(value) ? value : []) : (value ?? '')}
            onChange={(e) => set(e.target.value)}
          >
            {select && f.options?.map(([v, label]) => <MenuItem key={v} value={v}>{label}</MenuItem>)}
          </TextField>
        );
      })}
    </Box>
  );
}
