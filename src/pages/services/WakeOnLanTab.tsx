import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Alert, Box, Button, MenuItem, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import PowerSettingsNewIcon from '@mui/icons-material/PowerSettingsNew';
import { EmptyState } from '@/components/shared/EmptyState';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { isMacAddress, sendWakeOnLan } from '@/api/modules/relayWake';
import { fetchDhcpLeases, fetchDhcpStaticMappings, servicesQueryKeys } from '@/api/modules/services';
import { useInterfaceOptions } from '@/pages/interfaces/dialogs/useInterfaceOptions';

interface Device {
  mac: string;
  interface: string;
  name: string;
  ip: string;
}

export function WakeOnLanTab({ config }: { config?: Record<string, unknown> }) {
  const showDevices = (config?.showDevices as boolean | undefined) ?? true;
  const { assignedIds, assignedLabels } = useInterfaceOptions(true);
  const mappings = useQuery({ queryKey: servicesQueryKeys.dhcpStaticMappings, queryFn: fetchDhcpStaticMappings, enabled: showDevices });
  const leases = useQuery({ queryKey: servicesQueryKeys.dhcpLeases, queryFn: fetchDhcpLeases, enabled: showDevices });
  const [chosen, setChosen] = useState('');
  const [mac, setMac] = useState('');
  const iface = chosen || assignedIds.find((id) => id !== 'wan') || assignedIds[0] || '';
  const send = useMutation({ mutationFn: (to: { iface: string; mac: string }) => sendWakeOnLan(to.iface, to.mac) });
  const badMac = mac.trim() !== '' && !isMacAddress(mac.trim());

  // Static mappings first: they carry the names. A lease adds what has no mapping.
  const devices = new Map<string, Device>();
  for (const m of mappings.data?.data ?? []) {
    devices.set(m.mac_address.toLowerCase(), { mac: m.mac_address, interface: m.interface, name: m.hostname || m.description || '', ip: m.ip_address });
  }
  for (const l of leases.data?.data ?? []) {
    const key = l.mac_address.toLowerCase();
    if (key && l.interface && !devices.has(key)) {
      devices.set(key, { mac: l.mac_address, interface: l.interface, name: l.hostname ?? '', ip: l.ip_address });
    }
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Paper sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Typography variant="h6">Wake a Device</Typography>
        <MutationErrorAlert error={send.error} />
        {send.isSuccess && <Alert severity="success">Magic packet sent to {send.variables.mac}.</Alert>}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'flex-start' }}>
          <TextField select label="Interface" value={iface} onChange={(e) => setChosen(e.target.value)} sx={{ minWidth: 180 }}>
            {assignedIds.map((id) => <MenuItem key={id} value={id}>{assignedLabels[id] ?? id}</MenuItem>)}
          </TextField>
          <TextField label="MAC Address" value={mac} onChange={(e) => setMac(e.target.value)} error={badMac} helperText={badMac ? 'Six pairs, such as aa:bb:cc:dd:ee:ff' : undefined} sx={{ flex: 1, minWidth: 220 }} />
          <Button variant="contained" startIcon={<PowerSettingsNewIcon />} disabled={!iface || !isMacAddress(mac.trim()) || send.isPending} onClick={() => send.mutate({ iface, mac: mac.trim() })} sx={{ mt: 1 }}>
            Wake
          </Button>
        </Box>
      </Paper>

      {showDevices && (
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" sx={{ mb: 2 }}>Known Devices</Typography>
          {devices.size === 0 ? (
            <EmptyState message="No static mappings or leases to pick from." />
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Name</TableCell>
                    <TableCell>MAC Address</TableCell>
                    <TableCell>IP Address</TableCell>
                    <TableCell>Interface</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {[...devices.values()].map((d) => (
                    <TableRow key={d.mac}>
                      <TableCell>{d.name || '-'}</TableCell>
                      <TableCell>{d.mac}</TableCell>
                      <TableCell>{d.ip || '-'}</TableCell>
                      <TableCell>{assignedLabels[d.interface] ?? d.interface}</TableCell>
                      <TableCell align="right">
                        <Button size="small" aria-label={`Wake ${d.name || d.mac}`} disabled={send.isPending} onClick={() => send.mutate({ iface: d.interface, mac: d.mac })}>Wake</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Paper>
      )}
    </Box>
  );
}
