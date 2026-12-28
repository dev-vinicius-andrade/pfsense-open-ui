import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, IconButton, Tooltip, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { readOpenUi, writeOpenUi, type FormValues, type L2tpState } from '@/api/modules/openui';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { FormDialog } from '@/components/shared/FormDialog';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { QueryBoundary } from '@/components/shared/QueryBoundary';
import { SettingsForm } from '@/components/shared/SettingsForm';
import { SimpleTable } from '@/components/shared/SimpleTable';
import type { Field } from '@/components/shared/SpecForm';

const KEY = ['vpn', 'l2tp'];

type User = L2tpState['users'][number];

const server = (v: FormValues) => v.mode === 'server';
const radius = (v: FormValues) => server(v) && v.radiusenable === true;

function settingsFields({ interfaces, has_secret, has_radiussecret }: L2tpState): Field[] {
  const kept = (stored: boolean) => (stored ? 'Leave blank to keep the current one.' : undefined);
  const text = (key: string, label: string, help?: string): Field => ({ key, label, help, show: server });
  return [
    { key: 'mode', label: 'L2TP server', type: 'select', options: [['off', 'Disabled'], ['server', 'Enabled']] },
    { key: 'interface', label: 'Interface', type: 'select', options: interfaces.map((i) => [i.value, i.label]), show: server },
    text('localip', 'Server address', 'An address the firewall does not use.'),
    text('remoteip', 'Remote address range (first address)'),
    text('l2tp_subnet', 'Remote subnet prefix length'),
    text('n_l2tp_units', 'Number of L2TP users (1 to 255)'),
    { key: 'secret', label: 'Secret', type: 'password', help: kept(has_secret), show: server },
    { key: 'clear_secret', label: 'Remove the secret', type: 'check', show: (v) => server(v) && has_secret },
    { key: 'paporchap', label: 'Authentication type', type: 'select', options: [['chap', 'CHAP'], ['chap-msv2', 'MS-CHAPv2'], ['pap', 'PAP']], show: server },
    text('mtu', 'MTU', 'Blank: default.'),
    text('dns1', 'Primary DNS server'),
    text('dns2', 'Secondary DNS server'),
    { key: 'radiusenable', label: 'Use a RADIUS server for authentication', type: 'check', show: server },
    { key: 'radacct_enable', label: 'RADIUS accounting', type: 'check', show: radius },
    { key: 'radiusserver', label: 'RADIUS server', show: radius },
    { key: 'radiussecret', label: 'RADIUS shared secret', type: 'password', help: kept(has_radiussecret), show: radius },
    { key: 'radiusissueips', label: 'RADIUS issues the IP addresses', type: 'check', show: radius },
  ];
}

export function L2tpSection({ showUsers, dense }: { showUsers: boolean; dense?: boolean }) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: KEY, queryFn: () => readOpenUi<L2tpState>('l2tp') });
  const [editing, setEditing] = useState<Partial<User> | null>(null);
  const [removing, setRemoving] = useState<User | null>(null);
  const refresh = () => void queryClient.invalidateQueries({ queryKey: KEY });
  const done = () => { refresh(); setEditing(null); setRemoving(null); };
  const identify = (user: Partial<User>) => (user.id === undefined ? {} : { id: user.id, previous_name: user.name });
  const save = useMutation({
    mutationFn: (values: FormValues) => writeOpenUi('l2tp', { action: 'user_save', ...values, ...identify(editing ?? {}) }),
    onSuccess: done,
  });
  const remove = useMutation({
    mutationFn: (user: User) => writeOpenUi('l2tp', { action: 'user_delete', ...identify(user) }),
    onSuccess: done,
  });
  const isNew = editing?.id === undefined;

  return (
    <QueryBoundary query={query} companion>
      {(data) => (
        <>
          <Typography variant="h6">Configuration</Typography>
          <SettingsForm
            fields={settingsFields(data)}
            initial={{ ...data.settings, mode: data.settings.mode || 'off', secret: '', radiussecret: '', clear_secret: false }}
            save={(values) => writeOpenUi('l2tp', { action: 'settings', ...values })}
            onSaved={refresh}
          />
          {showUsers && (
            <>
              <Typography variant="h6" sx={{ mb: 1 }}>Users</Typography>
              <Button size="small" variant="contained" startIcon={<AddIcon />} sx={{ mb: 1 }} onClick={() => { save.reset(); setEditing({}); }}>
                Add user
              </Button>
              <MutationErrorAlert error={remove.error} sx={{ mb: 1 }} />
              <SimpleTable
                dense={dense}
                empty="No L2TP users."
                rows={data.users}
                columns={[
                  ['User name', (u) => u.name],
                  ['IP address', (u) => u.ip || '-'],
                  ['Actions', (u) => (
                    <>
                      <Tooltip title="Edit"><IconButton size="small" onClick={() => { save.reset(); setEditing(u); }}><EditIcon fontSize="small" /></IconButton></Tooltip>
                      <Tooltip title="Delete"><IconButton size="small" color="error" onClick={() => setRemoving(u)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
                    </>
                  )],
                ]}
              />
            </>
          )}
          {editing && (
            <FormDialog
              title={isNew ? 'Add L2TP user' : 'Edit L2TP user'}
              fields={[
                { key: 'name', label: 'User name', required: true },
                { key: 'password', label: 'Password', type: 'password', required: isNew, help: isNew ? undefined : 'Leave blank to keep the current one.' },
                { key: 'ip', label: 'IP address', help: 'Optional fixed address.' },
              ]}
              initial={{ name: editing.name ?? '', password: '', ip: editing.ip ?? '' }}
              error={save.error}
              saving={save.isPending}
              onSave={(values) => save.mutate(values)}
              onClose={() => setEditing(null)}
            />
          )}
          <ConfirmDialog
            open={removing !== null}
            title="Delete user"
            message={`Delete the L2TP user ${removing?.name}?`}
            confirmLabel="Delete"
            destructive
            onConfirm={() => removing && remove.mutate(removing)}
            onCancel={() => setRemoving(null)}
          />
        </>
      )}
    </QueryBoundary>
  );
}
