import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Skeleton, Stack, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, TextField, Tooltip,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import {
  createApiKey, deleteApiKey, fetchApiKeys, systemSettingsKeys, type ApiKey, type NewApiKey, type Values,
} from '@/api/modules/systemSettings';
import { pick, secret, text, type Field } from './fields';
import { FieldGrid } from './FieldGrid';
import { Failure } from './Failure';

const FIELDS: Field[] = [
  text('descr', 'Description', { help: 'What the key is for. It cannot be changed later.' }),
  pick('hash_algo', 'Hash algorithm', [['sha256', 'SHA256'], ['sha384', 'SHA384'], ['sha512', 'SHA512']]),
  pick('length_bytes', 'Length (bytes)', [['16', '16'], ['24', '24'], ['32', '32'], ['64', '64']]),
  text('username', 'Your user name'),
  secret('password', 'Your password', { help: 'The API only issues keys against a password. A few wrong ones block your address.' }),
];

function CreateDialog({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const [values, setValues] = useState<Values>({ descr: '', hash_algo: 'sha256', length_bytes: '24', username: '', password: '' });
  const create = useMutation({
    mutationFn: () => createApiKey({ ...values, length_bytes: Number(values.length_bytes) } as unknown as NewApiKey),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: systemSettingsKeys.page('api-keys') }),
  });
  const key = create.data;

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <form onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
        <DialogTitle>{key ? 'Copy the key now' : 'New API key'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {key ? (
              <>
                <Alert severity="warning">The firewall only keeps a hash of it. It is not shown again.</Alert>
                <TextField label="API key" value={key} fullWidth slotProps={{ input: { readOnly: true } }} onFocus={(e) => e.target.select()} />
                <Alert severity="info">Keys only work when KeyAuth is enabled in System &gt; REST API &gt; Settings.</Alert>
              </>
            ) : (
              <FieldGrid fields={FIELDS} values={values} showHelp onChange={(name, value) => setValues((v) => ({ ...v, [name]: value }))} />
            )}
            <Failure error={create.error} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>{key ? 'Done' : 'Cancel'}</Button>
          {!key && (
            <Button type="submit" variant="contained" disabled={create.isPending || !values.username || !values.password}>Create key</Button>
          )}
        </DialogActions>
      </form>
    </Dialog>
  );
}

export function ApiKeysSection({ showAlgorithm = true }: { showAlgorithm?: boolean }) {
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [doomed, setDoomed] = useState<ApiKey | null>(null);
  const query = useQuery({ queryKey: systemSettingsKeys.page('api-keys'), queryFn: fetchApiKeys, retry: false });
  const remove = useMutation({
    mutationFn: (key: ApiKey) => deleteApiKey(key.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: systemSettingsKeys.page('api-keys') }),
    onSettled: () => setDoomed(null),
  });

  if (query.isLoading) return <Skeleton variant="rounded" height={120} />;
  if (query.isError) return <Failure error={query.error} />;
  const keys = query.data ?? [];

  return (
    <Stack spacing={2}>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreating(true)}>New key</Button>
      </Box>
      <Failure error={remove.error} />
      {!keys.length ? <EmptyState message="No API keys." /> : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Description</TableCell><TableCell>User</TableCell>
                {showAlgorithm && <TableCell>Algorithm</TableCell>}
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {keys.map((key) => (
                <TableRow key={key.id}>
                  <TableCell>{key.descr || '-'}</TableCell>
                  <TableCell>{key.username}</TableCell>
                  {showAlgorithm && <TableCell>{key.hash_algo}</TableCell>}
                  <TableCell align="right">
                    <Tooltip title="Revoke">
                      <IconButton size="small" color="error" aria-label={`Revoke ${key.descr || key.id}`} onClick={() => setDoomed(key)}><DeleteIcon fontSize="small" /></IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {creating && <CreateDialog onClose={() => setCreating(false)} />}
      <ConfirmDialog
        open={doomed !== null}
        title="Revoke API key"
        message={`Revoke "${doomed?.descr || doomed?.id}"? Whatever uses it can no longer reach the firewall.`}
        confirmLabel="Revoke"
        destructive
        onConfirm={() => { if (doomed) remove.mutate(doomed); }}
        onCancel={() => setDoomed(null)}
      />
    </Stack>
  );
}
