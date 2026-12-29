/** Status > IPsec Leases, SADs and SPDs, Wireless and Package Logs. */
import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, Button, MenuItem, TextField, Typography } from '@mui/material';
import { readOpenUi, writeOpenUi } from '@/api/modules/openui';
import type { IpsecTables, PackageLogState, WirelessState } from '@/api/modules/openuiSystem';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { QueryBoundary } from '@/components/shared/QueryBoundary';
import { SimpleTable, type Column } from '@/components/shared/SimpleTable';

const columns = <T,>(names: [string, keyof T][]): Column<T>[] =>
  names.map(([header, key]) => [header, (row) => String(row[key] ?? '')]);

export function IpsecTablesView({ showLeases, showSad, showSpd, dense }: { showLeases: boolean; showSad: boolean; showSpd: boolean; dense: boolean }) {
  const queryClient = useQueryClient();
  const [removing, setRemoving] = useState<IpsecTables['sad'][number] | null>(null);
  const query = useQuery({ queryKey: ['status', 'ipsec-tables'], queryFn: () => readOpenUi<IpsecTables>('status/ipsec_tables') });
  const remove = useMutation({
    mutationFn: ({ src, dst, spi }: IpsecTables['sad'][number]) => writeOpenUi('status/ipsec_tables', { action: 'delete_sa', src, dst, spi }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['status', 'ipsec-tables'] }),
  });
  return (
    <>
      <MutationErrorAlert error={remove.error} sx={{ mb: 1 }} />
      <QueryBoundary query={query} companion>
        {(data) => (
          <>
            {showLeases && (
              <>
                <Typography variant="subtitle1">Mobile leases</Typography>
                {data.pools.length === 0 && (
                  <Typography sx={{ mb: 2 }}>{data.mobile_enabled ? 'No pools.' : 'Mobile clients are not enabled.'}</Typography>
                )}
                {data.pools.map((pool) => (
                  <Box key={pool.name}>
                    <Typography variant="body2">{pool.name}: {pool.base}, {pool.online} online, {pool.offline} offline, size {pool.size}</Typography>
                    <SimpleTable dense={dense} empty="No leases." rows={pool.lease} columns={columns<(typeof pool.lease)[number]>([['User', 'id'], ['Address', 'host'], ['Status', 'status']])} />
                  </Box>
                ))}
              </>
            )}
            {showSad && (
              <>
                <Typography variant="subtitle1">Security associations (SAD)</Typography>
                <SimpleTable
                  dense={dense}
                  empty="No IPsec security associations."
                  rows={data.sad}
                  columns={[
                    ...columns<IpsecTables['sad'][number]>([['Source', 'src'], ['Destination', 'dst'], ['Protocol', 'proto'], ['SPI', 'spi'], ['Encryption', 'ealgo'], ['Authentication', 'aalgo'], ['Data', 'data']]),
                    ['Actions', (sa) => <Button size="small" color="error" disabled={remove.isPending} onClick={() => setRemoving(sa)}>Delete</Button>],
                  ]}
                />
              </>
            )}
            {showSpd && (
              <>
                <Typography variant="subtitle1">Security policies (SPD)</Typography>
                <SimpleTable
                  dense={dense}
                  empty="No IPsec security policies."
                  rows={data.spd}
                  columns={columns<IpsecTables['spd'][number]>([['Source', 'src'], ['Destination', 'dst'], ['Direction', 'dir'], ['Protocol', 'proto'], ['Tunnel from', 'srcid'], ['Tunnel to', 'dstid'], ['Interface', 'ifname']])}
                />
              </>
            )}
          </>
        )}
      </QueryBoundary>
      <ConfirmDialog
        open={removing !== null}
        title="Delete security association"
        message={`Delete the association ${removing?.src} to ${removing?.dst}?`}
        destructive
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) remove.mutate(removing);
          setRemoving(null);
        }}
      />
    </>
  );
}

export function WirelessView({ dense }: { dense: boolean }) {
  const query = useQuery({ queryKey: ['status', 'wireless'], queryFn: () => readOpenUi<WirelessState>('status/wireless') });
  const rescan = useMutation({ mutationFn: (name: string) => writeOpenUi('status/wireless', { action: 'rescan', interface: name }) });
  const row = (names: [string, string][]) => columns<Record<string, string>>(names);
  return (
    <>
      <MutationErrorAlert error={rescan.error} sx={{ mb: 1 }} />
      <QueryBoundary query={query} companion>
        {(data) => (data.interfaces.length === 0 ? <Typography>There are no wireless interfaces.</Typography> : (
          <>
            {data.interfaces.map((i) => (
              <Box key={i.name} sx={{ mb: 2 }}>
                <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', mb: 1 }}>
                  <Typography variant="h6">{i.description}</Typography>
                  <Button size="small" variant="outlined" disabled={rescan.isPending} onClick={() => rescan.mutate(i.name)}>Rescan</Button>
                  <Button size="small" onClick={() => void query.refetch()}>Refresh</Button>
                </Box>
                <Typography variant="subtitle2">Nearby access points or ad-hoc peers</Typography>
                <SimpleTable dense={dense} empty="Nothing found." rows={i.networks} columns={row([['SSID', 'ssid'], ['BSSID', 'bssid'], ['Channel', 'channel'], ['Rate', 'rate'], ['RSSI', 'rssi'], ['Interval', 'interval'], ['Capabilities', 'capabilities']])} />
                <Typography variant="subtitle2">Associated or ad-hoc peers</Typography>
                <SimpleTable dense={dense} empty="No peers." rows={i.peers} columns={row([['Address', 'address'], ['AID', 'aid'], ['Channel', 'channel'], ['Rate', 'rate'], ['RSSI', 'rssi'], ['Idle', 'idle'], ['TXSEQ', 'txseq'], ['RXSEQ', 'rxseq'], ['Capabilities', 'capabilities']])} />
              </Box>
            ))}
          </>
        ))}
      </QueryBoundary>
    </>
  );
}

export function PackageLogsView({ lines }: { lines: number }) {
  const [chosen, setChosen] = useState('');
  const state = useQuery({ queryKey: ['status', 'package-logs'], queryFn: () => readOpenUi<PackageLogState>('status/package_logs') });
  const name = chosen || (state.data?.packages[0] ?? '');
  const log = useQuery({
    queryKey: ['status', 'package-logs', name, lines],
    queryFn: () => writeOpenUi<PackageLogState>('status/package_logs', { action: 'read', package: name, lines }),
    enabled: name !== '',
    placeholderData: keepPreviousData,
  });
  return (
    <QueryBoundary query={state} companion>
      {(data) => (data.packages.length === 0 ? <Typography>No installed package keeps a log.</Typography> : (
        <>
          <Box sx={{ display: 'flex', gap: 1, mb: 1, pt: 1 }}>
            <TextField select size="small" label="Package" value={name} onChange={(e) => setChosen(e.target.value)} sx={{ minWidth: 200 }}>
              {data.packages.map((p) => <MenuItem key={p} value={p}>{p}</MenuItem>)}
            </TextField>
            <Button size="small" variant="outlined" onClick={() => void log.refetch()}>Refresh</Button>
          </Box>
          <MutationErrorAlert error={log.error} sx={{ mb: 1 }} />
          <Box component="pre" sx={{ fontSize: '0.75rem', m: 0, whiteSpace: 'pre-wrap' }}>
            {log.data?.log?.lines.join('\n') || 'The log is empty.'}
          </Box>
        </>
      ))}
    </QueryBoundary>
  );
}
