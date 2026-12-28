import { useState, type ReactNode } from 'react';
import { Box, Button } from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import type { Dhcp6Change, Dhcp6Values } from '@/api/modules/dhcp6';
import { FieldGrid } from './FieldGrid';
import type { Field } from './fields';
import { useDhcp6Change } from './useDhcp6Change';

/** A form that sends only what was changed. */
export function SettingsForm({ fields, stored, target, children }: {
  fields: Field[];
  stored: Dhcp6Values;
  target: Omit<Dhcp6Change, 'values'>;
  children?: (values: Dhcp6Values, change: (key: string, value: unknown) => void) => ReactNode;
}) {
  const [changes, setChanges] = useState<Dhcp6Values>({});
  const save = useDhcp6Change(() => setChanges({}));
  const values = { ...stored, ...changes };
  const change = (key: string, value: unknown) => setChanges((c) => ({ ...c, [key]: value }));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <FieldGrid fields={fields} values={values} onChange={change} />
      {children?.(values, change)}
      <MutationErrorAlert error={save.error} />
      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button
          variant="contained"
          startIcon={<SaveIcon />}
          disabled={save.isPending || Object.keys(changes).length === 0}
          onClick={() => save.mutate({ ...target, values: changes })}
        >
          {save.isPending ? 'Saving...' : 'Save Settings'}
        </Button>
      </Box>
    </Box>
  );
}
