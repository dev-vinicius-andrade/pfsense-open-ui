import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Paper, Typography } from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import { fetchSettings, packageQueryKey, updateObject, type PackageRow } from '@/api/modules/bindRadius';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import type { FormValues } from '@/api/modules/openui';
import { incomplete, toBody, toFormValues, type FieldGroup } from './fields';
import { GroupedForm } from './GroupedForm';
import { PackageGate } from './PackageGate';

interface Props {
  title: string;
  path: string;
  groups: FieldGroup[];
  intro?: string;
}

function Form({ title, path, groups, intro, row }: Props & { row: PackageRow }) {
  const queryClient = useQueryClient();
  const [edited, setEdited] = useState<FormValues | null>(null);
  const save = useMutation({
    mutationFn: (values: FormValues) => updateObject(path, toBody(groups, values)),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [...packageQueryKey, path] });
      setEdited(null);
    },
  });
  const values = edited ?? toFormValues(groups, row);
  return (
    <Paper sx={{ p: 3, maxWidth: 720 }}>
      <Typography variant="h6">{title}</Typography>
      {intro && <Alert severity="info" sx={{ mt: 1 }}>{intro}</Alert>}
      <GroupedForm groups={groups} values={values} existing onChange={(next) => { save.reset(); setEdited(next); }} />
      <MutationErrorAlert error={save.error} sx={{ mt: 1 }} />
      {save.isSuccess && <Alert severity="success" sx={{ mt: 1 }}>Saved.</Alert>}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
        <Button
          variant="contained"
          startIcon={<SaveIcon />}
          disabled={!edited || save.isPending || incomplete(groups, values, true)}
          onClick={() => save.mutate(values)}
        >
          {save.isPending ? 'Saving...' : 'Save'}
        </Button>
      </Box>
    </Paper>
  );
}

/** One settings object of a package: read, edit, save. */
export function PackageSettings(props: Props) {
  return (
    <PackageGate queryKey={[...packageQueryKey, props.path]} queryFn={() => fetchSettings(props.path)}>
      {(row) => <Form {...props} row={row} />}
    </PackageGate>
  );
}
