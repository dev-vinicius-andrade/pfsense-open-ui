import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormHelperText, MenuItem, TextField, Typography,
} from '@mui/material';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import {
  GROUP_TRIGGERS, createGatewayGroup, fetchGatewayGroups, fetchRoutingGateways, routingQueryKeys, updateGatewayGroup,
} from '@/api/modules/routing';
import type { GatewayGroup, GroupTrigger } from '@/api/modules/routing';
import { fetchGroupVips, saveGatewayGroupWithVips } from '@/api/modules/gaps';
import { isMissingEndpoint } from '@/api/modules/backup';
import { FAMILY_LABELS } from './ipFamily';
import { TIERS, TRIGGER_LABELS, checkGatewayGroup, groupFamily, withTier } from './gatewayGroupForm';
import type { GroupCandidate } from './gatewayGroupForm';

interface Props {
  open: boolean;
  onClose: () => void;
  /** The group to edit, or null to add one. */
  initialValues: GatewayGroup | null;
}

const describeGateway = (g: GroupCandidate) =>
  [FAMILY_LABELS[g.ipprotocol], g.disabled && 'disabled', g.descr].filter(Boolean).join(' - ');

function GatewayGroupFormDialogForm({ open, onClose, initialValues }: Props) {
  const queryClient = useQueryClient();
  const isEdit = initialValues !== null;
  const gateways = useQuery({ queryKey: routingQueryKeys.gateways, queryFn: fetchRoutingGateways });
  const groups = useQuery({ queryKey: routingQueryKeys.gatewayGroups, queryFn: fetchGatewayGroups });
  const [name, setName] = useState(initialValues?.name ?? '');
  const [trigger, setTrigger] = useState<GroupTrigger>(initialValues?.trigger ?? 'down');
  const [descr, setDescr] = useState(initialValues?.descr ?? '');
  const [priorities, setPriorities] = useState(initialValues?.priorities ?? []);
  const [submitted, setSubmitted] = useState(false);
  const vips = useQuery({ queryKey: ['routing', 'group-vips'], queryFn: fetchGroupVips });

  const known = gateways.data ?? [];
  const input = { name: name.trim(), trigger, descr, priorities };
  const errors = checkGatewayGroup(input, gateways.data, (groups.data ?? []).map((g) => g.name), initialValues);
  const show = (message?: string) => (submitted ? message : undefined);

  // Like pfSense: once the family is known, gateways of the other one are not offered. Members always stay in
  // reach, also one whose gateway was deleted since.
  const family = groupFamily(priorities, known, initialValues);
  const isOffered = (g: GroupCandidate) =>
    !family || g.ipprotocol === family || [...priorities, ...(initialValues?.priorities ?? [])].some((m) => m.gateway === g.name);
  const rows = [
    ...known.filter(isOffered).map((g) => ({ name: g.name, hint: describeGateway(g) })),
    ...(initialValues?.priorities ?? [])
      .filter((m) => gateways.isSuccess && !known.some((g) => g.name === m.gateway))
      .map((m) => ({ name: m.gateway, hint: 'This gateway no longer exists' })),
  ];

  const mutation = useMutation({
    mutationFn: () => {
      // The REST API stores a virtual IP wrongly, so a group that has or had one goes through our endpoint.
      const usesVip = [...priorities, ...(initialValues?.priorities ?? [])].some((m) => m.virtual_ip !== 'address');
      if (usesVip) return saveGatewayGroupWithVips(input);
      return initialValues ? updateGatewayGroup(initialValues, input) : createGatewayGroup(input);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: routingQueryKeys.all });
      onClose();
    },
  });

  const save = () => {
    setSubmitted(true);
    if (Object.keys(errors).length === 0) mutation.mutate();
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{isEdit ? 'Edit Gateway Group' : 'Add Gateway Group'}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <MutationErrorAlert error={mutation.error} />
          {isMissingEndpoint(mutation.error) && (
            <Alert severity="warning">
              Nothing was saved. A group with a virtual IP needs the endpoints of this UI on the firewall: run
              install.sh there again. A pfSense upgrade removes them.
            </Alert>
          )}
          <TextField
            label="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={isEdit}
            error={!!show(errors.name)}
            helperText={show(errors.name) ?? (isEdit ? 'The name cannot be changed' : 'Letters, digits and _')}
          />

          <Typography variant="subtitle2" sx={{ mt: 1 }}>Gateway Priority</Typography>
          <FormHelperText error={!!show(errors.priorities) || gateways.isError} sx={{ mt: -1 }}>
            {gateways.isError
              ? 'Failed to load gateways.'
              : show(errors.priorities) ??
                (gateways.isSuccess && rows.length === 0
                  ? 'Add a gateway first. Gateways assigned by DHCP or PPPoE cannot be used here.'
                  : 'The lowest tier is used first; gateways of the same tier share the traffic.')}
          </FormHelperText>
          {rows.map((row) => {
            const member = priorities.find((m) => m.gateway === row.name);
            const gateway = known.find((g) => g.name === row.name);
            const offered = (vips.data ?? []).filter((v) => v.interface === gateway?.interface);
            const current = member?.virtual_ip ?? 'address';
            return (
            <Box key={row.name} sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
            <TextField
              fullWidth
              select
              label={row.name}
              value={priorities.find((m) => m.gateway === row.name)?.tier ?? 0}
              onChange={(e) => setPriorities(withTier(priorities, row.name, Number(e.target.value)))}
              helperText={row.hint}
            >
              <MenuItem value={0}>Never</MenuItem>
              {TIERS.map((tier) => <MenuItem key={tier} value={tier}>{`Tier ${tier}`}</MenuItem>)}
            </TextField>
            {!!member?.tier && (offered.length > 0 || current !== 'address') && (
              <TextField
                select
                fullWidth
                label={`${row.name} virtual IP`}
                value={current}
                onChange={(e) =>
                  setPriorities(priorities.map((m) => (m.gateway === row.name ? { ...m, virtual_ip: e.target.value } : m)))
                }
              >
                <MenuItem value="address">Interface Address</MenuItem>
                {offered.map((v) => (
                  <MenuItem key={v.uniqid} value={v.uniqid}>{v.descr ? `${v.subnet} (${v.descr})` : v.subnet}</MenuItem>
                ))}
                {current !== 'address' && !offered.some((v) => v.uniqid === current) && (
                  <MenuItem value={current}>{current}</MenuItem>
                )}
              </TextField>
            )}
            </Box>
            );
          })}

          <TextField
            select
            label="Trigger Level"
            value={trigger}
            onChange={(e) => setTrigger(e.target.value as GroupTrigger)}
            helperText="When to take a gateway out of the group"
          >
            {GROUP_TRIGGERS.map((t) => <MenuItem key={t} value={t}>{TRIGGER_LABELS[t]}</MenuItem>)}
          </TextField>
          <TextField
            label="Description"
            value={descr}
            onChange={(e) => setDescr(e.target.value)}
            error={!!show(errors.descr)}
            helperText={show(errors.descr)}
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
export function GatewayGroupFormDialog(props: Props) {
  return props.open ? <GatewayGroupFormDialogForm {...props} /> : null;
}
