import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, TextField, Typography,
} from '@mui/material';
import { createGre, fetchInterfaces, updateGre, type Gre } from '@/api/modules/interfaces';
import { InterfaceSelector } from '@/components/shared/InterfaceSelector';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { greForm, greInput, greProblems, type GreForm } from './interfaceForms';

interface Props {
  open: boolean;
  onClose: () => void;
  initialValues: Gre | null;
}

function GreFormDialogForm({ open, onClose, initialValues }: Props) {
  const queryClient = useQueryClient();
  const isEdit = initialValues !== null;
  const [form, setForm] = useState<GreForm>(() => greForm(initialValues));
  const [submitted, setSubmitted] = useState(false);
  const { data: interfaces } = useQuery({ queryKey: ['interfaces'], queryFn: fetchInterfaces });

  const problems = greProblems(form, interfaces?.find((i) => i.id === form.if));
  const change = (values: Partial<GreForm>) => setForm((current) => ({ ...current, ...values }));

  const mutation = useMutation({
    mutationFn: () => (isEdit ? updateGre(initialValues.id, greInput(form)) : createGre(greInput(form))),
    onSuccess: async () => {
      void queryClient.invalidateQueries({ queryKey: ['available-interfaces'] });
      await queryClient.invalidateQueries({ queryKey: ['gres'] });
      onClose();
    },
  });

  const save = () => {
    setSubmitted(true);
    if (Object.keys(problems).length > 0) return;
    mutation.mutate();
  };

  const field = (name: Exclude<keyof GreForm, 'staticRoute'>, label: string, hint?: string, type?: 'number') => (
    <TextField
      label={label}
      type={type}
      value={form[name]}
      onChange={(e) => change({ [name]: e.target.value })}
      error={submitted && !!problems[name]}
      helperText={(submitted && problems[name]) || hint}
    />
  );

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{isEdit ? 'Edit GRE Tunnel' : 'Add GRE Tunnel'}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <MutationErrorAlert error={mutation.error} />
          <InterfaceSelector
            label="Parent Interface"
            value={form.if}
            onChange={(value) => change({ if: value })}
            error={submitted && !!problems.if}
            helperText={(submitted && problems.if) || 'Its address is the local end of the tunnel'}
          />
          {field('remote', 'Remote Address', 'Address of the other side, where the GRE packets are sent')}
          {field('descr', 'Description')}

          <Typography variant="subtitle2" sx={{ mt: 1 }}>IPv4 inside the tunnel</Typography>
          {field('local4', 'Local IPv4 Tunnel Address', 'Leave both IPv4 addresses empty for an IPv6-only tunnel')}
          {field('remote4', 'Remote IPv4 Tunnel Address')}
          {field('bits4', 'IPv4 Prefix Length', '1-32', 'number')}

          <Typography variant="subtitle2" sx={{ mt: 1 }}>IPv6 inside the tunnel</Typography>
          {field('local6', 'Local IPv6 Tunnel Address', 'Leave both IPv6 addresses empty for an IPv4-only tunnel')}
          {field('remote6', 'Remote IPv6 Tunnel Address')}
          {field('bits6', 'IPv6 Prefix Length', '1-128', 'number')}

          <FormControlLabel
            control={<Checkbox checked={form.staticRoute} onChange={(e) => change({ staticRoute: e.target.checked })} />}
            label="Add a static route to the remote tunnel address or subnet"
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
export function GreFormDialog(props: Props) {
  return props.open ? <GreFormDialogForm {...props} /> : null;
}
