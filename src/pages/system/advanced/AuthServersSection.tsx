import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Skeleton, Stack, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Tooltip,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { certificateQueryKeys, fetchAuthorities } from '@/api/modules/certificates';
import {
  createAuthServer, deleteAuthServer, fetchAuthServers, systemSettingsKeys, updateAuthServer, type Values,
} from '@/api/modules/systemSettings';
import type { Option } from './fields';
import { AUTH_SERVER_DEFAULTS, authServerBody, authServerFields } from './authServerFields';
import { FieldGrid } from './FieldGrid';
import { Failure } from './Failure';
import { useInterfaceOptions } from './useInterfaceOptions';

/** What the dialog starts with: the stored server, with numbers as text and no secrets. */
function formValues(server: Values): Values {
  const filled = Object.fromEntries(
    Object.entries(AUTH_SERVER_DEFAULTS).map(([name, fallback]) => {
      const value = server[name] ?? fallback;
      return [name, typeof value === 'number' ? String(value) : value];
    }),
  );
  return { ...filled, refid: server.refid, ldap_bindpw: '', radius_secret: '' };
}

function ServerDialog({ server, showHelp, onClose }: { server: Values; showHelp: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const editing = Boolean(server.refid);
  const [values, setValues] = useState(server);
  const authorities = useQuery({ queryKey: certificateQueryKeys.authorities, queryFn: fetchAuthorities });
  const interfaces = useInterfaceOptions();
  const fields = authServerFields(
    (authorities.data ?? []).map((ca): Option => [ca.refid, ca.descr]), interfaces, editing,
  );

  const save = useMutation({
    mutationFn: () => {
      const body = authServerBody(fields, values);
      return editing ? updateAuthServer(String(server.refid), body) : createAuthServer(body);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: systemSettingsKeys.page('auth-servers') });
      onClose();
    },
  });

  return (
    <Dialog open onClose={onClose} maxWidth="md" fullWidth>
      <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <DialogTitle>{editing ? `Edit ${String(server.name)}` : 'Add authentication server'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {editing && (
              <Alert severity="warning">
                If users sign in to the web GUI or a VPN with this server, a wrong value here keeps them out. Keep a local
                administrator account that works.
              </Alert>
            )}
            <FieldGrid fields={fields} values={values} showHelp={showHelp} onChange={(name, value) => setValues((v) => ({ ...v, [name]: value }))} />
            <Failure error={save.error} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={save.isPending}>{save.isPending ? 'Saving...' : 'Save'}</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export function AuthServersSection({ showHelp, showHost = true }: { showHelp: boolean; showHost?: boolean }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Values | null>(null);
  const [doomed, setDoomed] = useState<Values | null>(null);
  const query = useQuery({ queryKey: systemSettingsKeys.page('auth-servers'), queryFn: fetchAuthServers, retry: false });
  const remove = useMutation({
    mutationFn: (server: Values) => deleteAuthServer(String(server.refid)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: systemSettingsKeys.page('auth-servers') }),
    onSettled: () => setDoomed(null),
  });

  if (query.isLoading) return <Skeleton variant="rounded" height={120} />;
  if (query.isError) return <Failure error={query.error} />;
  const servers = query.data ?? [];

  return (
    <Stack spacing={2}>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setEditing(AUTH_SERVER_DEFAULTS)}>Add server</Button>
      </Box>
      <Failure error={remove.error} />
      {!servers.length ? <EmptyState message="No LDAP or RADIUS servers. Users are checked against the local database." /> : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell><TableCell>Type</TableCell>
                {showHost && <TableCell>Host</TableCell>}
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {servers.map((server) => (
                <TableRow key={String(server.refid)}>
                  <TableCell>{String(server.name)}</TableCell>
                  <TableCell>{String(server.type).toUpperCase()}</TableCell>
                  {showHost && <TableCell>{String(server.host)}</TableCell>}
                  <TableCell align="right">
                    <Tooltip title="Edit">
                      <IconButton size="small" aria-label={`Edit ${String(server.name)}`} onClick={() => setEditing(formValues(server))}><EditIcon fontSize="small" /></IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <IconButton size="small" color="error" aria-label={`Delete ${String(server.name)}`} onClick={() => setDoomed(server)}><DeleteIcon fontSize="small" /></IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {editing && <ServerDialog server={editing} showHelp={showHelp} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={doomed !== null}
        title="Delete authentication server"
        message={`Delete "${String(doomed?.name)}"? Users who sign in through it, to the web GUI or a VPN, can no longer sign in. You could lock yourself out.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => { if (doomed) remove.mutate(doomed); }}
        onCancel={() => setDoomed(null)}
      />
    </Stack>
  );
}
