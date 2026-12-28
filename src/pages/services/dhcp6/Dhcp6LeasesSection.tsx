import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Box, Button, Checkbox, FormControlLabel, IconButton, Paper, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/AddBox';
import DeleteIcon from '@mui/icons-material/Delete';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { StatusChip } from '@/components/shared/StatusChip';
import { isMissingEndpoint } from '@/api/modules/backup';
import {
  dhcp6QueryKeys, fetchDhcp6, fetchDhcp6Leases, type Dhcp6Change, type Dhcp6Lease, type Dhcp6Leases,
} from '@/api/modules/dhcp6';
import { retryUnlessClientError } from '@/api/modules/services';
import { MissingDhcp6Endpoint } from './Dhcp6Gate';
import { EntryDialog } from './EntryDialog';
import { mappingFields } from './fields';
import { useDhcp6Change } from './useDhcp6Change';

const matches = (lease: Dhcp6Lease, search: string) =>
  [lease.ip, lease.duid, lease.iaid, lease.mac, lease.hostname, lease.descr, lease.status, lease.starts, lease.ends, lease.online ? 'online' : 'offline']
    .some((v) => v.toLowerCase().includes(search));

function LeaseTable({ rows, prefixes, onAdd, onDelete }: {
  rows: Dhcp6Lease[];
  prefixes?: boolean;
  onAdd: (lease: Dhcp6Lease) => void;
  onDelete?: (lease: Dhcp6Lease) => void;
}) {
  if (rows.length === 0) {
    return <Typography variant="body2" color="text.secondary">No {prefixes ? 'delegated prefixes' : 'address leases'} to display.</Typography>;
  }
  return (
    <TableContainer>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>State</TableCell>
            <TableCell>{prefixes ? 'IPv6 Prefix' : 'IPv6 Address'}</TableCell>
            {prefixes && <TableCell>Routed To</TableCell>}
            <TableCell>DUID / IAID</TableCell>
            <TableCell>MAC Address</TableCell>
            {!prefixes && <TableCell>Hostname</TableCell>}
            <TableCell>Description</TableCell>
            <TableCell>Start</TableCell>
            <TableCell>End</TableCell>
            <TableCell align="right">Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((lease) => (
            <TableRow key={`${lease.ip}-${lease.duid}-${lease.type}`}>
              <TableCell sx={{ whiteSpace: 'nowrap' }}>
                <StatusChip status={lease.online ? 'online' : 'offline'} label={lease.status} />
              </TableCell>
              <TableCell>{lease.ip || '-'}</TableCell>
              {prefixes && <TableCell>{lease.routed_to || '-'}</TableCell>}
              <TableCell sx={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>
                {lease.duid}{lease.iaid ? ` / ${lease.iaid}` : ''}
              </TableCell>
              <TableCell sx={{ fontFamily: 'monospace' }}>{lease.mac}{lease.vendor ? ` (${lease.vendor})` : ''}</TableCell>
              {!prefixes && <TableCell>{lease.hostname || '-'}</TableCell>}
              <TableCell>{lease.descr}</TableCell>
              <TableCell>{lease.starts || 'n/a'}</TableCell>
              <TableCell>{lease.ends || 'n/a'}</TableCell>
              <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                {lease.type === 'dynamic' && lease.interface && !prefixes && (
                  <Tooltip title="Add static mapping">
                    <IconButton size="small" aria-label={`Add static mapping for ${lease.ip}`} onClick={() => onAdd(lease)}><AddIcon fontSize="small" /></IconButton>
                  </Tooltip>
                )}
                {onDelete && lease.type === 'dynamic' && !lease.online && (
                  <Tooltip title="Delete lease">
                    <IconButton size="small" aria-label={`Delete lease ${lease.ip}`} onClick={() => onDelete(lease)}><DeleteIcon fontSize="small" /></IconButton>
                  </Tooltip>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function Leases({ data }: { data: Dhcp6Leases }) {
  const [all, setAll] = useState(false);
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState<Dhcp6Lease | null>(null);
  const [confirm, setConfirm] = useState<{ message: string; change: Dhcp6Change } | null>(null);
  const state = useQuery({ queryKey: dhcp6QueryKeys.state, queryFn: fetchDhcp6, enabled: adding !== null });
  const change = useDhcp6Change();
  const needle = search.trim().toLowerCase();
  const shown = (rows: Dhcp6Lease[]) =>
    rows.filter((l) => (all || l.status === 'active' || l.status === 'static') && (!needle || matches(l, needle)));
  const remove = (lease: Dhcp6Lease, action: 'delete_lease' | 'delete_prefix') =>
    setConfirm({ message: `Delete the lease of ${lease.ip}?`, change: { action, target: lease.ip } });

  return (
    <>
      {!data.available && (
        <Typography color="warning.main">No leases found. Is the DHCPv6 server active?</Typography>
      )}
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
        <TextField size="small" label="Search DHCPv6 leases" value={search} onChange={(e) => setSearch(e.target.value)} sx={{ minWidth: 260 }} />
        <FormControlLabel label="Show all configured leases" control={<Checkbox checked={all} onChange={(e) => setAll(e.target.checked)} />} />
        <Box sx={{ flex: 1 }} />
        <Button color="error" onClick={() => setConfirm({ message: 'Clear all DHCPv6 leases?', change: { action: 'clear_leases' } })}>
          Clear All DHCPv6 Leases
        </Button>
      </Box>
      <MutationErrorAlert error={change.error} />
      <LeaseTable rows={shown(data.leases)} onAdd={setAdding} onDelete={(l) => remove(l, 'delete_lease')} />
      <Typography variant="subtitle1">Delegated Prefixes</Typography>
      {/* Only the Kea backend can delete a delegated prefix. */}
      <LeaseTable rows={shown(data.prefixes)} prefixes onAdd={setAdding} onDelete={data.backend === 'kea' ? (l) => remove(l, 'delete_prefix') : undefined} />
      {data.failover.length > 0 && (
        <Table size="small">
          <TableHead>
            <TableRow><TableCell>Failover Group</TableCell><TableCell>My State</TableCell><TableCell>Since</TableCell><TableCell>Peer State</TableCell><TableCell>Since</TableCell></TableRow>
          </TableHead>
          <TableBody>
            {data.failover.map((pool) => (
              <TableRow key={pool.name}>
                <TableCell>{pool.name}</TableCell><TableCell>{pool.mystate}</TableCell><TableCell>{pool.mydate}</TableCell>
                <TableCell>{pool.peerstate}</TableCell><TableCell>{pool.peerdate}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {adding && state.data && (
        <EntryDialog
          title="Add Static Mapping"
          fields={mappingFields(state.data, state.data.interfaces.find((i) => i.id === adding.interface)?.settings.netboot === true)}
          stored={{ duid: adding.duid, hostname: adding.hostname, earlydnsregpolicy: 'default' }}
          target={{ action: 'save_mapping', interface: adding.interface, index: -1 }}
          onClose={() => setAdding(null)}
        />
      )}
      <ConfirmDialog
        open={confirm !== null}
        title="DHCPv6 Leases"
        message={confirm?.message ?? ''}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (confirm) change.mutate(confirm.change);
          setConfirm(null);
        }}
        onCancel={() => setConfirm(null)}
      />
    </>
  );
}

/** Status > DHCPv6 Leases, shown below the DHCPv4 leases. */
export function Dhcp6LeasesSection() {
  const leases = useQuery({
    queryKey: dhcp6QueryKeys.leases, queryFn: fetchDhcp6Leases, refetchInterval: 30000, retry: retryUnlessClientError,
  });
  if (leases.isLoading) return null;
  return (
    <Paper sx={{ p: 2, mt: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="h6">DHCPv6 Leases</Typography>
      {isMissingEndpoint(leases.error) ? <MissingDhcp6Endpoint />
        : leases.data?.leases ? <Leases data={leases.data} />
          : (
            <Box>
              <Typography color="error" sx={{ mb: 1 }}>Failed to load DHCPv6 leases.</Typography>
              <Button variant="outlined" onClick={() => void leases.refetch()}>Retry</Button>
            </Box>
          )}
    </Paper>
  );
}
