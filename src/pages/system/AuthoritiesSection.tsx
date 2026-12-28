import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  Alert, Box, Button, IconButton, MenuItem, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Tooltip,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import AutorenewIcon from '@mui/icons-material/Autorenew';
import DeleteIcon from '@mui/icons-material/Delete';
import DownloadIcon from '@mui/icons-material/Download';
import EditIcon from '@mui/icons-material/Edit';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { EmptyState } from '@/components/shared/EmptyState';
import {
  deleteAuthority, generateAuthority, importAuthority, renewAuthority, type CertificateAuthority,
} from '@/api/modules/certificates';
import { EMPTY_KEY_FORM, checkAuthorityForm, toKeyAndSubject, type KeyForm } from './certificateForm';
import { EditAuthorityDialog } from './CertificateEditDialogs';
import { KeyFields, PlainField, PlaceFields, SubjectField } from './KeyFields';
import { Check, FormDialog, PemField, RenewDialog, Section, SectionHeader } from './certificateCommon';
import { fileName, saveFile, useReloadCertificates } from './certificateFiles';

function CreateAuthorityDialog({ authorities, onClose }: { authorities: CertificateAuthority[]; onClose: () => void }) {
  const [form, setForm] = useState<KeyForm>(EMPTY_KEY_FORM);
  const [parent, setParent] = useState('');
  const [trust, setTrust] = useState(false);
  const [randomserial, setRandomserial] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const change = (patch: Partial<KeyForm>) => setForm((f) => ({ ...f, ...patch }));
  const errors = submitted ? checkAuthorityForm(form) : {};
  const fields = { form, onChange: change, errors };
  const submit = () => {
    setSubmitted(true);
    if (Object.keys(checkAuthorityForm(form)).length > 0) return undefined;
    return generateAuthority({
      ...toKeyAndSubject(form), trust, randomserial, is_intermediate: parent !== '', caref: parent || undefined,
    });
  };
  return (
    <FormDialog title="Create Certificate Authority" submitLabel="Create" onSubmit={submit} onClose={onClose}>
      <SubjectField {...fields} name="descr" label="Name" help="How it is listed on this firewall" />
      <SubjectField {...fields} name="dn_commonname" label="Common Name" help="e.g. home-ca" />
      <TextField select label="Signed By" value={parent} onChange={(e) => setParent(e.target.value)} slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}>
        <MenuItem value="">Itself (root authority)</MenuItem>
        {authorities.map((ca) => <MenuItem key={ca.refid} value={ca.refid}>{ca.descr}</MenuItem>)}
      </TextField>
      <KeyFields form={form} onChange={change} />
      <TextField label="Lifetime (days)" value={form.lifetime} onChange={(e) => change({ lifetime: e.target.value })} error={!!errors.lifetime} helperText={errors.lifetime} />
      <Alert severity="info">A certificate authority needs all five fields below: the firewall's API fails when one is empty.</Alert>
      <PlaceFields {...fields} />
      <Box sx={{ display: 'flex', flexDirection: 'column' }}>
        <Check label="Trust it on this firewall" checked={trust} onChange={setTrust} />
        <Check label="Use random serial numbers for what it signs" checked={randomserial} onChange={setRandomserial} />
      </Box>
    </FormDialog>
  );
}

function ImportAuthorityDialog({ onClose }: { onClose: () => void }) {
  const [descr, setDescr] = useState('');
  const [crt, setCrt] = useState('');
  const [prv, setPrv] = useState('');
  const [trust, setTrust] = useState(false);
  return (
    <FormDialog
      title="Import Certificate Authority"
      submitLabel="Import"
      disabled={!descr.trim() || !crt.trim()}
      onSubmit={() => importAuthority({ descr: descr.trim(), crt, prv: prv.trim() ? prv : undefined, trust, randomserial: false })}
      onClose={onClose}
    >
      <PlainField label="Name" value={descr} onChange={(e) => setDescr(e.target.value)} required />
      <PemField label="Certificate (PEM)" value={crt} onChange={setCrt} required placeholder="-----BEGIN CERTIFICATE-----" />
      <PemField label="Private Key (PEM, needed to sign with it)" value={prv} onChange={setPrv} placeholder="-----BEGIN PRIVATE KEY-----" />
      <Check label="Trust it on this firewall" checked={trust} onChange={setTrust} />
    </FormDialog>
  );
}

export function AuthoritiesSection({ authorities, loading, failed }: {
  authorities: CertificateAuthority[]; loading: boolean; failed: boolean;
}) {
  const reload = useReloadCertificates();
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [renewed, setRenewed] = useState<CertificateAuthority | null>(null);
  const [deleted, setDeleted] = useState<CertificateAuthority | null>(null);
  const [edited, setEdited] = useState<CertificateAuthority | null>(null);
  const deletion = useMutation({
    mutationFn: deleteAuthority,
    // Ids are positions: keep the list out of reach until it is reloaded.
    onSettled: async () => {
      await reload();
      setDeleted(null);
    },
  });
  const nameOf = (refid?: string | null) => authorities.find((ca) => ca.refid === refid)?.descr ?? '-';

  return (
    <Section>
      <SectionHeader title="Certificate Authorities">
        <Button variant="outlined" startIcon={<UploadFileIcon />} onClick={() => setImporting(true)}>Import Authority</Button>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreating(true)}>Create Authority</Button>
      </SectionHeader>
      <MutationErrorAlert error={deletion.error} sx={{ mb: 1 }} />
      {failed && <Alert severity="error">Failed to load certificate authorities.</Alert>}
      {!loading && !failed && authorities.length === 0 && <EmptyState message="No certificate authorities." />}
      {authorities.length > 0 && (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Signed By</TableCell>
                <TableCell>Trusted Here</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {authorities.map((ca) => (
                <TableRow key={ca.refid}>
                  <TableCell>{ca.descr}</TableCell>
                  <TableCell>{ca.caref ? nameOf(ca.caref) : 'Itself'}</TableCell>
                  <TableCell>{ca.trust ? 'Yes' : 'No'}</TableCell>
                  <TableCell align="right">
                    <Tooltip title="Export Certificate">
                      <IconButton size="small" aria-label={`Export authority ${ca.descr}`} onClick={() => saveFile(ca.crt, fileName(ca.descr, 'crt'))}>
                        <DownloadIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Edit">
                      <IconButton size="small" aria-label={`Edit authority ${ca.descr}`} onClick={() => setEdited(ca)}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Renew">
                      <IconButton size="small" aria-label={`Renew authority ${ca.descr}`} onClick={() => setRenewed(ca)}>
                        <AutorenewIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <IconButton size="small" color="error" aria-label={`Delete authority ${ca.descr}`} onClick={() => setDeleted(ca)}>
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
      {creating && <CreateAuthorityDialog authorities={authorities} onClose={() => setCreating(false)} />}
      {importing && <ImportAuthorityDialog onClose={() => setImporting(false)} />}
      {edited && <EditAuthorityDialog authority={edited} onClose={() => setEdited(null)} />}
      {renewed && <RenewDialog name={renewed.descr} renew={(o) => renewAuthority(renewed.refid, o)} onClose={() => setRenewed(null)} />}
      <ConfirmDialog
        open={deleted !== null}
        title="Delete Certificate Authority"
        message={`Delete "${deleted?.descr}"? Its revocation lists are deleted with it. This cannot be undone.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => { if (deleted && !deletion.isPending) deletion.mutate(deleted.id); }}
        onCancel={() => setDeleted(null)}
      />
    </Section>
  );
}
