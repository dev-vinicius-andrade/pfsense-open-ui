import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, IconButton, Tooltip } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { readOpenUi, writeOpenUi, type FormValues, type IpsecKey } from '@/api/modules/openui';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { FormDialog } from '@/components/shared/FormDialog';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { PendingChangesBanner } from '@/components/shared/PendingChangesBanner';
import { QueryBoundary } from '@/components/shared/QueryBoundary';
import { SimpleTable } from '@/components/shared/SimpleTable';
import type { Field } from '@/components/shared/SpecForm';
import { useIpsecPending } from './useIpsecPending';

const KEY = ['vpn', 'ipsec', 'keys'];

const EMPTY = { ident: '', type: 'PSK', ident_type: 'none', pool_address: '', pool_netbits: '32', dns_address: '' };

export function IpsecKeysSection({ dense }: { dense?: boolean }) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: KEY, queryFn: () => readOpenUi<{ keys: IpsecKey[] }>('ipsec/keys') });
  const [editing, setEditing] = useState<Partial<IpsecKey> | null>(null);
  const [removing, setRemoving] = useState<IpsecKey | null>(null);
  const { markPending, banner } = useIpsecPending();
  const done = () => {
    void queryClient.invalidateQueries({ queryKey: KEY });
    markPending();
    setEditing(null);
    setRemoving(null);
  };
  const identify = (key: Partial<IpsecKey>) => (key.id === undefined ? {} : { id: key.id, previous_ident: key.ident });
  const save = useMutation({
    mutationFn: (values: FormValues) => writeOpenUi('ipsec/keys', { action: 'save', ...values, ...identify(editing ?? {}) }),
    onSuccess: done,
  });
  const remove = useMutation({
    mutationFn: (key: IpsecKey) => writeOpenUi('ipsec/keys', { action: 'delete', ...identify(key) }),
    onSuccess: done,
  });

  const isNew = editing?.id === undefined;
  const fields: Field[] = [
    { key: 'ident', label: 'Identifier', required: true, help: 'IP address, domain name, e-mail address, or any.' },
    { key: 'type', label: 'Secret type', type: 'select', options: [['PSK', 'PSK'], ['EAP', 'EAP']] },
    { key: 'psk', label: 'Pre-shared key', type: 'password', required: isNew, help: isNew ? undefined : 'Leave blank to keep the current key.' },
    { key: 'ident_type', label: 'Identifier type', type: 'select', options: [['none', 'Automatic based on content'], ['email', 'E-mail address'], ['fqdn', 'Fully qualified domain name'], ['userfqdn', 'User fully qualified domain name'], ['keyid', 'KeyID tag'], ['asn1dn', 'ASN.1 distinguished name']] },
    { key: 'pool_address', label: 'Virtual address pool' },
    { key: 'pool_netbits', label: 'Pool prefix length' },
    { key: 'dns_address', label: 'DNS server' },
  ];

  return (
    <>
      <PendingChangesBanner {...banner} />
      <Button size="small" variant="contained" startIcon={<AddIcon />} sx={{ mb: 1 }} disabled={!query.data} onClick={() => { save.reset(); setEditing({}); }}>
        Add key
      </Button>
      <MutationErrorAlert error={remove.error} sx={{ mb: 1 }} />
      <QueryBoundary query={query} companion>
        {({ keys }) => (
          <SimpleTable
            dense={dense}
            empty="No pre-shared keys configured."
            rows={keys}
            columns={[
              ['Identifier', (k) => k.ident],
              ['Type', (k) => k.type],
              ['Pool', (k) => (k.pool_address ? `${k.pool_address}/${k.pool_netbits}` : '-')],
              ['Actions', (k) => (
                <>
                  <Tooltip title="Edit"><IconButton size="small" onClick={() => { save.reset(); setEditing(k); }}><EditIcon fontSize="small" /></IconButton></Tooltip>
                  <Tooltip title="Delete"><IconButton size="small" color="error" onClick={() => setRemoving(k)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
                </>
              )],
            ]}
          />
        )}
      </QueryBoundary>
      {editing && (
        <FormDialog
          title={isNew ? 'Add pre-shared key' : 'Edit pre-shared key'}
          fields={fields}
          initial={{ ...Object.fromEntries(Object.entries(EMPTY).map(([k, v]) => [k, String(editing[k as keyof IpsecKey] ?? v)])), psk: '' }}
          error={save.error}
          saving={save.isPending}
          onSave={(values) => save.mutate(values)}
          onClose={() => setEditing(null)}
        />
      )}
      <ConfirmDialog
        open={removing !== null}
        title="Delete pre-shared key"
        message={`Delete the key for ${removing?.ident}?`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => removing && remove.mutate(removing)}
        onCancel={() => setRemoving(null)}
      />
    </>
  );
}
