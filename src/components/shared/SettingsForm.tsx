import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Alert, Box, Button } from '@mui/material';
import type { FormValues } from '@/api/modules/openui';
import { MutationErrorAlert } from './MutationErrorAlert';
import { SpecForm, type Field } from './SpecForm';

/** A settings page: edits a copy of `initial` and saves it; `onSaved` runs after the firewall accepted it. */
export function SettingsForm({ fields, initial, save, onSaved }: {
  fields: Field[];
  initial: FormValues;
  save: (values: FormValues) => Promise<unknown>;
  onSaved?: () => void;
}) {
  const [values, setValues] = useState(initial);
  const mutation = useMutation({ mutationFn: save, onSuccess: onSaved });
  return (
    <Box sx={{ maxWidth: 640, mb: 2 }}>
      <SpecForm fields={fields} values={values} onChange={(next) => { mutation.reset(); setValues(next); }} />
      <MutationErrorAlert error={mutation.error} sx={{ mt: 1 }} />
      {mutation.isSuccess && <Alert severity="success" sx={{ mt: 1 }}>Saved.</Alert>}
      <Button variant="contained" size="small" sx={{ mt: 1.5 }} disabled={mutation.isPending} onClick={() => mutation.mutate(values)}>
        Save
      </Button>
    </Box>
  );
}
