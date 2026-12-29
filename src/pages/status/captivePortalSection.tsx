import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, MenuItem, Tab, Tabs, TextField } from '@mui/material';
import {
  changePortalStatus, fetchPortalStatus, type PortalSession, type PortalStatus, type PortalZoneStatus,
} from '@/api/modules/captivePortal';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { QueryBoundary } from '@/components/shared/QueryBoundary';
import { SimpleTable, type Column } from '@/components/shared/SimpleTable';

const QUERY = ['status', 'captivePortal'] as const;

interface Options { showMac: boolean; showTraffic: boolean; dense: boolean }

const when = (seconds: number) => (seconds ? new Date(seconds * 1000).toLocaleString() : '-');

function bytes(count: number) {
  if (count < 1024) return `${count} B`;
  if (count < 1024 ** 2) return `${(count / 1024).toFixed(1)} KiB`;
  return `${(count / 1024 ** 2).toFixed(1)} MiB`;
}

function useStatusChange() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: changePortalStatus,
    onSuccess: (status) => queryClient.setQueryData(QUERY, status),
  });
}

function Sessions({ zone, showMac, showTraffic, dense }: Options & { zone: PortalZoneStatus }) {
  const change = useStatusChange();
  const [asking, setAsking] = useState<PortalSession | 'all' | null>(null);
  const columns: Column<PortalSession>[] = [
    ['IP address', (s) => s.ip],
    ...(showMac ? [['MAC address', (s) => s.mac || '-'] as Column<PortalSession>] : []),
    ['User name', (s) => s.username],
    ['Authentication', (s) => s.authmethod || '-'],
    ['Session start', (s) => when(s.start)],
    ['Last activity', (s) => when(s.last_activity)],
    ['Session ends', (s) => when(s.ends)],
    ...(showTraffic ? [['Sent / received', (s) => `${bytes(s.bytes_sent)} / ${bytes(s.bytes_received)}`] as Column<PortalSession>] : []),
    ['Actions', (s) => <Button size="small" color="error" aria-label={`Disconnect ${s.username}`} onClick={() => setAsking(s)}>Disconnect</Button>],
  ];
  return (
    <>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
        <span>Users logged in ({zone.sessions.length})</span>
        <Button size="small" variant="outlined" color="error" disabled={zone.sessions.length === 0 || change.isPending} onClick={() => setAsking('all')}>
          Disconnect all users
        </Button>
      </Box>
      <MutationErrorAlert error={change.error} sx={{ mb: 1 }} />
      <SimpleTable dense={dense} empty="Nobody is logged in." rows={zone.sessions} columns={columns} />
      <ConfirmDialog
        open={asking !== null}
        title="Disconnect"
        message={asking === 'all' ? `Disconnect every user of zone ${zone.name}?` : `Disconnect ${asking?.username} (${asking?.ip})?`}
        confirmLabel="Disconnect"
        destructive
        onCancel={() => setAsking(null)}
        onConfirm={() => {
          if (asking === 'all') change.mutate({ action: 'disconnect_all', zone: zone.name });
          else if (asking) change.mutate({ action: 'disconnect', zone: zone.name, sessionid: asking.sessionid });
          setAsking(null);
        }}
      />
    </>
  );
}

function VoucherCheck({ zone, expire }: { zone: string; expire: boolean }) {
  const change = useStatusChange();
  const [vouchers, setVouchers] = useState('');
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, alignItems: 'flex-start' }}>
      <MutationErrorAlert error={change.error} />
      {change.data?.result && <Alert severity="info" sx={{ whiteSpace: 'pre-line' }}>{change.data.result.lines.join('\n')}</Alert>}
      <TextField
        fullWidth
        multiline
        minRows={3}
        label="Vouchers"
        helperText={expire ? 'Separated by spaces or new lines. Valid vouchers are marked as expired.' : 'Separated by spaces or new lines. Shows the remaining time of each.'}
        value={vouchers}
        onChange={(e) => setVouchers(e.target.value)}
      />
      <Button
        variant="contained"
        color={expire ? 'warning' : 'primary'}
        disabled={!vouchers.trim() || change.isPending}
        onClick={() => change.mutate({ action: expire ? 'voucher_expire' : 'voucher_test', zone, vouchers })}
      >
        {expire ? 'Expire' : 'Test'}
      </Button>
    </Box>
  );
}

function Status({ status, ...options }: Options & { status: PortalStatus }) {
  const [selected, setSelected] = useState('');
  const [tab, setTab] = useState(0);
  const zone = status.zones.find((z) => z.name === selected) ?? status.zones[0];
  if (!zone) return <Alert severity="info">No captive portal zones.</Alert>;
  const shown = zone.vouchers_enabled ? tab : 0;
  return (
    <>
      {status.zones.length > 1 && (
        <TextField select size="small" label="Zone" value={zone.name} onChange={(e) => setSelected(e.target.value)} sx={{ minWidth: 220, mb: 1 }}>
          {status.zones.map((z) => <MenuItem key={z.name} value={z.name}>{z.descr ? `${z.name} (${z.descr})` : z.name}</MenuItem>)}
        </TextField>
      )}
      {!zone.enabled && <Alert severity="info" sx={{ mb: 1 }}>Zone {zone.name} is disabled.</Alert>}
      {zone.vouchers_enabled && (
        <Tabs value={shown} onChange={(_, next: number) => setTab(next)} variant="scrollable" sx={{ mb: 1 }}>
          {['Active Users', 'Active Vouchers', 'Voucher Rolls', 'Test Vouchers', 'Expire Vouchers'].map((label) => <Tab key={label} label={label} />)}
        </Tabs>
      )}
      {shown === 0 && <Sessions key={zone.name} zone={zone} {...options} />}
      {shown === 1 && (
        <SimpleTable
          dense={options.dense}
          empty="No active vouchers."
          rows={zone.vouchers}
          columns={[
            ['Voucher', (v) => v.voucher], ['Roll', (v) => v.roll], ['Activated at', (v) => when(v.activated)],
            ['Time left (minutes)', (v) => Math.max(0, Math.floor((v.expires * 1000 - Date.now()) / 60_000))], ['Expires at', (v) => when(v.expires)],
          ]}
        />
      )}
      {shown === 2 && (
        <SimpleTable
          dense={options.dense}
          empty="No voucher rolls."
          rows={zone.rolls}
          columns={[
            ['Roll #', (r) => r.number], ['Minutes/Ticket', (r) => r.minutes], ['# of Tickets', (r) => r.count],
            ['Comment', (r) => r.descr || '-'], ['Used', (r) => r.used], ['Active', (r) => r.active], ['Ready', (r) => r.ready],
          ]}
        />
      )}
      {shown >= 3 && <VoucherCheck key={`${zone.name}-${shown}`} zone={zone.name} expire={shown === 4} />}
    </>
  );
}

export function CaptivePortalStatusView(options: Options) {
  const query = useQuery({ queryKey: QUERY, queryFn: fetchPortalStatus, refetchInterval: 10_000 });
  return (
    <QueryBoundary query={query} companion>
      {(status) => <Status status={status} {...options} />}
    </QueryBoundary>
  );
}
