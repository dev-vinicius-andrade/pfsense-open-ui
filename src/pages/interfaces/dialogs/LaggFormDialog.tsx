import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Autocomplete, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, TextField,
} from '@mui/material';
import { createLagg, updateLagg, type Lagg, type LaggHash, type LaggProtocol } from '@/api/modules/interfaces';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { LAGG_HASHES, LAGG_PROTOCOLS } from './interfaceForms';
import { useLaggPorts } from './useInterfaceOptions';

interface Props {
  open: boolean;
  onClose: () => void;
  initialValues: Lagg | null;
}

function LaggFormDialogForm({ open, onClose, initialValues }: Props) {
  const queryClient = useQueryClient();
  const isEdit = initialValues !== null;
  const { ports, macs, isLoading } = useLaggPorts(open, initialValues?.members ?? []);
  const [members, setMembers] = useState<string[]>(initialValues?.members ?? []);
  const [proto, setProto] = useState<LaggProtocol>(initialValues?.proto ?? 'lacp');
  const [lacptimeout, setLacptimeout] = useState(initialValues?.lacptimeout ?? 'slow');
  const [hash, setHash] = useState<LaggHash>(initialValues?.lagghash ?? 'l2,l3,l4');
  const [master, setMaster] = useState(initialValues?.failovermaster ?? 'auto');
  const [descr, setDescr] = useState(initialValues?.descr ?? '');
  const [submitted, setSubmitted] = useState(false);

  const membersError = members.length === 0 ? 'Select at least one port' : '';
  // The master has to be a member, so it goes back to automatic when it is taken out.
  const failovermaster = members.includes(master) ? master : 'auto';

  const mutation = useMutation({
    mutationFn: () => {
      const input = { members, proto, descr, lacptimeout, lagghash: hash, failovermaster };
      return isEdit ? updateLagg(initialValues.id, input) : createLagg(input);
    },
    onSuccess: async () => {
      void queryClient.invalidateQueries({ queryKey: ['available-interfaces'] });
      await queryClient.invalidateQueries({ queryKey: ['laggs'] });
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
      <DialogTitle>{isEdit ? 'Edit LAGG' : 'Add LAGG'}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <MutationErrorAlert error={mutation.error} />
          <Autocomplete
            multiple
            options={ports}
            loading={isLoading}
            noOptionsText="No free port"
            getOptionLabel={(port) => (macs[port] ? `${port} (${macs[port]})` : port)}
            value={members}
            onChange={(_, v) => setMembers(v)}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Member Ports"
                error={submitted && !!membersError}
                helperText={(submitted && membersError) || 'Ports that are not assigned to an interface or in another LAGG'}
              />
            )}
          />
          <TextField select label="Protocol" value={proto} onChange={(e) => setProto(e.target.value as LaggProtocol)}>
            {LAGG_PROTOCOLS.map(({ value, label }) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
          </TextField>
          {proto === 'lacp' && (
            <TextField
              select label="LACP Timeout" value={lacptimeout}
              onChange={(e) => setLacptimeout(e.target.value as NonNullable<Lagg['lacptimeout']>)}
              helperText="LACP messages are sent every 30 seconds (slow) or every second (fast)"
            >
              <MenuItem value="slow">Slow</MenuItem>
              <MenuItem value="fast">Fast</MenuItem>
            </TextField>
          )}
          {(proto === 'lacp' || proto === 'loadbalance') && (
            <TextField
              select label="Hash Algorithm" value={hash} onChange={(e) => setHash(e.target.value as LaggHash)}
              helperText="What decides which port a packet leaves by"
            >
              {LAGG_HASHES.map(({ value, label }) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
            </TextField>
          )}
          {proto === 'failover' && (
            <TextField
              select label="Failover Master" value={failovermaster} onChange={(e) => setMaster(e.target.value)}
              helperText="Automatic uses the first member"
            >
              <MenuItem value="auto">Automatic</MenuItem>
              {members.map((port) => <MenuItem key={port} value={port}>{port}</MenuItem>)}
            </TextField>
          )}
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
export function LaggFormDialog(props: Props) {
  return props.open ? <LaggFormDialogForm {...props} /> : null;
}
