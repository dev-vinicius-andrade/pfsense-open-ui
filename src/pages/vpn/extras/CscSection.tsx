import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, IconButton, Tooltip } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { fetchOpenVpnServers, vpnQueryKeys } from '@/api/modules/vpn';
import { deleteCso, fetchCsos, saveCso, type OpenVpnCso } from '@/api/modules/vpnStatus';
import type { FormValues } from '@/api/modules/openui';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { FormDialog } from '@/components/shared/FormDialog';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { QueryBoundary } from '@/components/shared/QueryBoundary';
import { SimpleTable } from '@/components/shared/SimpleTable';
import type { Field } from '@/components/shared/SpecForm';

const KEY = ['vpn', 'openvpn', 'csos'];

const FLAGS = ['disable', 'block', 'gwredir', 'push_reset', 'netbios_enable'];
const LISTS = ['local_network', 'local_networkv6', 'remote_network', 'remote_networkv6', 'custom_options'];
const TEXTS = ['common_name', 'description', 'tunnel_network', 'tunnel_networkv6', 'dns_domain', 'dns_server1', 'dns_server2',
  'dns_server3', 'dns_server4', 'ntp_server1', 'ntp_server2'];
const NETBIOS = ['netbios_scope', 'wins_server1', 'wins_server2'];

const REMOVE_OPTIONS = ['route', 'iroute', 'redirect_gateway', 'inactive', 'ping', 'ping_action', 'dnsdomain', 'dnsservers',
  'blockoutsidedns', 'ntpservers', 'netbios_ntype', 'netbios_scope', 'wins']
  .map((o): [string, string] => [`remove_${o}`, o.replace(/_/g, ' ')]);

const netbios = (v: FormValues) => v.netbios_enable === true;

function fields(servers: [string, string][]): Field[] {
  return [
    { key: 'common_name', label: 'Common name', required: true, help: 'Certificate common name or user name of the client.' },
    { key: 'description', label: 'Description' },
    { key: 'disable', label: 'Disable this override', type: 'check' },
    { key: 'block', label: 'Block this client from connecting', type: 'check' },
    { key: 'server_list', label: 'Servers', type: 'multi', options: servers, help: 'None selected: all servers.' },
    { key: 'tunnel_network', label: 'IPv4 tunnel network' },
    { key: 'tunnel_networkv6', label: 'IPv6 tunnel network' },
    { key: 'local_network', label: 'IPv4 local networks', type: 'lines', help: 'One subnet per line.' },
    { key: 'local_networkv6', label: 'IPv6 local networks', type: 'lines' },
    { key: 'remote_network', label: 'IPv4 remote networks', type: 'lines' },
    { key: 'remote_networkv6', label: 'IPv6 remote networks', type: 'lines' },
    { key: 'gwredir', label: 'Redirect the client gateway', type: 'check' },
    { key: 'push_reset', label: 'Reset all options pushed by the server', type: 'check' },
    { key: 'remove_options', label: 'Remove server options', type: 'multi', options: REMOVE_OPTIONS, show: (v) => v.push_reset !== true },
    { key: 'dns_domain', label: 'DNS domain' },
    ...[1, 2, 3, 4].map((n): Field => ({ key: `dns_server${n}`, label: `DNS server ${n}` })),
    { key: 'ntp_server1', label: 'NTP server 1' },
    { key: 'ntp_server2', label: 'NTP server 2' },
    { key: 'netbios_enable', label: 'Enable NetBIOS over TCP/IP', type: 'check' },
    { key: 'netbios_ntype', label: 'NetBIOS node type', type: 'select', show: netbios, options: [['0', 'none'], ['1', 'b-node'], ['2', 'p-node'], ['4', 'm-node'], ['8', 'h-node']] },
    { key: 'netbios_scope', label: 'NetBIOS scope', show: netbios },
    { key: 'wins_server1', label: 'WINS server 1', show: netbios },
    { key: 'wins_server2', label: 'WINS server 2', show: netbios },
    { key: 'custom_options', label: 'Advanced options', type: 'lines', help: 'One OpenVPN option per line.' },
  ];
}

function toForm(cso: Partial<OpenVpnCso>): FormValues {
  const list = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);
  return {
    ...Object.fromEntries(TEXTS.concat(NETBIOS).map((k) => [k, String(cso[k] ?? '')])),
    ...Object.fromEntries(FLAGS.map((k) => [k, cso[k] === true])),
    ...Object.fromEntries(LISTS.map((k) => [k, list(cso[k]).join('\n')])),
    netbios_ntype: String(cso.netbios_ntype ?? 0),
    server_list: list(cso.server_list),
    remove_options: list(cso.remove_options),
  };
}

/** Fields the API only takes under a condition are left out when the condition does not hold. */
function toWire(values: FormValues): Record<string, unknown> {
  const wire: Record<string, unknown> = { server_list: values.server_list };
  for (const k of [...TEXTS, ...FLAGS]) wire[k] = values[k];
  for (const k of LISTS) wire[k] = String(values[k]).split('\n').map((line) => line.trim()).filter(Boolean);
  if (values.push_reset !== true) wire.remove_options = values.remove_options;
  if (netbios(values)) {
    wire.netbios_ntype = Number(values.netbios_ntype);
    for (const k of NETBIOS) wire[k] = values[k];
  }
  return wire;
}

export function CscSection({ dense }: { dense?: boolean }) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: KEY, queryFn: fetchCsos });
  const servers = useQuery({ queryKey: vpnQueryKeys.openvpnServers, queryFn: fetchOpenVpnServers });
  const [editing, setEditing] = useState<Partial<OpenVpnCso> | null>(null);
  const [removing, setRemoving] = useState<OpenVpnCso | null>(null);
  const done = () => {
    void queryClient.invalidateQueries({ queryKey: KEY });
    setEditing(null);
    setRemoving(null);
  };
  const save = useMutation({ mutationFn: (values: FormValues) => saveCso(editing?.id, toWire(values)), onSuccess: done });
  const remove = useMutation({ mutationFn: deleteCso, onSuccess: done });
  const serverOptions = (servers.data?.data ?? []).map((s): [string, string] => [`ovpns${s.vpnid}`, s.description || `Server ${s.vpnid}`]);

  return (
    <>
      <Button size="small" variant="contained" startIcon={<AddIcon />} sx={{ mb: 1 }} onClick={() => { save.reset(); setEditing({}); }}>
        Add override
      </Button>
      <MutationErrorAlert error={remove.error} sx={{ mb: 1 }} />
      <QueryBoundary query={query}>
        {(csos) => (
          <SimpleTable
            dense={dense}
            empty="No client-specific overrides configured."
            rows={csos}
            columns={[
              ['Common name', (c) => c.common_name],
              ['Description', (c) => String(c.description ?? '') || '-'],
              ['Tunnel network', (c) => String(c.tunnel_network ?? '') || '-'],
              ['State', (c) => (c.disable ? 'Disabled' : c.block ? 'Blocked' : 'Enabled')],
              ['Actions', (c) => (
                <>
                  <Tooltip title="Edit"><IconButton size="small" onClick={() => { save.reset(); setEditing(c); }}><EditIcon fontSize="small" /></IconButton></Tooltip>
                  <Tooltip title="Delete"><IconButton size="small" color="error" onClick={() => setRemoving(c)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
                </>
              )],
            ]}
          />
        )}
      </QueryBoundary>
      {editing && (
        <FormDialog
          title={editing.id === undefined ? 'Add client override' : 'Edit client override'}
          fields={fields(serverOptions)}
          initial={toForm(editing)}
          error={save.error}
          saving={save.isPending}
          onSave={(values) => save.mutate(values)}
          onClose={() => setEditing(null)}
        />
      )}
      <ConfirmDialog
        open={removing !== null}
        title="Delete override"
        message={`Delete the override for ${removing?.common_name}?`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => removing && remove.mutate(removing.id)}
        onCancel={() => setRemoving(null)}
      />
    </>
  );
}
