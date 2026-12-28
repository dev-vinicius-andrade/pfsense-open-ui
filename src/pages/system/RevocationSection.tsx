import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, Tooltip,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import BlockIcon from '@mui/icons-material/Block';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { EmptyState } from '@/components/shared/EmptyState';
import type { Certificate } from '@/api/modules/system';
import {
  REVOCATION_REASONS, createRevocationList, deleteRevocationList, revokeCertificate, unrevokeCertificate,
  type CertificateAuthority, type RevocationList,
} from '@/api/modules/certificates';
import { FormDialog, PemField, Section, SectionHeader } from './certificateCommon';
import { PlainField } from './KeyFields';
import { EditRevocationListDialog } from './CertificateEditDialogs';
import { useReloadCertificates } from './certificateFiles';

function CreateListDialog({ authorities, onClose }: { authorities: CertificateAuthority[]; onClose: () => void }) {
  const [descr, setDescr] = useState('');
  const [caref, setCaref] = useState(authorities[0]?.refid ?? '');
  const [method, setMethod] = useState<'internal' | 'existing'>('internal');
  const [lifetime, setLifetime] = useState('730');
  const [text, setText] = useState('');
  const days = Number(lifetime);
  const badLifetime = method === 'internal' && !(Number.isInteger(days) && days >= 1 && days <= 8381);
  return (
    <FormDialog
      title="Create Revocation List"
      submitLabel="Create"
      disabled={!descr.trim() || !caref || badLifetime || (method === 'existing' && !text.trim())}
      onSubmit={() => createRevocationList(method === 'internal'
        ? { descr: descr.trim(), caref, method, lifetime: days }
        : { descr: descr.trim(), caref, method, text })}
      onClose={onClose}
    >
      <PlainField label="Name" value={descr} onChange={(e) => setDescr(e.target.value)} required />
      <TextField select label="Certificate Authority" value={caref} onChange={(e) => setCaref(e.target.value)} required>
        {authorities.map((ca) => <MenuItem key={ca.refid} value={ca.refid}>{ca.descr}</MenuItem>)}
      </TextField>
      <TextField select label="Source" value={method} onChange={(e) => setMethod(e.target.value as 'internal' | 'existing')}>
        <MenuItem value="internal">Made on this firewall</MenuItem>
        <MenuItem value="existing">Import a list</MenuItem>
      </TextField>
      {method === 'internal' ? (
        <TextField label="Lifetime (days)" value={lifetime} onChange={(e) => setLifetime(e.target.value)} error={badLifetime} helperText={badLifetime ? 'A number of days from 1 to 8381' : undefined} />
      ) : (
        <PemField label="Revocation List (PEM)" value={text} onChange={setText} required placeholder="-----BEGIN X509 CRL-----" />
      )}
    </FormDialog>
  );
}

function RevokedDialog({ list, certificates, onClose }: { list: RevocationList; certificates: Certificate[]; onClose: () => void }) {
  const reload = useReloadCertificates();
  const [certref, setCertref] = useState('');
  const [reason, setReason] = useState(0);
  const revoked = list.cert ?? [];
  const revoke = useMutation({
    mutationFn: () => revokeCertificate(list.id, certref, reason),
    onSuccess: async () => { await reload(); setCertref(''); },
  });
  const restore = useMutation({
    mutationFn: (id: number) => unrevokeCertificate(list.id, id),
    onSettled: () => reload(),
  });
  const busy = revoke.isPending || restore.isPending;
  const nameOf = (ref?: string | null) => certificates.find((c) => c.refid === ref)?.descr;
  // Only what this list's authority signed, and not what is on the list already.
  const revocable = certificates.filter((c) => c.caref === list.caref && !revoked.some((r) => r.certref === c.refid));

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Revoked Certificates: {list.descr}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <MutationErrorAlert error={revoke.error ?? restore.error} />
          {revoked.length === 0 ? <EmptyState message="Nothing is revoked." /> : (
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Certificate</TableCell>
                  <TableCell>Reason</TableCell>
                  <TableCell>Revoked</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {revoked.map((entry) => {
                  const name = nameOf(entry.certref) ?? entry.serial ?? '-';
                  return (
                    <TableRow key={entry.id}>
                      <TableCell>{name}</TableCell>
                      <TableCell>{REVOCATION_REASONS.find((r) => r.value === entry.reason)?.label ?? 'Unspecified'}</TableCell>
                      <TableCell>{new Date(entry.revoke_time * 1000).toLocaleDateString()}</TableCell>
                      <TableCell align="right">
                        <Button size="small" disabled={busy} aria-label={`Restore ${name}`} onClick={() => restore.mutate(entry.id)}>Restore</Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <TextField select label="Certificate to Revoke" value={certref} onChange={(e) => setCertref(e.target.value)} sx={{ flex: 2, minWidth: 180 }} helperText={revocable.length === 0 ? 'This authority has nothing left to revoke.' : undefined}>
              {revocable.map((c) => <MenuItem key={c.refid} value={c.refid}>{c.descr}</MenuItem>)}
            </TextField>
            <TextField select label="Reason" value={reason} onChange={(e) => setReason(Number(e.target.value))} sx={{ flex: 1, minWidth: 140 }}>
              {REVOCATION_REASONS.map((r) => <MenuItem key={r.value} value={r.value}>{r.label}</MenuItem>)}
            </TextField>
            <Button variant="contained" color="error" disabled={!certref || busy} onClick={() => revoke.mutate()}>Revoke</Button>
          </Box>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}

export function RevocationSection({ lists, authorities, certificates, loading, failed }: {
  lists: RevocationList[]; authorities: CertificateAuthority[]; certificates: Certificate[]; loading: boolean; failed: boolean;
}) {
  const reload = useReloadCertificates();
  const [creating, setCreating] = useState(false);
  // By refid: ids are positions and the open list is read again after every change.
  const [opened, setOpened] = useState<string | null>(null);
  const [deleted, setDeleted] = useState<RevocationList | null>(null);
  const [edited, setEdited] = useState<RevocationList | null>(null);
  const deletion = useMutation({
    mutationFn: deleteRevocationList,
    onSettled: async () => { await reload(); setDeleted(null); },
  });
  const openedList = lists.find((l) => l.refid === opened);

  return (
    <Section>
      <SectionHeader title="Revocation Lists">
        <Button variant="outlined" startIcon={<AddIcon />} disabled={authorities.length === 0} onClick={() => setCreating(true)}>Create List</Button>
      </SectionHeader>
      <MutationErrorAlert error={deletion.error} sx={{ mb: 1 }} />
      {failed && <Alert severity="error">Failed to load revocation lists.</Alert>}
      {!loading && !failed && lists.length === 0 && <EmptyState message="No revocation lists." />}
      {lists.length > 0 && (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Authority</TableCell>
                <TableCell>Source</TableCell>
                <TableCell>Revoked</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {lists.map((list) => (
                <TableRow key={list.refid}>
                  <TableCell>{list.descr}</TableCell>
                  <TableCell>{authorities.find((ca) => ca.refid === list.caref)?.descr ?? '-'}</TableCell>
                  <TableCell>{list.method === 'internal' ? 'This firewall' : 'Imported'}</TableCell>
                  <TableCell>{list.method === 'internal' ? list.cert?.length ?? 0 : '-'}</TableCell>
                  <TableCell align="right">
                    {list.method === 'internal' && (
                      <Tooltip title="Revoked Certificates">
                        <IconButton size="small" aria-label={`Revoked certificates of ${list.descr}`} onClick={() => setOpened(list.refid)}>
                          <BlockIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                    <Tooltip title="Edit">
                      <IconButton size="small" aria-label={`Edit list ${list.descr}`} onClick={() => setEdited(list)}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <IconButton size="small" color="error" aria-label={`Delete list ${list.descr}`} onClick={() => setDeleted(list)}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {creating && <CreateListDialog authorities={authorities} onClose={() => setCreating(false)} />}
      {edited && <EditRevocationListDialog list={edited} onClose={() => setEdited(null)} />}
      {openedList && <RevokedDialog list={openedList} certificates={certificates} onClose={() => setOpened(null)} />}
      <ConfirmDialog
        open={deleted !== null}
        title="Delete Revocation List"
        message={`Delete "${deleted?.descr}"? This cannot be undone.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => { if (deleted && !deletion.isPending) deletion.mutate(deleted.id); }}
        onCancel={() => setDeleted(null)}
      />
    </Section>
  );
}
