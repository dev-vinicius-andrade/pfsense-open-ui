import { useState } from 'react';
import { Box, Button, Paper, Typography } from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import type { FormValues } from '@/api/modules/openui';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { SpecForm } from '@/components/shared/SpecForm';
import type { Group } from './fields';
import { usePortalChange } from './usePortalChange';

/** A form of one zone; `input` wraps the values into the request. */
export function SettingsCard({ groups, initial, input }: {
  groups: Group[];
  initial: FormValues;
  input: (values: FormValues) => Record<string, unknown>;
}) {
  const [edits, setEdits] = useState<FormValues | null>(null);
  const change = usePortalChange();
  const values = edits ?? initial;
  const edit = (next: FormValues) => {
    change.reset();
    setEdits(next);
  };

  return (
    <Paper sx={{ p: 2, mb: 2 }}>
      {groups.map((group) => (
        <Box key={group.title} sx={{ mb: 2 }}>
          <Typography variant="subtitle1">{group.title}</Typography>
          <SpecForm fields={group.fields} values={values} onChange={edit} />
        </Box>
      ))}
      <MutationErrorAlert error={change.error} sx={{ mb: 1 }} />
      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button
          variant="contained"
          startIcon={<SaveIcon />}
          disabled={change.isPending || edits === null}
          onClick={() => change.mutate(input(values), { onSuccess: () => setEdits(null) })}
        >
          {change.isPending ? 'Saving...' : 'Save'}
        </Button>
      </Box>
    </Paper>
  );
}
