import { useState, type FormEvent } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Alert, Box, Button, Checkbox, FormControlLabel, MenuItem, Paper, Tab, Table, TableBody, TableCell, TableHead, TableRow,
  Tabs, TextField,
} from '@mui/material';
import {
  diagnosticsQueryKeys, dnsLookup, fetchSourceAddresses, testPort, traceroute, type DnsResult,
} from '@/api/modules/diagnostics';
import { createAlias } from '@/api/modules/firewall';
import { DiagnosticsFailure, Output } from './diagnosticsCommon';

export type NetworkTool = 'traceroute' | 'dns' | 'port';

type Protocol = 'ipv4' | 'ipv6';

function ProtocolSelect({ value, onChange }: { value: Protocol; onChange: (p: Protocol) => void }) {
  return (
    <TextField select label="IP Protocol" value={value} onChange={(e) => onChange(e.target.value as Protocol)} sx={{ width: 140 }}>
      <MenuItem value="ipv4">IPv4</MenuItem>
      <MenuItem value="ipv6">IPv6</MenuItem>
    </TextField>
  );
}

function SourceSelect({ value, onChange }: { value: string; onChange: (source: string) => void }) {
  const sources = useQuery({ queryKey: diagnosticsQueryKeys.sources, queryFn: fetchSourceAddresses, retry: false });
  return (
    <TextField select label="Source Address" value={value} onChange={(e) => onChange(e.target.value)} sx={{ minWidth: 200 }} slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}>
      <MenuItem value="">Any</MenuItem>
      {(sources.data ?? []).map((s) => <MenuItem key={s.value} value={s.value}>{s.label}</MenuItem>)}
    </TextField>
  );
}

const submit = (run: () => void) => (event: FormEvent) => {
  event.preventDefault();
  run();
};

const form = { display: 'flex', flexDirection: 'column', gap: 2 } as const;
const row = { display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' } as const;

function Traceroute() {
  const [options, setOptions] = useState({ host: '', protocol: 'ipv4' as Protocol, source: '', ttl: 18, resolve: false, use_icmp: false });
  const change = (changes: Partial<typeof options>) => setOptions((o) => ({ ...o, ...changes }));
  const run = useMutation({ mutationFn: traceroute });
  const host = options.host.trim();
  return (
    <Box component="form" sx={form} onSubmit={submit(() => run.mutate({ ...options, host }))}>
      <DiagnosticsFailure error={run.error} />
      <Box sx={row}>
        <TextField label="Hostname" value={options.host} onChange={(e) => change({ host: e.target.value })} sx={{ flex: 1, minWidth: 220 }} />
        <ProtocolSelect value={options.protocol} onChange={(protocol) => change({ protocol })} />
        <SourceSelect value={options.source} onChange={(source) => change({ source })} />
        <TextField type="number" label="Maximum Hops" value={options.ttl} onChange={(e) => change({ ttl: Number(e.target.value) })} sx={{ width: 140 }} />
      </Box>
      <Box sx={row}>
        <FormControlLabel control={<Checkbox checked={options.resolve} onChange={(e) => change({ resolve: e.target.checked })} />} label="Reverse Address Lookup" />
        <FormControlLabel control={<Checkbox checked={options.use_icmp} onChange={(e) => change({ use_icmp: e.target.checked })} />} label="Use ICMP" />
        <Button type="submit" variant="contained" disabled={!host || run.isPending}>{run.isPending ? 'Tracing...' : 'Traceroute'}</Button>
      </Box>
      {run.data !== undefined && <Output label="Traceroute result" text={run.data} />}
    </Box>
  );
}

/** Like the pfSense page: the alias is named after the host, and holds its addresses. */
function aliasOf(host: string, result: DnsResult) {
  return {
    name: host.replace(/[.\-:]/g, '_').slice(0, 31),
    type: 'network' as const,
    description: 'Created from Diagnostics > DNS Lookup',
    content: result.records.filter((r) => r.type === 'A' || r.type === 'AAAA').map((r) => `${r.data}/${r.type === 'A' ? 32 : 128}`),
  };
}

function DnsLookup() {
  const [host, setHost] = useState('');
  const run = useMutation({ mutationFn: dnsLookup });
  const alias = useMutation({ mutationFn: createAlias });
  const result = run.data;
  const newAlias = result ? aliasOf(run.variables ?? '', result) : null;
  return (
    <Box component="form" sx={form} onSubmit={submit(() => { alias.reset(); run.mutate(host.trim()); })}>
      <DiagnosticsFailure error={run.error} />
      <Box sx={row}>
        <TextField label="Hostname or IP Address" value={host} onChange={(e) => setHost(e.target.value)} sx={{ flex: 1, minWidth: 220 }} />
        <Button type="submit" variant="contained" disabled={!host.trim() || run.isPending}>{run.isPending ? 'Looking up...' : 'Lookup'}</Button>
      </Box>
      {result && (
        <>
          {result.records.length === 0 && <Alert severity="warning">{run.variables} could not be resolved.</Alert>}
          <Table size="small" aria-label="DNS records">
            <TableHead><TableRow><TableCell>Result</TableCell><TableCell>Record Type</TableCell></TableRow></TableHead>
            <TableBody>
              {result.records.map((r) => <TableRow key={`${r.type} ${r.data}`}><TableCell>{r.data}</TableCell><TableCell>{r.type}</TableCell></TableRow>)}
            </TableBody>
          </Table>
          <Table size="small" aria-label="Name server timings">
            <TableHead><TableRow><TableCell>Name Server</TableCell><TableCell>Query Time</TableCell></TableRow></TableHead>
            <TableBody>
              {result.servers.map((s) => <TableRow key={s.server}><TableCell>{s.server}</TableCell><TableCell>{s.time || 'No response'}</TableCell></TableRow>)}
            </TableBody>
          </Table>
          <DiagnosticsFailure error={alias.error} />
          {alias.isSuccess && <Alert severity="success">Alias created. Apply the change on the Firewall page.</Alert>}
          {newAlias && newAlias.content.length > 0 && (
            <Button sx={{ alignSelf: 'flex-start' }} variant="outlined" disabled={alias.isPending || alias.isSuccess} onClick={() => alias.mutate(newAlias)}>
              Add as Alias {newAlias.name}
            </Button>
          )}
        </>
      )}
    </Box>
  );
}

function PortTest() {
  const [options, setOptions] = useState({ host: '', port: '', source_port: '', source: '', protocol: 'ipv4' as Protocol, show_text: false });
  const change = (changes: Partial<typeof options>) => setOptions((o) => ({ ...o, ...changes }));
  const run = useMutation({ mutationFn: testPort });
  const host = options.host.trim();
  const port = Number(options.port);
  const valid = host !== '' && Number.isInteger(port) && port >= 1 && port <= 65535;
  return (
    <Box component="form" sx={form} onSubmit={submit(() => valid && run.mutate({ ...options, host, port, source_port: Number(options.source_port) }))}>
      <DiagnosticsFailure error={run.error} />
      <Box sx={row}>
        <TextField label="Hostname" value={options.host} onChange={(e) => change({ host: e.target.value })} sx={{ flex: 1, minWidth: 220 }} />
        <TextField type="number" label="Port" value={options.port} onChange={(e) => change({ port: e.target.value })} sx={{ width: 120 }} />
        <TextField type="number" label="Source Port" value={options.source_port} onChange={(e) => change({ source_port: e.target.value })} sx={{ width: 140 }} />
        <SourceSelect value={options.source} onChange={(source) => change({ source })} />
        <ProtocolSelect value={options.protocol} onChange={(protocol) => change({ protocol })} />
      </Box>
      <Box sx={row}>
        <FormControlLabel control={<Checkbox checked={options.show_text} onChange={(e) => change({ show_text: e.target.checked })} />} label="Show remote text (takes 10 seconds or more)" />
        <Button type="submit" variant="contained" disabled={!valid || run.isPending}>{run.isPending ? 'Testing...' : 'Test'}</Button>
      </Box>
      {run.data && (
        <>
          <Alert severity={run.data.success ? 'success' : 'error'}>
            {run.data.success ? `Port test to ${run.variables?.host} port ${run.variables?.port} successful.` : 'Connection failed.'}
          </Alert>
          {run.data.output && <Output label="Port test output" text={run.data.output} />}
        </>
      )}
    </Box>
  );
}

const TOOLS: [NetworkTool, string][] = [['traceroute', 'Traceroute'], ['dns', 'DNS Lookup'], ['port', 'Test Port']];

export function NetworkToolsTab({ config }: { config?: Record<string, unknown> }) {
  const [chosen, setChosen] = useState<NetworkTool | null>(null);
  const tool = chosen ?? (config?.defaultTool as NetworkTool | undefined) ?? 'traceroute';
  return (
    <Paper sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Tabs value={tool} onChange={(_, next: NetworkTool) => setChosen(next)} aria-label="Network tools" variant="scrollable">
        {TOOLS.map(([id, label]) => <Tab key={id} value={id} label={label} />)}
      </Tabs>
      {tool === 'traceroute' && <Traceroute />}
      {tool === 'dns' && <DnsLookup />}
      {tool === 'port' && <PortTest />}
    </Paper>
  );
}
