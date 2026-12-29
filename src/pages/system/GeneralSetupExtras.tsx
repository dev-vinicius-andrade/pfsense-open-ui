import { useEffect, useState } from 'react';
import { useMutation, useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import {
  Alert, Box, Button, FormControlLabel, IconButton, MenuItem, Paper, Stack, Switch, TextField, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { systemQueryKeys } from '@/api/modules/system';
import {
  isMissingEndpoint, saveSystemGeneral, systemGeneralKey,
  type DnsServerRow, type SystemGeneral, type SystemGeneralInput,
} from '@/api/modules/openuiSystem';

const WEB_SELECTS: [key: string, label: string, options: [string, string][]][] = [
  ['webguifixedmenu', 'Top navigation', [['', 'Scrolls with the page'], ['fixed', 'Fixed at the top']]],
  ['webguihostnamemenu', 'Hostname in menu', [['', 'No hostname'], ['hostonly', 'Hostname only'], ['fqdn', 'Fully qualified name']]],
  ['dashboardcolumns', 'Dashboard columns', ['1', '2', '3', '4', '5', '6'].map((n): [string, string] => [n, n])],
  ['logincss', 'Login page color', [
    ['1e3f75;', 'Dark blue'], ['003300', 'Dark green'], ['770101', 'Crimson red'], ['4b1263', 'Purple'], ['424142', 'Gray'],
    ['333333', 'Dark gray'], ['000000', 'Black'], ['633215', 'Dark brown'], ['bf7703', 'Brown'], ['008000', 'Green'],
    ['007faa', 'Light blue'], ['dc2a2a', 'Red'], ['9b59b6', 'Violet'],
  ]],
];

const WEB_SWITCHES: [string, string][] = [
  ['interfacessort', 'Sort interfaces alphabetically'],
  ['dashboardavailablewidgetspanel', 'Show the Available Widgets panel on the dashboard'],
  ['systemlogsfilterpanel', 'Show the Log Filter panel in system logs'],
  ['systemlogsmanagelogpanel', 'Show the Manage Log panel in system logs'],
  ['statusmonitoringsettingspanel', 'Show the Settings panel in monitoring'],
  ['requirestatefilter', 'Require a filter before showing the state table'],
  ['requirefirewallinterface', 'Require an interface before showing firewall rules'],
  ['webguileftcolumnhyper', 'Click the left column to select list items'],
  ['disablealiaspopupdetail', 'Hide alias details in pop-ups'],
  ['roworderdragging', 'Disable dragging of firewall and NAT rules'],
  ['loginshowhost', 'Show the hostname on the login page'],
];

const EMPTY_ROW: DnsServerRow = { server: '', host: '', gateway: '' };
const isIpv6 = (address: string) => address.includes(':');

function ExtrasForm({ state, showDns, onDirtyChange }: {
  state: SystemGeneral; showDns: boolean; onDirtyChange: (dirty: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [edits, setEdits] = useState<SystemGeneralInput>({});
  const dirty = Object.keys(edits).length > 0;
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);

  const rows = edits.dns ?? (state.dns.length > 0 ? state.dns : [EMPTY_ROW]);
  const override = edits.dnsallowoverride ?? state.dnsallowoverride;
  const behavior = edits.dnslocalhost ?? state.dnslocalhost;
  const web = { ...state.webgui, ...edits.webgui };
  const set = (change: SystemGeneralInput) => setEdits((old) => ({ ...old, ...change }));
  const setRow = (index: number, change: Partial<DnsServerRow>) =>
    set({ dns: rows.map((row, i) => (i === index ? { ...row, ...change } : row)) });
  const setWeb = (key: string, value: string | boolean) => set({ webgui: { ...edits.webgui, [key]: value } });

  const save = useMutation({
    mutationFn: saveSystemGeneral,
    onSuccess: (next) => {
      queryClient.setQueryData(systemGeneralKey, next);
      setEdits({});
      void queryClient.invalidateQueries({ queryKey: systemQueryKeys.dns });
    },
  });

  const webSelect = (key: string, label: string, options: [string, string][]) => (
    <TextField
      key={key} select label={label} size="small" value={String(web[key] ?? '')}
      onChange={(e) => setWeb(key, e.target.value)}
      slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
    >
      {options.map(([value, name]) => <MenuItem key={value} value={value}>{name}</MenuItem>)}
    </TextField>
  );

  return (
    <Stack spacing={3}>
      {showDns && (
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" sx={{ mb: 2 }}>DNS Settings</Typography>
          <Stack spacing={2}>
            {rows.map((row, index) => (
              <Box key={index} sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
                <TextField
                  label={`DNS Server ${index + 1}`} size="small" sx={{ flex: '1 1 180px' }} value={row.server}
                  onChange={(e) => setRow(index, { server: e.target.value.trim() })}
                />
                <TextField
                  label="TLS hostname" size="small" sx={{ flex: '1 1 180px' }} value={row.host}
                  onChange={(e) => setRow(index, { host: e.target.value.trim() })}
                />
                <TextField
                  select label="Gateway" size="small" sx={{ flex: '1 1 160px' }} value={row.gateway}
                  onChange={(e) => setRow(index, { gateway: e.target.value })}
                  slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
                >
                  <MenuItem value="">None</MenuItem>
                  {state.gateways
                    .filter((g) => g.value === row.gateway || (g.family === 'inet6') === isIpv6(row.server))
                    .map((g) => <MenuItem key={g.value} value={g.value}>{g.value}</MenuItem>)}
                </TextField>
                <IconButton
                  size="small" color="error" aria-label={`Remove DNS server ${index + 1}`}
                  onClick={() => set({ dns: rows.filter((_, i) => i !== index) })}
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Box>
            ))}
            <Button
              startIcon={<AddIcon />} variant="outlined" size="small" sx={{ alignSelf: 'flex-start' }}
              onClick={() => set({ dns: [...rows, EMPTY_ROW] })}
            >
              Add DNS Server
            </Button>
            <TextField
              select label="DNS resolution behavior" size="small" value={behavior}
              onChange={(e) => set({ dnslocalhost: e.target.value as SystemGeneral['dnslocalhost'] })}
              slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
            >
              <MenuItem value="">Use local DNS, fall back to remote servers (default)</MenuItem>
              <MenuItem value="local">Use local DNS, ignore remote servers</MenuItem>
              <MenuItem value="remote">Use remote servers, ignore local DNS</MenuItem>
            </TextField>
            <FormControlLabel
              control={<Switch checked={override} onChange={(e) => set({ dnsallowoverride: e.target.checked })} />}
              label="Allow DNS server list to be overridden by DHCP/PPP on WAN"
            />
          </Stack>
        </Paper>
      )}

      <Paper sx={{ p: 3 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>Time Servers</Typography>
        <TextField
          label="Time servers" size="small" fullWidth value={edits.timeservers ?? state.timeservers}
          onChange={(e) => set({ timeservers: e.target.value })}
          helperText="Separate several with spaces. A hostname needs at least one DNS server."
        />
      </Paper>

      <Paper sx={{ p: 3 }}>
        <Typography variant="h6" sx={{ mb: 1 }}>pfSense web interface</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          These change pfSense&apos;s own pages, not this UI.
        </Typography>
        <Stack spacing={2}>
          {webSelect('language', 'Language', Object.entries(state.languages))}
          {webSelect('webguicss', 'Theme', Object.entries(state.themes))}
          {WEB_SELECTS.map(([key, label, options]) => webSelect(key, label, options))}
          <Box sx={{ display: 'flex', flexDirection: 'column' }}>
            {WEB_SWITCHES.map(([key, label]) => (
              <FormControlLabel
                key={key} label={label}
                control={<Switch checked={Boolean(web[key])} onChange={(e) => setWeb(key, e.target.checked)} />}
              />
            ))}
          </Box>
          <TextField
            label="Login message" multiline minRows={2} size="small" value={String(web.login_message ?? '')}
            onChange={(e) => setWeb('login_message', e.target.value)}
          />
        </Stack>
      </Paper>

      <MutationErrorAlert error={save.error} />
      <Box>
        <Button variant="contained" disabled={!dirty || save.isPending} onClick={() => save.mutate(edits)}>
          {save.isPending ? 'Saving...' : 'Save DNS, time and web interface'}
        </Button>
      </Box>
    </Stack>
  );
}

/** The rest of General Setup, available when this UI's own endpoint is installed. */
export function GeneralSetupExtras({ query, showDns, onDirtyChange }: {
  query: UseQueryResult<SystemGeneral>; showDns: boolean; onDirtyChange: (dirty: boolean) => void;
}) {
  if (query.data) return <ExtrasForm state={query.data} showDns={showDns} onDirtyChange={onDirtyChange} />;
  if (!query.isError) return null;
  return (
    <Alert severity={isMissingEndpoint(query.error) ? 'info' : 'warning'}>
      {isMissingEndpoint(query.error)
        ? 'DNS hostnames and gateways, time servers and the pfSense web interface options need the companion endpoints of this UI. Run install.sh on the firewall to add them.'
        : 'The additional General Setup settings could not be loaded.'}
    </Alert>
  );
}
