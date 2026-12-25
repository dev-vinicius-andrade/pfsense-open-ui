import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Autocomplete, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Switch, TextField,
} from '@mui/material';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { fetchAliases, firewallQueryKeys } from '@/api/modules/firewall';
import {
  createStaticRoute, fetchGatewayGroups, fetchRoutingGateways, routingQueryKeys, updateStaticRoute,
} from '@/api/modules/routing';
import type { StaticRoute } from '@/api/modules/routing';
import { FAMILY_LABELS } from './ipFamily';
import { checkStaticRoute } from './staticRouteForm';
import type { RouteTarget } from './staticRouteForm';

interface Props {
  open: boolean;
  onClose: () => void;
  /** The route to edit, or null to add one. */
  initialValues: StaticRoute | null;
}

const describeTarget = (t: RouteTarget) =>
  [t.name, t.isGroup && 'group', t.ipprotocol !== 'unknown' && FAMILY_LABELS[t.ipprotocol], t.disabled && 'disabled']
    .filter(Boolean)
    .join(' - ');

function StaticRouteFormDialogForm({ open, onClose, initialValues }: Props) {
  const queryClient = useQueryClient();
  const isEdit = initialValues !== null;
  const gateways = useQuery({ queryKey: routingQueryKeys.gateways, queryFn: fetchRoutingGateways });
  const groups = useQuery({ queryKey: routingQueryKeys.gatewayGroups, queryFn: fetchGatewayGroups });
  const aliases = useQuery({ queryKey: firewallQueryKeys.aliases, queryFn: fetchAliases, staleTime: 60_000 });
  const [network, setNetwork] = useState(initialValues?.network ?? '');
  const [gateway, setGateway] = useState(initialValues?.gateway ?? '');
  const [descr, setDescr] = useState(initialValues?.descr ?? '');
  const [disabled, setDisabled] = useState(initialValues?.disabled ?? false);
  const [submitted, setSubmitted] = useState(false);

  const targets: RouteTarget[] = [
    ...(gateways.data ?? []).map((g) => ({ name: g.name, ipprotocol: g.ipprotocol, disabled: g.disabled })),
    ...(groups.data ?? []).map((g) => ({ name: g.name, ipprotocol: g.ipprotocol, isGroup: true })),
  ];
  const aliasNames = aliases.data?.data.filter((a) => a.type !== 'port').map((a) => a.name);
  const input = { network: network.trim(), gateway, descr, disabled };
  const errors = checkStaticRoute(input, targets, aliasNames);
  const show = (message?: string) => (submitted ? message : undefined);
  const noTargets = gateways.isSuccess && targets.length === 0;

  const mutation = useMutation({
    mutationFn: () => (initialValues ? updateStaticRoute(initialValues, input) : createStaticRoute(input)),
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
      <DialogTitle>{isEdit ? 'Edit Static Route' : 'Add Static Route'}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <MutationErrorAlert error={mutation.error} />
          <FormControlLabel
            control={<Switch checked={disabled} onChange={(e) => setDisabled(e.target.checked)} />}
            label="Disabled"
          />
          <Autocomplete
            freeSolo
            options={aliasNames ?? []}
            inputValue={network}
            onInputChange={(_, v) => setNetwork(v)}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Destination Network"
                placeholder="e.g. 10.20.0.0/16"
                error={!!show(errors.network)}
                helperText={show(errors.network) ?? 'A subnet such as 10.20.0.0/16, or an alias'}
              />
            )}
          />
          <TextField
            select
            label="Gateway"
            value={gateway}
            onChange={(e) => setGateway(e.target.value)}
            error={!!show(errors.gateway)}
            helperText={
              show(errors.gateway) ??
              (noTargets ? 'Add a gateway first. Gateways assigned by DHCP or PPPoE cannot be used here.' : undefined)
            }
          >
            {gateway && !targets.some((t) => t.name === gateway) && <MenuItem value={gateway}>{gateway}</MenuItem>}
            {targets.map((t) => <MenuItem key={t.name} value={t.name}>{describeTarget(t)}</MenuItem>)}
          </TextField>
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
export function StaticRouteFormDialog(props: Props) {
  return props.open ? <StaticRouteFormDialogForm {...props} /> : null;
}
