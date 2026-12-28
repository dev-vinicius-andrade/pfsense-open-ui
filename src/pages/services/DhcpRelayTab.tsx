import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Checkbox, FormControlLabel, ListItemText, MenuItem, Paper, Skeleton, TextField, Typography } from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import {
  fetchCarpVips, fetchDhcpRelay, relayWakeQueryKeys, updateDhcpRelay, type DhcpRelaySettings,
} from '@/api/modules/relayWake';
import { useInterfaceOptions } from '@/pages/interfaces/dialogs/useInterfaceOptions';
import { ListField } from './DhcpListField';

export function DhcpRelayTab() {
  const queryClient = useQueryClient();
  const settings = useQuery({ queryKey: relayWakeQueryKeys.relay, queryFn: fetchDhcpRelay });
  const vips = useQuery({ queryKey: relayWakeQueryKeys.carpVips, queryFn: fetchCarpVips });
  const { assignedIds, assignedLabels } = useInterfaceOptions(true);
  const [changes, setChanges] = useState<Partial<DhcpRelaySettings>>({});

  const save = useMutation({
    mutationFn: () => updateDhcpRelay(changes),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: relayWakeQueryKeys.relay });
      setChanges({});
    },
  });

  if (settings.isLoading) return <Paper sx={{ p: 3 }}><Skeleton height={200} /></Paper>;
  if (settings.isError || !settings.data) {
    return (
      <Paper sx={{ p: 4, textAlign: 'center' }}>
        <Typography color="error" sx={{ mb: 2 }}>Failed to load the DHCP relay settings.</Typography>
        <Button variant="outlined" onClick={() => void settings.refetch()}>Retry</Button>
      </Paper>
    );
  }

  const current = { ...settings.data, ...changes };
  const change = (patch: Partial<DhcpRelaySettings>) => setChanges((c) => ({ ...c, ...patch }));
  const incomplete = current.server.length === 0 || (current.enable && current.interface.length === 0);
  const carp = vips.data ?? [];

  return (
    <Paper sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="h6">DHCP Relay</Typography>
      <Alert severity="info">Passes DHCP requests on to a server elsewhere. It cannot run while this firewall's DHCP server is enabled on any interface.</Alert>
      <MutationErrorAlert error={save.error} />
      <FormControlLabel label="Enable DHCP Relay" control={<Checkbox checked={current.enable} onChange={(e) => change({ enable: e.target.checked })} />} />
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
        <TextField
          select
          label="Interfaces"
          value={current.interface}
          onChange={(e) => change({ interface: typeof e.target.value === 'string' ? e.target.value.split(',') : e.target.value })}
          slotProps={{ select: { multiple: true, renderValue: (chosen) => (chosen as string[]).map((id) => assignedLabels[id] ?? id).join(', ') } }}
          helperText="Where the clients are"
          sx={{ flex: 1, minWidth: 240 }}
        >
          {[...new Set([...assignedIds, ...current.interface])].map((id) => (
            <MenuItem key={id} value={id}>
              <Checkbox size="small" checked={current.interface.includes(id)} />
              <ListItemText primary={assignedLabels[id] ?? id} />
            </MenuItem>
          ))}
        </TextField>
        <ListField label="Destination Servers" value={current.server} onChange={(server) => change({ server })} helperText="IPv4 addresses, separated with commas" />
      </Box>
      <FormControlLabel label="Add the circuit ID and agent ID to requests" control={<Checkbox checked={current.agentoption} onChange={(e) => change({ agentoption: e.target.checked })} />} />
      {(carp.length > 0 || current.carpstatusvip !== 'none') && (
        <TextField select label="Follow CARP Status" value={current.carpstatusvip} onChange={(e) => change({ carpstatusvip: e.target.value })} helperText="Run only while this virtual IP is master" sx={{ maxWidth: 420 }}>
          <MenuItem value="none">None</MenuItem>
          {carp.map((v) => <MenuItem key={v.uniqid} value={v.uniqid}>{v.label}</MenuItem>)}
          {current.carpstatusvip !== 'none' && !carp.some((v) => v.uniqid === current.carpstatusvip) && (
            <MenuItem value={current.carpstatusvip}>{current.carpstatusvip}</MenuItem>
          )}
        </TextField>
      )}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button variant="contained" startIcon={<SaveIcon />} onClick={() => save.mutate()} disabled={save.isPending || Object.keys(changes).length === 0 || incomplete}>
          {save.isPending ? 'Saving...' : 'Save Settings'}
        </Button>
      </Box>
    </Paper>
  );
}
