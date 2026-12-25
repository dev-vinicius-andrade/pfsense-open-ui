import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Autocomplete, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material';
import { fetchAliases, firewallQueryKeys } from '@/api/modules/firewall';
import {
  createInterfaceGroup, fetchInterfaceGroups, updateInterfaceGroup, type InterfaceGroup,
} from '@/api/modules/interfaces';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { groupNameProblem } from './interfaceForms';
import { useInterfaceOptions } from './useInterfaceOptions';

interface Props {
  open: boolean;
  onClose: () => void;
  initialValues: InterfaceGroup | null;
}

function InterfaceGroupFormDialogForm({ open, onClose, initialValues }: Props) {
  const queryClient = useQueryClient();
  const isEdit = initialValues !== null;
  const { assignedIds, assignedLabels } = useInterfaceOptions(open);
  const { data: groups, isLoading: groupsLoading } = useQuery({ queryKey: ['interface-groups'], queryFn: fetchInterfaceGroups });
  const { data: aliases, isLoading: aliasesLoading } = useQuery({ queryKey: firewallQueryKeys.aliases, queryFn: fetchAliases, staleTime: 60_000 });
  const [ifname, setIfname] = useState(initialValues?.ifname ?? '');
  const [members, setMembers] = useState<string[]>(initialValues?.members ?? []);
  const [descr, setDescr] = useState(initialValues?.descr ?? '');
  const [submitted, setSubmitted] = useState(false);

  const taken = [
    ...assignedIds, ...Object.values(assignedLabels), ...(groups ?? []).map((g) => g.ifname), ...(aliases?.data ?? []).map((a) => a.name),
  ];
  // The API does not compare the name with the aliases, so wait for them.
  const isChecking = !isEdit && (groupsLoading || aliasesLoading);
  const nameError = isEdit ? '' : groupNameProblem(ifname, taken);

  const mutation = useMutation({
    mutationFn: () =>
      isEdit ? updateInterfaceGroup(initialValues.id, { members, descr }) : createInterfaceGroup({ ifname, members, descr }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['interface-groups'] });
      onClose();
    },
  });

  const save = () => {
    setSubmitted(true);
    if (nameError) return;
    mutation.mutate();
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{isEdit ? 'Edit Interface Group' : 'Add Interface Group'}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <MutationErrorAlert error={mutation.error} />
          <TextField
            label="Name"
            value={ifname}
            disabled={isEdit}
            onChange={(e) => setIfname(e.target.value)}
            error={submitted && !!nameError}
            helperText={(submitted && nameError) || (isEdit ? 'The name cannot be changed' : 'Up to 15 letters, digits and _')}
          />
          <Autocomplete
            multiple
            options={[...new Set([...assignedIds, ...members])]}
            getOptionLabel={(o) => (assignedLabels[o] ? `${assignedLabels[o]} (${o})` : o)}
            value={members}
            onChange={(_, v) => setMembers(v)}
            renderInput={(params) => (
              <TextField {...params} label="Member Interfaces" helperText="Optional. Firewall rules of the group apply to all of them" />
            )}
          />
          <TextField label="Description" value={descr} onChange={(e) => setDescr(e.target.value)} />
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={mutation.isPending}>Cancel</Button>
        <Button variant="contained" onClick={save} disabled={mutation.isPending || isChecking}>
          {mutation.isPending ? 'Saving...' : isEdit ? 'Save' : 'Create'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/** Mounted only while open so each opening starts from fresh form state. */
export function InterfaceGroupFormDialog(props: Props) {
  return props.open ? <InterfaceGroupFormDialogForm {...props} /> : null;
}
