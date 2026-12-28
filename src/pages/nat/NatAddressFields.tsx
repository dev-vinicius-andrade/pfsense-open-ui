import { Autocomplete, Box, FormControlLabel, Switch, TextField } from '@mui/material';
import type { AddressOption } from '@/utils/filterAddress';

interface AddressFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: AddressOption[];
  placeholder?: string;
  helperText?: string;
  error?: boolean;
}

/** Free text (address, subnet or alias) with the built-in choices to pick from. */
export function AddressField({ label, value, onChange, options, placeholder, helperText, error }: AddressFieldProps) {
  return (
    <Autocomplete
      freeSolo
      options={options.map((o) => o.value)}
      inputValue={value}
      onInputChange={(_e, next) => onChange(next)}
      // A chosen value would otherwise filter the list down to itself.
      filterOptions={(all, state) => (all.includes(state.inputValue) ? all : all.filter((v) => v.includes(state.inputValue)))}
      renderOption={({ key, ...props }, option) => (
        <Box component="li" key={key} {...props} sx={{ justifyContent: 'space-between !important', gap: 2 }}>
          <span>{options.find((o) => o.value === option)?.label}</span>
          <Box component="span" sx={{ color: 'text.secondary', fontSize: '0.8125rem' }}>{option}</Box>
        </Box>
      )}
      renderInput={(params) => (
        <TextField {...params} label={label} placeholder={placeholder} helperText={helperText} error={error} />
      )}
    />
  );
}

export function ToggleField({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return <FormControlLabel control={<Switch checked={value} onChange={(e) => onChange(e.target.checked)} />} label={label} />;
}
