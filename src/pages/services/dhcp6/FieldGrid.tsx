import { Box, Checkbox, FormControlLabel, FormHelperText, ListItemText, MenuItem, TextField, Typography } from '@mui/material';
import type { Dhcp6Values } from '@/api/modules/dhcp6';
import { ListField } from '../DhcpListField';
import type { Field } from './fields';

/** Renders a declared form. `values` is what is shown; `onChange` gets one changed key at a time. */
export function FieldGrid({ fields, values, onChange }: {
  fields: Field[];
  values: Dhcp6Values;
  onChange: (key: string, value: unknown) => void;
}) {
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', alignItems: 'start' }}>
      {fields.filter((f) => !f.show || f.show(values)).map((field) => {
        const full = { gridColumn: '1 / -1' };
        if (field.type === 'section') {
          return <Typography key={field.key} variant="subtitle1" sx={{ ...full, mt: 1 }}>{field.label}</Typography>;
        }
        if (field.type === 'bool') {
          return (
            <Box key={field.key}>
              <FormControlLabel
                label={field.label}
                control={<Checkbox checked={values[field.key] === true} disabled={field.disabled} onChange={(e) => onChange(field.key, e.target.checked)} />}
              />
              {field.help && <FormHelperText>{field.help}</FormHelperText>}
            </Box>
          );
        }
        if (field.type === 'list') {
          return (
            <ListField
              key={field.key}
              label={field.label}
              helperText={field.help}
              placeholder={field.placeholder}
              value={(values[field.key] as string[] | undefined) ?? []}
              onChange={(next) => onChange(field.key, next)}
            />
          );
        }
        if (field.type === 'multi') {
          const chosen = (values[field.key] as string[] | undefined) ?? [];
          const labels = new Map(field.options);
          return (
            <TextField
              key={field.key}
              select
              label={field.label}
              helperText={field.help}
              value={chosen}
              onChange={(e) => onChange(field.key, typeof e.target.value === 'string' ? e.target.value.split(',') : e.target.value)}
              slotProps={{ select: { multiple: true, renderValue: (v) => (v as string[]).map((id) => labels.get(id) ?? id).join(', ') } }}
            >
              {(field.options ?? []).map(([value, label]) => (
                <MenuItem key={value} value={value}>
                  <Checkbox size="small" checked={chosen.includes(value)} />
                  <ListItemText primary={label} />
                </MenuItem>
              ))}
            </TextField>
          );
        }
        const value = String(values[field.key] ?? '');
        const options = field.options;
        return (
          <TextField
            key={field.key}
            select={field.type === 'select'}
            multiline={field.type === 'multiline'}
            minRows={field.type === 'multiline' ? 4 : undefined}
            type={field.type === 'secret' ? 'password' : undefined}
            autoComplete={field.type === 'secret' ? 'new-password' : 'off'}
            label={field.label}
            helperText={field.help}
            placeholder={field.placeholder}
            disabled={field.disabled}
            value={value}
            onChange={(e) => onChange(field.key, e.target.value)}
            sx={field.type === 'multiline' ? full : undefined}
            slotProps={field.type === 'select' ? { select: { displayEmpty: true }, inputLabel: { shrink: true } } : undefined}
          >
            {field.type === 'select' && (options ?? []).map(([key, label]) => <MenuItem key={key} value={key}>{label}</MenuItem>)}
            {field.type === 'select' && !(options ?? []).some(([key]) => key === value) && <MenuItem value={value}>{value}</MenuItem>}
          </TextField>
        );
      })}
    </Box>
  );
}
