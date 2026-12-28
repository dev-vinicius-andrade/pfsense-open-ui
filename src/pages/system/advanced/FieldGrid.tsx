import { Box, FormControlLabel, FormHelperText, MenuItem, Switch, TextField, Typography } from '@mui/material';
import type { Values } from '@/api/modules/systemSettings';
import type { Field } from './fields';

interface Props {
  fields: Field[];
  values: Values;
  onChange: (name: string, value: unknown) => void;
  showHelp: boolean;
}

function Control({ field, values, onChange, showHelp }: Omit<Props, 'fields'> & { field: Field }) {
  const value = values[field.name];
  const help = showHelp ? field.help : undefined;

  if (field.type === 'switch') {
    return (
      <Box>
        <FormControlLabel
          label={field.label}
          control={<Switch checked={value === true} onChange={(e) => onChange(field.name, e.target.checked)} />}
        />
        {help && <FormHelperText>{help}</FormHelperText>}
      </Box>
    );
  }

  const multiple = field.type === 'multiselect';
  const select = multiple || field.type === 'select';
  const stored = field.type === 'password' && values[`${field.name}_set`] === true;
  return (
    <TextField
      label={field.label}
      size="small"
      fullWidth
      select={select}
      type={field.type === 'password' ? 'password' : field.type === 'number' ? 'number' : 'text'}
      value={multiple ? (Array.isArray(value) ? value : []) : String(value ?? '')}
      onChange={(e) => onChange(field.name, e.target.value)}
      helperText={stored ? `A value is stored; leave blank to keep it. ${help ?? ''}` : help}
      autoComplete={field.type === 'password' ? 'new-password' : 'off'}
      slotProps={select ? { select: { multiple, displayEmpty: true }, inputLabel: { shrink: true } } : undefined}
    >
      {select && field.options?.map(([id, label]) => <MenuItem key={id} value={id}>{label}</MenuItem>)}
    </TextField>
  );
}

/** The fields of a settings form, grouped under their section titles. */
export function FieldGrid({ fields, values, onChange, showHelp }: Props) {
  const visible = fields.filter((f) => !f.when || f.when(values));
  const sections = [...new Set(visible.map((f) => f.section ?? ''))];
  return (
    <>
      {sections.map((section) => (
        <Box key={section}>
          {section && <Typography variant="subtitle2" sx={{ mb: 1 }}>{section}</Typography>}
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 2, alignItems: 'start' }}>
            {visible.filter((f) => (f.section ?? '') === section).map((field) => (
              <Control key={field.name} field={field} values={values} onChange={onChange} showHelp={showHelp} />
            ))}
          </Box>
        </Box>
      ))}
    </>
  );
}
