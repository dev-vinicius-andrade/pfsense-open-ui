import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Box, Button, Checkbox, FormControlLabel, MenuItem, Paper, Tab, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, Tabs, TextField, Tooltip, Typography,
} from '@mui/material';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import {
  diagnosticsQueryKeys, fetchDrives, fetchSockets, fetchStateSummary, fetchSystemActivity, runSmart, SMART_TYPES,
  type SmartAction, type StateSummary,
} from '@/api/modules/diagnostics';
import { DiagnosticsFailure, Output } from './diagnosticsCommon';

export type SystemReport = 'sockets' | 'states' | 'activity' | 'smart';

const column = { display: 'flex', flexDirection: 'column', gap: 2 } as const;
const row = { display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' } as const;

function SocketTable({ title, rows }: { title: string; rows: string[][] }) {
  const [header = [], ...body] = rows;
  return (
    <Box>
      <Typography variant="subtitle2">{title}</Typography>
      <TableContainer sx={{ maxHeight: 320 }}>
        <Table size="small" stickyHeader aria-label={`${title} sockets`}>
          <TableHead><TableRow>{header.map((cell, i) => <TableCell key={i}>{cell}</TableCell>)}</TableRow></TableHead>
          <TableBody>
            {body.map((cells, i) => <TableRow key={i}>{cells.map((cell, j) => <TableCell key={j}>{cell}</TableCell>)}</TableRow>)}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}

function Refresh({ busy, onClick }: { busy: boolean; onClick: () => void }) {
  return <Button variant="outlined" disabled={busy} onClick={onClick}>{busy ? 'Loading...' : 'Refresh'}</Button>;
}

function Sockets() {
  const [all, setAll] = useState(false);
  const query = useQuery({ queryKey: [...diagnosticsQueryKeys.report, 'sockets', all], queryFn: () => fetchSockets(all), retry: false });
  return (
    <Box sx={column}>
      <DiagnosticsFailure error={query.error} />
      <Box sx={row}>
        <FormControlLabel control={<Checkbox checked={all} onChange={(e) => setAll(e.target.checked)} />} label="Show all socket connections" />
        <Refresh busy={query.isFetching} onClick={() => void query.refetch()} />
      </Box>
      {query.data && (
        <>
          <SocketTable title="IPv4" rows={query.data.ipv4} />
          <SocketTable title="IPv6" rows={query.data.ipv6} />
        </>
      )}
    </Box>
  );
}

const SUMMARIES: [keyof StateSummary, string][] = [
  ['source', 'By Source IP'], ['destination', 'By Destination IP'], ['total', 'Total per IP'], ['pair', 'By IP Pair'],
];

function States() {
  const [by, setBy] = useState<keyof StateSummary>('source');
  const query = useQuery({ queryKey: [...diagnosticsQueryKeys.report, 'states'], queryFn: fetchStateSummary, retry: false });
  const rows = query.data?.[by] ?? [];
  return (
    <Box sx={column}>
      <DiagnosticsFailure error={query.error} />
      <Box sx={row}>
        <TextField select size="small" label="Summary" value={by} onChange={(e) => setBy(e.target.value as keyof StateSummary)} sx={{ minWidth: 220 }}>
          {SUMMARIES.map(([id, label]) => <MenuItem key={id} value={id}>{label}</MenuItem>)}
        </TextField>
        <Refresh busy={query.isFetching} onClick={() => void query.refetch()} />
      </Box>
      {query.data && rows.length === 0 && <EmptyState message="No states." />}
      {rows.length > 0 && (
        <TableContainer sx={{ maxHeight: 420 }}>
          <Table size="small" stickyHeader aria-label="State summary">
            <TableHead>
              <TableRow>
                <TableCell>IP</TableCell><TableCell>States</TableCell><TableCell>Protocol</TableCell>
                <TableCell>Protocol States</TableCell><TableCell>Source Ports</TableCell><TableCell>Destination Ports</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.flatMap((entry) => entry.protocols.map((p, i) => (
                <TableRow key={`${entry.ip} ${p.protocol}`}>
                  {i === 0 && <TableCell rowSpan={entry.protocols.length}>{entry.ip}</TableCell>}
                  {i === 0 && <TableCell rowSpan={entry.protocols.length}>{entry.states}</TableCell>}
                  <TableCell>{p.protocol}</TableCell>
                  <TableCell>{p.states}</TableCell>
                  <TableCell><Tooltip title={p.top_source_ports}><span>{p.source_ports}</span></Tooltip></TableCell>
                  <TableCell><Tooltip title={p.top_destination_ports}><span>{p.destination_ports}</span></Tooltip></TableCell>
                </TableRow>
              )))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}

function Activity() {
  const [live, setLive] = useState(false);
  const query = useQuery({
    queryKey: [...diagnosticsQueryKeys.report, 'activity'], queryFn: fetchSystemActivity, retry: false,
    refetchInterval: live ? 3000 : false,
  });
  return (
    <Box sx={column}>
      <DiagnosticsFailure error={query.error} />
      <Box sx={row}>
        <FormControlLabel control={<Checkbox checked={live} onChange={(e) => setLive(e.target.checked)} />} label="Refresh every 3 seconds" />
        <Refresh busy={query.isFetching} onClick={() => void query.refetch()} />
      </Box>
      {query.data !== undefined && <Output label="System activity" text={query.data} />}
    </Box>
  );
}

const ACTIONS: [SmartAction, string][] = [['info', 'Information'], ['log', 'View Log'], ['test', 'Self-Test'], ['abort', 'Abort Tests']];

function Smart() {
  const drives = useQuery({ queryKey: diagnosticsQueryKeys.drives, queryFn: fetchDrives, retry: false });
  const [chosen, setChosen] = useState('');
  const [action, setAction] = useState<SmartAction>('info');
  const [type, setType] = useState('');
  const [confirming, setConfirming] = useState(false);
  const run = useMutation({ mutationFn: (p: { action: SmartAction; device: string; type: string }) => runSmart(p.action, p.device, p.type) });
  const device = chosen || drives.data?.[0] || '';
  const types = action === 'abort' ? [] : SMART_TYPES[action];
  const picked = types.some(([id]) => id === type) ? type : (types[0]?.[0] ?? '');
  const go = () => run.mutate({ action, device, type: picked });
  return (
    <Box sx={column}>
      <DiagnosticsFailure error={drives.error ?? run.error} />
      {drives.data?.length === 0 && <EmptyState message="No drives with S.M.A.R.T. support." />}
      <Box sx={row}>
        <TextField select label="Drive" value={device} onChange={(e) => setChosen(e.target.value)} sx={{ minWidth: 140 }}>
          {(drives.data ?? []).map((d) => <MenuItem key={d} value={d}>/dev/{d}</MenuItem>)}
        </TextField>
        <TextField select label="Action" value={action} onChange={(e) => { setAction(e.target.value as SmartAction); run.reset(); }} sx={{ minWidth: 160 }}>
          {ACTIONS.map(([id, label]) => <MenuItem key={id} value={id}>{label}</MenuItem>)}
        </TextField>
        {types.length > 0 && (
          <TextField select label="Type" value={picked} onChange={(e) => setType(e.target.value)} sx={{ minWidth: 260 }}>
            {types.map(([id, label]) => <MenuItem key={id} value={id}>{label}</MenuItem>)}
          </TextField>
        )}
        <Button variant="contained" disabled={!device || run.isPending} onClick={() => (action === 'test' || action === 'abort' ? setConfirming(true) : go())}>
          Run
        </Button>
      </Box>
      {run.data !== undefined && <Output label="S.M.A.R.T. result" text={run.data} />}
      <ConfirmDialog
        open={confirming}
        title={action === 'abort' ? 'Abort Tests' : 'Start Self-Test'}
        message={action === 'abort' ? `Abort every self-test running on /dev/${device}?` : `Start a self-test on /dev/${device}? It can slow the disk down.`}
        onConfirm={() => { setConfirming(false); go(); }}
        onCancel={() => setConfirming(false)}
      />
    </Box>
  );
}

const REPORTS: [SystemReport, string][] = [
  ['sockets', 'Sockets'], ['states', 'State Summary'], ['activity', 'System Activity'], ['smart', 'S.M.A.R.T.'],
];

/** Nothing is read from the firewall until a report is opened. */
export function SystemReportsTab({ config }: { config?: Record<string, unknown> }) {
  const [chosen, setChosen] = useState<SystemReport | null>(null);
  const configured = (config?.defaultReport as SystemReport | 'none' | undefined) ?? 'none';
  const report = chosen ?? (configured === 'none' ? false : configured);
  return (
    <Paper sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Tabs value={report} onChange={(_, next: SystemReport) => setChosen(next)} aria-label="System reports" variant="scrollable">
        {REPORTS.map(([id, label]) => <Tab key={id} value={id} label={label} />)}
      </Tabs>
      {report === false && <Typography color="text.secondary">Choose a report.</Typography>}
      {report === 'sockets' && <Sockets />}
      {report === 'states' && <States />}
      {report === 'activity' && <Activity />}
      {report === 'smart' && <Smart />}
    </Paper>
  );
}
