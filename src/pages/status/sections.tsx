import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Link, Typography } from '@mui/material';
import {
  readOpenUi, writeOpenUi, type CarpDetails, type FormValues, type NtpStatus, type ResolverStatus,
} from '@/api/modules/openui';
import { fetchCarpSwitches, fetchLogSettings, saveCarpSwitches, saveLogSettings } from '@/api/modules/vpnStatus';
import { changedFields } from '@/api/wireDiff';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { QueryBoundary } from '@/components/shared/QueryBoundary';
import { SettingsForm } from '@/components/shared/SettingsForm';
import { SimpleTable, type Column } from '@/components/shared/SimpleTable';
import type { Field } from '@/components/shared/SpecForm';

const POLL = 10_000;

export function CarpStatus({ showSync, dense }: { showSync: boolean; dense: boolean }) {
  const queryClient = useQueryClient();
  const switches = useQuery({ queryKey: ['status', 'carp', 'switches'], queryFn: fetchCarpSwitches, refetchInterval: POLL });
  const details = useQuery({ queryKey: ['status', 'carp', 'details'], queryFn: () => readOpenUi<CarpDetails>('status/carp'), refetchInterval: POLL });
  const change = useMutation({
    mutationFn: saveCarpSwitches,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['status', 'carp'] }),
  });
  const reset = useMutation({
    mutationFn: () => writeOpenUi('status/carp', { action: 'reset_demotion' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['status', 'carp'] }),
  });

  return (
    <>
      <MutationErrorAlert error={change.error ?? reset.error} sx={{ mb: 1 }} />
      <QueryBoundary query={switches}>
        {(current) => (
          <Box sx={{ display: 'flex', gap: 1, mb: 1, flexWrap: 'wrap' }}>
            <Button size="small" variant="outlined" disabled={change.isPending} onClick={() => change.mutate({ ...current, enable: !current.enable })}>
              {current.enable ? 'Temporarily disable CARP' : 'Enable CARP'}
            </Button>
            <Button size="small" variant="outlined" disabled={change.isPending} onClick={() => change.mutate({ ...current, maintenance_mode: !current.maintenance_mode })}>
              {current.maintenance_mode ? 'Leave persistent maintenance mode' : 'Enter persistent maintenance mode'}
            </Button>
          </Box>
        )}
      </QueryBoundary>
      <QueryBoundary query={details} companion>
        {(data) => (
          <>
            {data.demotion !== 0 && (
              <Alert severity="error" sx={{ mb: 1 }} action={<Button color="inherit" size="small" onClick={() => reset.mutate()}>Reset demotion</Button>}>
                CARP has detected a problem and demoted this firewall (demotion {data.demotion}).
              </Alert>
            )}
            <SimpleTable
              dense={dense}
              empty="No CARP virtual IPs configured."
              rows={data.vips}
              columns={[
                ['Interface and VHID', (v) => `${v.interface}@${v.vhid}`],
                ['Virtual IP address', (v) => v.addresses.join(', ')],
                ['Description', (v) => v.description || '-'],
                ['Status', (v) => v.status],
              ]}
            />
            {showSync && (
              <Typography variant="body2">
                State creator host IDs: {data.host_ids.map((id) => (id === data.this_host_id ? `${id} (this node)` : id)).join(', ') || 'none'}
              </Typography>
            )}
          </>
        )}
      </QueryBoundary>
    </>
  );
}

const columns = (names: [string, string][]): Column<Record<string, string>>[] =>
  names.map(([header, key]) => [header, (row) => row[key] ?? '']);

export function NtpStatusView({ dense }: { dense: boolean }) {
  const query = useQuery({ queryKey: ['status', 'ntp'], queryFn: () => readOpenUi<NtpStatus>('status/ntp'), refetchInterval: POLL });
  return (
    <QueryBoundary query={query} companion>
      {(data) => {
        if (!data.enabled) return <Alert severity="info">The NTP server is disabled.</Alert>;
        if (!data.queries_allowed) return <Alert severity="info">Statistics are unavailable because queries are disabled in the NTP settings.</Alert>;
        const { gps } = data;
        return (
          <>
          <SimpleTable
            dense={dense}
            empty="No peers found. Is the NTP service running?"
            rows={data.peers}
            columns={columns([['Status', 'status'], ['Server', 'server'], ['Ref ID', 'refid'], ['Stratum', 'stratum'], ['Type', 'type'], ['When', 'when'], ['Poll', 'poll'], ['Reach', 'reach'], ['Delay', 'delay'], ['Offset', 'offset'], ['Jitter', 'jitter']])}
          />
          {gps && (
            <Alert severity={gps.ok ? 'success' : 'warning'}>
              GPS {gps.ok ? 'has a fix' : 'has no fix'}: {gps.latitude}, {gps.longitude}
              {gps.altitude && `, altitude ${gps.altitude}`}{gps.satellites && `, ${gps.satellites} satellites`}.{' '}
              <Link href={`https://maps.google.com/?q=${gps.latitude},${gps.longitude}`} target="_blank" rel="noreferrer">Map</Link>
            </Alert>
          )}
          </>
        );
      }}
    </QueryBoundary>
  );
}

export function ResolverStatusView({ dense }: { dense: boolean }) {
  const query = useQuery({ queryKey: ['status', 'resolver'], queryFn: () => readOpenUi<ResolverStatus>('status/dns_resolver') });
  return (
    <QueryBoundary query={query} companion>
      {(data) => (data.running ? (
        <SimpleTable
          dense={dense}
          empty="The cache is empty."
          rows={data.hosts}
          columns={columns([['Server', 'server'], ['Zone', 'zone'], ['TTL', 'ttl'], ['Ping', 'ping'], ['Var', 'var'], ['RTT', 'rtt'], ['RTO', 'rto'], ['Timeout A', 'timeout_a'], ['Timeout AAAA', 'timeout_aaaa'], ['Timeout other', 'timeout_other']])}
        />
      ) : <Alert severity="warning">The DNS Resolver is disabled or stopped.</Alert>)}
    </QueryBoundary>
  );
}

export function FilterReload({ showSync }: { showSync: boolean }) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['status', 'filter'], queryFn: () => readOpenUi<{ status: string }>('status/filter_reload'), refetchInterval: 3000 });
  const run = useMutation({
    mutationFn: (action: 'reload' | 'sync') => writeOpenUi('status/filter_reload', { action }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['status', 'filter'] }),
  });
  return (
    <>
      <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
        <Button size="small" variant="contained" disabled={run.isPending} onClick={() => run.mutate('reload')}>Reload filter</Button>
        {showSync && <Button size="small" variant="outlined" disabled={run.isPending} onClick={() => run.mutate('sync')}>Force config sync</Button>}
      </Box>
      <MutationErrorAlert error={run.error} sx={{ mb: 1 }} />
      <QueryBoundary query={query} companion>
        {(data) => <Typography sx={{ whiteSpace: 'pre-wrap', fontFamily: 'monospace' }}>{data.status || 'No status.'}</Typography>}
      </QueryBoundary>
    </>
  );
}

const remote = (v: FormValues) => v.enableremotelogging === true;
const category = (key: string, label: string): Field => ({ key, label: `Send ${label}`, type: 'check', show: (v) => remote(v) && v.logall !== true });
const flag = (key: string, label: string): Field => ({ key, label, type: 'check' });

const LOG_FIELDS: Field[] = [
  { key: 'format', label: 'Log message format', type: 'select', options: [['rfc3164', 'BSD (RFC 3164)'], ['rfc5424', 'syslog (RFC 5424)']] },
  flag('reverseorder', 'Show newest entries first'),
  { key: 'nentries', label: 'Entries shown in the GUI' },
  { key: 'logfilesize', label: 'Log file size (bytes)' },
  { key: 'rotatecount', label: 'Rotated files kept' },
  { key: 'logcompressiontype', label: 'Compression of rotated files', type: 'select', options: ['bzip2', 'gzip', 'xz', 'zstd', 'none'].map((v) => [v, v]) },
  { key: 'filterdescriptions', label: 'Rule descriptions in firewall logs', type: 'select', options: [['0', 'Do not show'], ['1', 'As a column'], ['2', 'As a second row']] },
  flag('nologdefaultblock', 'Do not log packets blocked by the default rule'),
  flag('nologdefaultpass', 'Do not log packets passed by the default rule'),
  flag('nologbogons', 'Do not log packets blocked by bogon rules'),
  flag('nologprivatenets', 'Do not log packets blocked by private network rules'),
  flag('nolognginx', 'Do not log web server errors'),
  flag('rawfilter', 'Show raw firewall logs'),
  flag('logconfigchanges', 'Log configuration changes'),
  flag('disablelocallogging', 'Do not write log files to the local disk'),
];

const REMOTE_FIELDS: Field[] = [
  flag('enableremotelogging', 'Send log messages to a remote syslog server'),
  { key: 'sourceip', label: 'Source interface', help: 'Interface name such as lan or wan. Blank: any.', show: remote },
  { key: 'ipprotocol', label: 'IP protocol', type: 'select', options: [['ipv4', 'IPv4'], ['ipv6', 'IPv6']], show: remote },
  { key: 'remoteserver', label: 'Remote log server 1', help: 'Address, optionally with :port.', show: remote },
  { key: 'remoteserver2', label: 'Remote log server 2', show: (v) => remote(v) && !!v.remoteserver },
  { key: 'remoteserver3', label: 'Remote log server 3', show: (v) => remote(v) && !!v.remoteserver2 },
  { key: 'logall', label: 'Send everything', type: 'check', show: remote },
  category('filter', 'firewall events'), category('dhcp', 'DHCP events'), category('auth', 'authentication events'),
  category('portalauth', 'captive portal events'), category('vpn', 'VPN events'), category('dpinger', 'gateway monitor events'),
  category('hostapd', 'wireless events'), category('system', 'system events'), category('resolver', 'DNS events'),
  category('ppp', 'PPP events'), category('routing', 'routing events'), category('ntpd', 'NTP events'),
];

const NUMBERS = ['nentries', 'logfilesize', 'rotatecount', 'filterdescriptions'];

export function LogSettings({ showRemote }: { showRemote: boolean }) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['status', 'log-settings'], queryFn: fetchLogSettings });
  const fields = showRemote ? [...LOG_FIELDS, ...REMOTE_FIELDS] : LOG_FIELDS;
  return (
    <QueryBoundary query={query}>
      {(settings) => {
        const initial = Object.fromEntries(fields.map((f) => [f.key, f.type === 'check' ? settings[f.key] === true : String(settings[f.key] ?? '')])) as FormValues;
        const save = (values: FormValues) => {
          const changes = changedFields(initial, values);
          for (const key of NUMBERS) if (key in changes) changes[key] = Number(changes[key]);
          return saveLogSettings(changes);
        };
        return (
          <SettingsForm
            fields={fields}
            initial={initial}
            save={save}
            onSaved={() => void queryClient.invalidateQueries({ queryKey: ['status', 'log-settings'] })}
          />
        );
      }}
    </QueryBoundary>
  );
}
