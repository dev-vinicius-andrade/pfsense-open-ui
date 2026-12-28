import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import type { FormValues } from '@/api/modules/openui';
import { MutationErrorAlert } from './MutationErrorAlert';
import { SpecForm, type Field } from './SpecForm';

interface Props {
  title: string;
  fields: Field[];
  initial: FormValues;
  error: unknown;
  saving: boolean;
  onSave: (values: FormValues) => void;
  onClose: () => void;
}

/** Mount it only while it is open, so each opening starts from `initial`. */
export function FormDialog({ title, fields, initial, error, saving, onSave, onClose }: Props) {
  const [values, setValues] = useState(initial);
  const incomplete = fields.some((f) => f.required && (!f.show || f.show(values)) && !String(values[f.key] ?? ''));
  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <MutationErrorAlert error={error} sx={{ mb: 2 }} />
        <SpecForm fields={fields} values={values} onChange={setValues} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={saving || incomplete} onClick={() => onSave(values)}>Save</Button>
      </DialogActions>
    </Dialog>
  );
}
