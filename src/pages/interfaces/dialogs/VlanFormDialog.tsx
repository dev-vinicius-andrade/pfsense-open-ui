import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Autocomplete, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material';
import { createVlan, updateVlan, type Vlan } from '@/api/modules/interfaces';
import { useInterfaceOptions } from './useInterfaceOptions';

interface Props {
  open: boolean;
  onClose: () => void;
  initialValues: Vlan | null;
}

function VlanFormDialogForm({ open, onClose, initialValues }: Props) {
  const queryClient = useQueryClient();
  const isEdit = initialValues !== null;
  const { ports } = useInterfaceOptions(open);
  const [parent, setParent] = useState(initialValues?.if ?? '');
  const [tag, setTag] = useState(initialValues ? String(initialValues.tag) : '');
  const [pcp, setPcp] = useState(initialValues?.pcp !== undefined ? String(initialValues.pcp) : '');
  const [descr, setDescr] = useState(initialValues?.descr ?? '');
  const [submitted, setSubmitted] = useState(false);

  const tagNum = Number(tag);
  const tagError = tag === '' || !Number.isInteger(tagNum) || tagNum < 1 || tagNum > 4094 ? 'Tag must be 1-4094' : '';
  const pcpNum = pcp === '' ? undefined : Number(pcp);
  const pcpError = pcpNum !== undefined && (!Number.isInteger(pcpNum) || pcpNum < 0 || pcpNum > 7) ? 'Priority must be 0-7' : '';
  const parentError = parent ? '' : 'Parent interface is required';

  const mutation = useMutation({
    mutationFn: () => {
      const input = { if: parent, tag: tagNum, pcp: pcpNum, descr };
      return isEdit ? updateVlan(initialValues.id, input) : createVlan(input);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['vlans'] });
      void queryClient.invalidateQueries({ queryKey: ['available-interfaces'] });
      onClose();
    },
  });

  const save = () => {
    setSubmitted(true);
    if (tagError || pcpError || parentError) return;
    mutation.mutate();
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{isEdit ? 'Edit VLAN' : 'Add VLAN'}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <Autocomplete
            freeSolo
            options={ports}
            inputValue={parent}
            onInputChange={(_, v) => setParent(v)}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Parent Interface"
                placeholder="e.g. vtnet0"
                error={submitted && !!parentError}
                helperText={(submitted && parentError) || 'Physical port the VLAN runs on'}
              />
            )}
          />
          <TextField
            label="VLAN Tag"
            type="number"
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            error={submitted && !!tagError}
            helperText={(submitted && tagError) || '1-4094'}
          />
          <TextField
            label="Priority (PCP)"
            type="number"
            value={pcp}
            onChange={(e) => setPcp(e.target.value)}
            error={submitted && !!pcpError}
            helperText={(submitted && pcpError) || 'Optional, 0-7'}
          />
          <TextField label="Description" value={descr} onChange={(e) => setDescr(e.target.value)} />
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
export function VlanFormDialog(props: Props) {
  return props.open ? <VlanFormDialogForm {...props} /> : null;
}
