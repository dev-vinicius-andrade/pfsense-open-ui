import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert, Box, Button, IconButton, Paper, Skeleton, Tab, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, Tabs, Tooltip, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import BlockIcon from '@mui/icons-material/Block';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import ErrorIcon from '@mui/icons-material/Error';
import RefreshIcon from '@mui/icons-material/Refresh';
import { isMissingEndpoint } from '@/api/modules/backup';
import {
  changeDynamicDns, dynamicDnsQueryKey, fetchDynamicDns, type CheckIpService, type DynamicDnsChange,
  type DynamicDnsKind, type DynDnsClient, type Rfc2136Client,
} from '@/api/modules/dynamicDns';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { CheckIpDialog, ClientDialog, Rfc2136Dialog, type Editing } from './dynamicDns/dialogs';

interface Config {
  showInterface?: boolean;
  showCachedIp?: boolean;
  showDescription?: boolean;
  compactMode?: boolean;
}

type AnyRow = DynDnsClient | Rfc2136Client | CheckIpService;

const TABS: { kind: DynamicDnsKind; label: string; add: string }[] = [
  { kind: 'client', label: 'Dynamic DNS Clients', add: 'Add Client' },
  { kind: 'rfc2136', label: 'RFC 2136 Clients', add: 'Add RFC 2136 Client' },
  { kind: 'checkip', label: 'Check IP Services', add: 'Add Service' },
];

const rowName = (kind: DynamicDnsKind, row: AnyRow) =>
  kind === 'checkip' ? (row as CheckIpService).name : (row as DynDnsClient).host;

function CachedIp({ address, current, label }: { address: string | null; current: boolean | null; label?: string }) {
  if (!address) return <Typography variant="body2" color="text.secondary">{label ? `${label}: ` : ''}N/A</Typography>;
  const Icon = current ? CheckCircleIcon : ErrorIcon;
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: current ? 'success.main' : 'error.main' }}>
      <Icon fontSize="small" titleAccess={current ? 'Up to date' : 'Out of date'} />
      <Typography variant="body2">{label ? `${label}: ` : ''}{address}</Typography>
    </Box>
  );
}

interface Column<Row> {
  label: string;
  cell: (row: Row) => ReactNode;
  hidden?: boolean;
}

export function DynamicDnsTab({ config = {} }: { config?: Config }) {
  const { showInterface = true, showCachedIp = true, showDescription = true, compactMode = false } = config;
  const queryClient = useQueryClient();
  const [kind, setKind] = useState<DynamicDnsKind>('client');
  const [editing, setEditing] = useState<Editing<AnyRow> | null>(null);
  const [deleting, setDeleting] = useState<AnyRow | null>(null);

  const query = useQuery({
    queryKey: dynamicDnsQueryKey,
    queryFn: fetchDynamicDns,
    retry: (count, error) => !isMissingEndpoint(error) && count < 2,
  });
  // Every change answers with the new state.
  const store = (state: Awaited<ReturnType<typeof changeDynamicDns>>) => queryClient.setQueryData(dynamicDnsQueryKey, state);
  const save = useMutation({
    mutationFn: changeDynamicDns,
    onSuccess: (state) => { store(state); setEditing(null); },
  });
  const act = useMutation({ mutationFn: changeDynamicDns, onSuccess: store });

  if (query.isLoading) return <Paper sx={{ p: 3 }}><Skeleton height={200} /></Paper>;
  if (query.isError && isMissingEndpoint(query.error)) {
    return (
      <Paper sx={{ p: 3 }}>
        <Alert severity="warning">
          This firewall lacks the endpoint for Dynamic DNS. Run the pfsense-open-ui installer on it again (a pfSense
          upgrade removes the endpoints).
        </Alert>
      </Paper>
    );
  }
  if (!query.data) {
    return (
      <Paper sx={{ p: 4, textAlign: 'center' }}>
        <Typography color="error" sx={{ mb: 2 }}>Failed to load the Dynamic DNS clients.</Typography>
        <Button variant="outlined" onClick={() => void query.refetch()}>Retry</Button>
      </Paper>
    );
  }

  const state = query.data;
  const tab = TABS.find((t) => t.kind === kind)!;
  const label = (list: { value: string; label: string }[], value: string) => list.find((c) => c.value === value)?.label ?? value;
  const change = (action: DynamicDnsChange['action'], row: AnyRow) =>
    act.mutate({ kind, action, index: row.index, expect: rowName(kind, row) });
  const open = (next: Editing<AnyRow>) => { save.reset(); setEditing(next); };
  const onSave = (entry: Record<string, unknown>, force: boolean) => {
    const current = editing?.copy ? undefined : editing?.row;
    save.mutate({
      kind,
      action: 'save',
      index: current?.index ?? -1,
      expect: current ? rowName(kind, current) : '',
      entry: force ? { ...entry, force: true } : entry,
    });
  };

  const actions = (row: AnyRow) => {
    const name = (row as DynDnsClient).hostname || rowName(kind, row);
    const builtin = (row as CheckIpService).is_default === true;
    const button = (title: string, icon: ReactNode, onClick: () => void, disabled = false) => (
      <Tooltip title={title}>
        <span>
          <IconButton size="small" aria-label={`${title} ${name}`} onClick={onClick} disabled={disabled || act.isPending}>
            {icon}
          </IconButton>
        </span>
      </Tooltip>
    );
    return (
      <Box sx={{ whiteSpace: 'nowrap', display: 'flex', justifyContent: 'flex-end' }}>
        {kind !== 'checkip' && button('Force update', <RefreshIcon fontSize="small" />, () => change('force', row), !row.enabled)}
        {!builtin && button('Edit', <EditIcon fontSize="small" />, () => open({ row }))}
        {button(
          row.enabled ? 'Disable' : 'Enable',
          row.enabled ? <BlockIcon fontSize="small" /> : <CheckCircleOutlineIcon fontSize="small" />,
          () => change('toggle', row),
        )}
        {kind !== 'checkip' && button('Copy', <ContentCopyIcon fontSize="small" />, () => open({ row, copy: true }))}
        {!builtin && button('Delete', <DeleteIcon fontSize="small" color="error" />, () => setDeleting(row))}
      </Box>
    );
  };

  function table<Row extends AnyRow>(rows: Row[], columns: Column<Row>[], empty: string) {
    if (rows.length === 0) return <EmptyState message={empty} />;
    const shown = columns.filter((c) => !c.hidden);
    return (
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              {shown.map((c) => <TableCell key={c.label}>{c.label}</TableCell>)}
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.index} sx={{ '& td:not(:last-of-type)': { opacity: row.enabled ? 1 : 0.5 } }}>
                {shown.map((c) => <TableCell key={c.label}>{c.cell(row)}</TableCell>)}
                <TableCell align="right">{actions(row)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    );
  }

  const dialog = editing && { state, saving: save.isPending, error: save.error, onClose: () => setEditing(null), onSave };

  return (
    <Paper sx={{ p: compactMode ? 2 : 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 1 }}>
        <Typography variant="h6">Dynamic DNS</Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button startIcon={<RefreshIcon />} onClick={() => void query.refetch()} disabled={query.isFetching}>Refresh Status</Button>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => open({})}>{tab.add}</Button>
        </Box>
      </Box>
      <Tabs value={kind} onChange={(_, next: DynamicDnsKind) => { act.reset(); setKind(next); }} variant="scrollable" sx={{ mb: 2 }}>
        {TABS.map((t) => <Tab key={t.kind} value={t.kind} label={t.label} />)}
      </Tabs>
      <MutationErrorAlert error={act.error} sx={{ mb: 2 }} />
      {act.isPending && <Alert severity="info" sx={{ mb: 2 }}>Waiting for the firewall...</Alert>}

      {kind === 'client' && table(state.clients, [
        { label: 'Interface', cell: (r) => label(state.interfaces, r.interface), hidden: !showInterface },
        { label: 'Service', cell: (r) => label(state.providers, r.type) },
        { label: 'Hostname', cell: (r) => r.hostname },
        { label: 'Cached IP', cell: (r) => <CachedIp address={r.cached_ip} current={r.up_to_date} />, hidden: !showCachedIp },
        { label: 'Description', cell: (r) => r.descr || '-', hidden: !showDescription },
      ], 'No Dynamic DNS clients configured.')}

      {kind === 'rfc2136' && table(state.rfc2136, [
        { label: 'Interface', cell: (r) => label(state.interfaces, r.interface), hidden: !showInterface },
        { label: 'Server', cell: (r) => r.server || '-' },
        { label: 'Hostname', cell: (r) => r.host },
        {
          label: 'Cached IP',
          cell: (r) => (
            <>
              <CachedIp label="IPv4" address={r.cached_ipv4} current={r.ipv4_current} />
              <CachedIp label="IPv6" address={r.cached_ipv6} current={r.ipv6_current} />
            </>
          ),
          hidden: !showCachedIp,
        },
        { label: 'Description', cell: (r) => r.descr || '-', hidden: !showDescription },
      ], 'No RFC 2136 clients configured.')}

      {kind === 'checkip' && (
        <>
          {table(state.checkip, [
            { label: 'Name', cell: (r) => r.name },
            { label: 'URL', cell: (r) => r.url },
            { label: 'Verify SSL/TLS', cell: (r) => (r.verifysslpeer ? 'Yes' : 'No') },
            { label: 'Description', cell: (r) => r.descr || '-', hidden: !showDescription },
          ], 'No check IP services.')}
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            The first enabled service in the list is used to find the public address.
          </Typography>
        </>
      )}

      {dialog && kind === 'client' && <ClientDialog {...dialog} editing={editing as Editing<DynDnsClient>} />}
      {dialog && kind === 'rfc2136' && <Rfc2136Dialog {...dialog} editing={editing as Editing<Rfc2136Client>} />}
      {dialog && kind === 'checkip' && <CheckIpDialog {...dialog} editing={editing as Editing<CheckIpService>} />}

      <ConfirmDialog
        open={deleting !== null}
        title="Delete"
        message={`Delete "${deleting ? (deleting as DynDnsClient).hostname || rowName(kind, deleting) : ''}"?`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => { if (deleting) change('delete', deleting); setDeleting(null); }}
        onCancel={() => setDeleting(null)}
      />
    </Paper>
  );
}
