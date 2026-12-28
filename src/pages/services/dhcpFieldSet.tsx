import { Checkbox, FormControlLabel, TextField } from '@mui/material';
import { ListField } from './DhcpListField';

export type DhcpValues = Record<string, unknown> & { deny_unknown?: string };

/** Inputs bound to one object of DHCP settings. Plain calls, not components, so typing keeps focus. */
export function dhcpFields(value: object, onChange: (field: string, next: unknown) => void) {
  const values = value as DhcpValues;
  return {
    text: (field: string, label: string, extra: { helperText?: string; placeholder?: string; required?: boolean } = {}) => (
      <TextField
        label={label}
        value={(values[field] as string | undefined) ?? ''}
        onChange={(e) => onChange(field, e.target.value)}
        sx={{ flex: 1, minWidth: 240 }}
        {...extra}
      />
    ),
    list: (field: string, label: string, helperText?: string) => (
      <ListField
        label={label}
        helperText={helperText}
        value={(values[field] as string[] | undefined) ?? []}
        onChange={(next) => onChange(field, next)}
      />
    ),
    seconds: (field: string, label: string, placeholder: string) => (
      <TextField
        label={label}
        type="number"
        placeholder={placeholder}
        value={(values[field] as number | undefined) || ''}
        onChange={(e) => onChange(field, Number(e.target.value))}
        sx={{ flex: 1, minWidth: 240 }}
      />
    ),
    flag: (field: string, label: string) => (
      <FormControlLabel
        control={<Checkbox checked={Boolean(values[field])} onChange={(e) => onChange(field, e.target.checked)} />}
        label={label}
      />
    ),
  };
}

/** How many of these have a value, so a closed group can say so. */
export const inUse = (value: object, ...fields: string[]) =>
  fields.filter((name) => {
    const v = (value as DhcpValues)[name];
    return Array.isArray(v) ? v.length > 0 : Boolean(v);
  }).length;
