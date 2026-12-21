import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Autocomplete, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, TextField,
} from '@mui/material';
import { createBridge, updateBridge, type Bridge } from '@/api/modules/interfaces';
import { useInterfaceOptions } from './useInterfaceOptions';

interface Props {
  open: boolean;
  onClose: () => void;
  initialValues: Bridge | null;
}

function BridgeFormDialogForm({ open, onClose, initialValues }: Props) {
  const queryClient = useQueryClient();
  const isEdit = initialValues !== null;
  const { assignedIds, assignedLabels } = useInterfaceOptions(open);
  const [members, setMembers] = useState<string[]>(initialValues?.members ?? []);
  const [descr, setDescr] = useState(initialValues?.descr ?? '');
  const [stp, setStp] = useState(initialValues?.stp ?? false);
  const [submitted, setSubmitted] = useState(false);

  const membersError = members.length === 0 ? 'Select at least one member interface' : '';

  const mutation = useMutation({
    mutationFn: () => {
      const input = { members, descr, stp };
      return isEdit ? updateBridge(initialValues.id, input) : createBridge(input);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['bridges'] });
      onClose();
    },
  });

  const save = () => {
    setSubmitted(true);
    if (membersError) return;
    mutation.mutate();
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{isEdit ? 'Edit Bridge' : 'Add Bridge'}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <Autocomplete
            multiple
            freeSolo
            options={assignedIds}
            getOptionLabel={(o) => (assignedLabels[o] ? `${assignedLabels[o]} (${o})` : o)}
            value={members}
            onChange={(_, v) => setMembers(v)}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Member Interfaces"
                error={submitted && !!membersError}
                helperText={(submitted && membersError) || 'Assigned interfaces to bridge together'}
              />
            )}
          />
          <TextField label="Description" value={descr} onChange={(e) => setDescr(e.target.value)} />
          <FormControlLabel
            control={<Checkbox checked={stp} onChange={(e) => setStp(e.target.checked)} />}
            label="Enable spanning tree (STP) on all members"
          />
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={mutation.isPending}>Cancel</Button>
        <Button variant="contained" onClick={save} disabled={mutation.isPending}>
          {mutation.isPending ? 'Saving...' : isEdit ? 'Save' : 'Create'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/** Mounted only while open so each opening starts from fresh form state. */
export function BridgeFormDialog(props: Props) {
  return props.open ? <BridgeFormDialogForm {...props} /> : null;
}
