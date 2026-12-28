import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Checkbox, FormControlLabel, MenuItem, Paper, TextField, Typography } from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import StopIcon from '@mui/icons-material/Stop';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import {
  clearCaptures, diagnosticsQueryKeys, downloadCapture, fetchCaptureStatus, startCapture, stopCapture, viewCapture,
  type CaptureOptions, type CaptureRule, type CaptureStatus, type RuleMatch, type RuleType, type ViewOptions,
} from '@/api/modules/diagnostics';
import { DiagnosticsFailure, Output } from './diagnosticsCommon';

const MATCHES: [RuleMatch, string][] = [
  ['any', 'any of'], ['all', 'all of'], ['none', 'none of'], ['or_all', 'OR all of'], ['or_any', 'OR any of'],
];
const FEW_MATCHES = MATCHES.filter(([m]) => m === 'any' || m === 'none' || m === 'or_any');

const FIELDS: { type: RuleType; label: string; example: string; few: boolean; taggedOnly?: boolean }[] = [
  { type: 'tag', label: 'VLAN Tag', example: '100 200', few: true, taggedOnly: true },
  { type: 'ipaddress', label: 'Host or Subnet', example: '10.1.1.0/24 192.168.1.1', few: false },
  { type: 'port', label: 'Port', example: '80 443', few: false },
  { type: 'protocol', label: 'Protocol', example: 'tcp udp ping ipsec 17', few: true },
  { type: 'ethertype', label: 'Ethertype', example: 'arp ipv4 0x8200', few: true },
  { type: 'macaddress', label: 'MAC Address', example: '00:02 11:22:33:44:55:66', few: false },
];

const VIEW_TYPES = [
  'default', 'aodv', 'carp', 'cnfp', 'lmp', 'pgm', 'pgm_zmtp1', 'resp', 'radius', 'rpc', 'rtp', 'rtcp', 'snmp', 'tftp',
  'vat', 'wb', 'zmtp1', 'vxlan',
];

const DEFAULTS: CaptureOptions = {
  interface: '', preset: 'custom', exclude_untagged: false, include_tagged: false, vlan_level: 1, rules: [],
  count: 1000, length: 0, promiscuous: true,
};

function RuleFields({ tagged, rules, onChange }: { tagged: boolean; rules: CaptureRule[]; onChange: (rules: CaptureRule[]) => void }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 2 }}>
      {FIELDS.filter((f) => tagged || !f.taggedOnly).map((field) => {
        const rule = rules.find((r) => r.tagged === tagged && r.type === field.type)
          ?? { tagged, type: field.type, match: field.type === 'ipaddress' ? 'all' : 'any', value: '' };
        const set = (changes: Partial<CaptureRule>) =>
          onChange([...rules.filter((r) => r.tagged !== tagged || r.type !== field.type), { ...rule, ...changes } as CaptureRule]);
        const label = `${tagged ? 'Tagged ' : ''}${field.label}`;
        return (
          <Box key={field.type} sx={{ display: 'flex', gap: 1 }}>
            <TextField select size="small" label="Match" value={rule.match} onChange={(e) => set({ match: e.target.value as RuleMatch })} sx={{ width: 120 }}>
              {(field.few ? FEW_MATCHES : MATCHES).map(([id, name]) => <MenuItem key={id} value={id}>{name}</MenuItem>)}
            </TextField>
            <TextField size="small" label={label} placeholder={field.example} value={rule.value} onChange={(e) => set({ value: e.target.value })} sx={{ flex: 1 }} />
          </Box>
        );
      })}
    </Box>
  );
}

function save(filename: string, data: Uint8Array<ArrayBuffer>) {
  const url = URL.createObjectURL(new Blob([data], { type: 'application/vnd.tcpdump.pcap' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

const when = (seconds: number) => new Date(seconds * 1000).toLocaleString();

export function PacketCaptureTab({ config }: { config?: Record<string, unknown> }) {
  const showFilters = (config?.showFilters as boolean | undefined) ?? true;
  const queryClient = useQueryClient();
  const [options, setOptions] = useState(DEFAULTS);
  const [view, setView] = useState<ViewOptions>({ view_detail: 'normal', view_type: 'default', lookup: false });
  const [showing, setShowing] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const status = useQuery({
    queryKey: diagnosticsQueryKeys.capture,
    queryFn: fetchCaptureStatus,
    retry: false,
    refetchInterval: (query) => (query.state.data?.running ? 3000 : false),
  });
  const running = status.data?.running ?? false;
  const packets = useQuery({
    queryKey: [...diagnosticsQueryKeys.packets, view],
    queryFn: () => viewCapture(view),
    enabled: showing && (status.data?.has_capture ?? false),
    refetchInterval: running ? 3000 : false,
    retry: false,
  });

  const done = (next: CaptureStatus) => {
    queryClient.setQueryData(diagnosticsQueryKeys.capture, next);
    queryClient.removeQueries({ queryKey: diagnosticsQueryKeys.packets });
  };
  const iface = options.interface || status.data?.interfaces[0]?.value || '';
  const start = useMutation({
    mutationFn: () => startCapture({ ...options, interface: iface }, view),
    onSuccess: (next) => { done(next); setShowing(true); },
  });
  const stop = useMutation({ mutationFn: stopCapture, onSuccess: (next) => { done(next); setShowing(true); } });
  const clear = useMutation({ mutationFn: clearCaptures, onSuccess: (next) => { done(next); setShowing(false); } });
  const download = useMutation({
    mutationFn: async () => {
      const { filename, data } = await downloadCapture();
      save(filename, data);
    },
  });

  const change = (changes: Partial<CaptureOptions>) => setOptions((o) => ({ ...o, ...changes }));
  const finished = !running && (status.data?.has_capture ?? false);

  return (
    <Paper sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="h6">Packet Capture</Typography>
      <DiagnosticsFailure error={status.error ?? start.error ?? stop.error ?? clear.error ?? download.error ?? packets.error} />
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
        <TextField select label="Interface" value={iface} onChange={(e) => change({ interface: e.target.value })} sx={{ minWidth: 220 }}>
          {(status.data?.interfaces ?? []).map((i) => <MenuItem key={i.value} value={i.value}>{i.label}</MenuItem>)}
        </TextField>
        <TextField select label="Filter" value={options.preset} onChange={(e) => change({ preset: e.target.value as CaptureOptions['preset'] })} sx={{ minWidth: 180 }}>
          <MenuItem value="custom">Custom Filter</MenuItem>
          <MenuItem value="any">Everything</MenuItem>
          <MenuItem value="untagged">Only Untagged</MenuItem>
          <MenuItem value="tagged">Only Tagged</MenuItem>
        </TextField>
        <TextField type="number" label="Packet Count" value={options.count} onChange={(e) => change({ count: Number(e.target.value) })} helperText="0: no limit" sx={{ width: 140 }} />
        <TextField type="number" label="Packet Length" value={options.length} onChange={(e) => change({ length: Number(e.target.value) })} helperText="0: no limit" sx={{ width: 140 }} />
        <FormControlLabel control={<Checkbox checked={options.promiscuous} onChange={(e) => change({ promiscuous: e.target.checked })} />} label="Promiscuous Mode" />
      </Box>

      {showFilters && options.preset === 'custom' && (
        <>
          <Typography variant="subtitle2">Packets without a VLAN tag. Separate values with spaces.</Typography>
          <FormControlLabel control={<Checkbox checked={options.exclude_untagged} onChange={(e) => change({ exclude_untagged: e.target.checked })} />} label="Exclude all untagged packets" />
          {!options.exclude_untagged && <RuleFields tagged={false} rules={options.rules} onChange={(rules) => change({ rules })} />}
          <FormControlLabel control={<Checkbox checked={options.include_tagged} onChange={(e) => change({ include_tagged: e.target.checked })} />} label="Include VLAN tagged packets" />
          {options.include_tagged && (
            <>
              <TextField type="number" size="small" label="Tag Level" value={options.vlan_level} onChange={(e) => change({ vlan_level: Number(e.target.value) })} sx={{ width: 140 }} />
              <RuleFields tagged rules={options.rules} onChange={(rules) => change({ rules })} />
            </>
          )}
        </>
      )}

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
        <TextField select size="small" label="View Detail" value={view.view_detail} onChange={(e) => setView((v) => ({ ...v, view_detail: e.target.value as ViewOptions['view_detail'] }))} sx={{ width: 140 }}>
          {['normal', 'medium', 'high', 'full'].map((d) => <MenuItem key={d} value={d}>{d}</MenuItem>)}
        </TextField>
        <TextField select size="small" label="View Type" value={view.view_type} onChange={(e) => setView((v) => ({ ...v, view_type: e.target.value }))} sx={{ width: 160 }}>
          {VIEW_TYPES.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
        </TextField>
        <FormControlLabel control={<Checkbox checked={view.lookup} onChange={(e) => setView((v) => ({ ...v, lookup: e.target.checked }))} />} label="Name Lookup (slow)" />
      </Box>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        {running ? (
          <Button variant="contained" color="warning" startIcon={<StopIcon />} disabled={stop.isPending} onClick={() => stop.mutate()}>Stop</Button>
        ) : (
          <Button variant="contained" startIcon={<PlayArrowIcon />} disabled={!iface || start.isPending} onClick={() => start.mutate()}>Start</Button>
        )}
        {finished && (
          <>
            <Button variant="outlined" onClick={() => setShowing(true)}>View</Button>
            <Button variant="outlined" startIcon={<DownloadIcon />} disabled={download.isPending} onClick={() => download.mutate()}>Download</Button>
            <Button color="error" onClick={() => setConfirmClear(true)}>Clear Captures</Button>
          </>
        )}
      </Box>

      {running && <Alert severity="info">Running: {status.data?.command}</Alert>}
      {finished && status.data && (
        <Typography variant="body2" color="text.secondary">
          Last capture: {when(status.data.started)} to {when(status.data.stopped)}, {status.data.size} bytes.
        </Typography>
      )}
      {showing && packets.data && (
        <>
          {packets.data.truncated && <Alert severity="info">Only part of the packets is shown. Download the capture for all of them.</Alert>}
          <Output label="Captured packets" text={packets.data.output} />
        </>
      )}

      <ConfirmDialog
        open={confirmClear}
        title="Clear Captures"
        message="Delete every capture file kept on the firewall?"
        confirmLabel="Delete"
        destructive
        onConfirm={() => { setConfirmClear(false); clear.mutate(); }}
        onCancel={() => setConfirmClear(false)}
      />
    </Paper>
  );
}
