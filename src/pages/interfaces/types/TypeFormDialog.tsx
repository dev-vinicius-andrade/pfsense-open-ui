import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, FormHelperText,
  MenuItem, TextField, Typography,
} from '@mui/material';
import { saveInterfaceType, type TypeRow, type TypeState } from '@/api/modules/interfaceTypes';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { refreshInterfaceType } from './refreshInterfaceType';
import type { Field, TypeDef, Values } from './typeDefs';

interface Props {
  def: TypeDef;
  state: TypeState;
  /** `null` adds an entry. */
  row: TypeRow | null;
  onClose: () => void;
}

/** Mounted only while open, so each opening starts from fresh form state. */
export function TypeFormDialog({ def, state, row, onClose }: Props) {
  const queryClient = useQueryClient();
  const [values, setValues] = useState<Values>(() => def.values(row, state));
  const [submitted, setSubmitted] = useState(false);
  const problems = def.problems(values, row);
  const change = (key: string, value: Values[string]) => setValues((current) => ({ ...current, [key]: value }));

  const mutation = useMutation({
    mutationFn: () => saveInterfaceType(def.path, row?.key ?? '', def.item(values)),
    onSuccess: async (saved) => {
      await refreshInterfaceType(queryClient, def.path, saved);
      onClose();
    },
  });

  const save = () => {
    setSubmitted(true);
    if (Object.keys(problems).length === 0) mutation.mutate();
  };

  const control = (field: Field) => {
    const error = submitted ? problems[field.key] : undefined;
    const value = values[field.key];
    if (field.type === 'boolean') {
      return (
        <Box>
          <FormControlLabel
            label={field.label}
            control={<Checkbox checked={value === true} onChange={(e) => change(field.key, e.target.checked)} />}
          />
          {(error || field.help) && <FormHelperText error={!!error}>{error || field.help}</FormHelperText>}
        </Box>
      );
    }
    const multiple = field.type === 'multiselect';
    const isSelect = multiple || field.type === 'select';
    return (
      <TextField
        label={field.label}
        select={isSelect}
        type={isSelect ? undefined : field.type}
        autoComplete={field.type === 'password' ? 'new-password' : 'off'}
        value={value ?? (multiple ? [] : '')}
        onChange={(e) => change(field.key, e.target.value)}
        error={!!error}
        helperText={error || field.help}
        slotProps={{ select: { multiple }, inputLabel: isSelect ? { shrink: true } : undefined }}
      >
        {field.options?.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
      </TextField>
    );
  };

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{`${row ? 'Edit' : 'Add'} ${def.noun}`}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <Alert severity="warning">{def.warning}</Alert>
          <MutationErrorAlert error={mutation.error} />
          {def.fields(values, state, row).map((field) => (
            <Box key={field.key} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {field.section && <Typography variant="subtitle2" sx={{ mt: 1 }}>{field.section}</Typography>}
              {control(field)}
            </Box>
          ))}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={mutation.isPending}>Cancel</Button>
        <Button variant="contained" onClick={save} disabled={mutation.isPending}>
          {mutation.isPending ? 'Saving...' : row ? 'Save' : 'Create'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
