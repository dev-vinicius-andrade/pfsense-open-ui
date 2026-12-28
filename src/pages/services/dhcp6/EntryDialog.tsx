import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import type { Dhcp6Change, Dhcp6Values } from '@/api/modules/dhcp6';
import { FieldGrid } from './FieldGrid';
import type { Field } from './fields';
import { OptionRows } from './OptionRows';
import { useDhcp6Change } from './useDhcp6Change';

/** Adds or edits one pool or static mapping. */
export function EntryDialog({ title, fields, stored, target, options = false, onClose }: {
  title: string;
  fields: Field[];
  stored: Dhcp6Values;
  target: Omit<Dhcp6Change, 'values'>;
  /** Show the additional BOOTP/DHCP option rows (ISC only). */
  options?: boolean;
  onClose: () => void;
}) {
  const adding = target.index === -1;
  const [changes, setChanges] = useState<Dhcp6Values>({});
  const save = useDhcp6Change(onClose);
  const values = { ...stored, ...changes };
  const change = (key: string, value: unknown) => setChanges((c) => ({ ...c, [key]: value }));

  return (
    <Dialog open onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '8px !important' }}>
        <FieldGrid fields={fields} values={values} onChange={change} />
        {options && <OptionRows values={values} onChange={change} />}
        <MutationErrorAlert error={save.error} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          disabled={save.isPending}
          onClick={() => save.mutate({ ...target, values: adding ? values : changes })}
        >
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
}
