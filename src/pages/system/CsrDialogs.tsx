import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, TextField,
} from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { createCertificateSigningRequest, systemQueryKeys } from '@/api/modules/system';
import { CURVES, DIGESTS, EMPTY_CSR, KEY_LENGTHS, checkCsr, toCsrInput } from './csrForm';
import type { CsrForm } from './csrForm';

/** The request itself, to be handed to a certificate authority. */
function CsrText({ csr }: { csr: string }) {
  const field = useRef<HTMLTextAreaElement>(null);
  const [copied, setCopied] = useState<boolean | null>(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(csr);
      setCopied(true);
    } catch {
      // No clipboard without HTTPS or permission: leave the text selected.
      field.current?.focus();
      field.current?.select();
      setCopied(false);
    }
  };

  return (
    <>
      <TextField
        label="Certificate Signing Request (PEM)"
        value={csr}
        fullWidth
        multiline
        maxRows={14}
        inputRef={field}
        slotProps={{ input: { readOnly: true, sx: { fontFamily: 'monospace', fontSize: '0.8rem' } } }}
      />
      <Box>
        <Button startIcon={<ContentCopyIcon />} onClick={() => void copy()}>{copied ? 'Copied' : 'Copy Request'}</Button>
      </Box>
      {copied === false && <Alert severity="info">The browser does not allow copying here. The text is selected: copy it with the keyboard.</Alert>}
    </>
  );
}

/** Shows the request of an entry that waits for its certificate. */
export function ViewCsrDialog({ name, csr, onClose }: { name: string; csr: string; onClose: () => void }) {
  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Signing Request: {name}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <CsrText csr={csr} />
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}

/** Asks for the names, lets the firewall make the key pair and the request, then shows the request. Mount it per use. */
export function CreateCsrDialog({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<CsrForm>(EMPTY_CSR);
  const [submitted, setSubmitted] = useState(false);
  const errors = checkCsr(form);

  const mutation = useMutation({
    mutationFn: createCertificateSigningRequest,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: systemQueryKeys.certificates }),
  });

  const set = <K extends keyof CsrForm>(key: K, value: CsrForm[K]) => setForm((f) => ({ ...f, [key]: value }));
  const text = (key: 'descr' | 'dn_commonname' | 'dns' | 'ips' | 'dn_country' | 'dn_state' | 'dn_city' | 'dn_organization' | 'dn_organizationalunit', label: string, help?: string) => {
    const error = submitted ? errors[key] : undefined;
    return (
      <TextField label={label} value={form[key]} onChange={(e) => set(key, e.target.value)} error={!!error} helperText={error ?? help} fullWidth />
    );
  };
  const create = () => {
    setSubmitted(true);
    if (Object.keys(errors).length === 0) mutation.mutate(toCsrInput(form));
  };

  if (mutation.isSuccess) {
    return (
      <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
        <DialogTitle>Signing Request Created</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            <Alert severity="success">
              Send this request to your certificate authority. The private key was made on the firewall and stays there.
            </Alert>
            {mutation.data
              ? <CsrText csr={mutation.data} />
              : <Alert severity="warning">The firewall did not return the request. Open it from the list of certificates.</Alert>}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Close</Button>
        </DialogActions>
      </Dialog>
    );
  }

  return (
    <Dialog open onClose={mutation.isPending ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Create Certificate Signing Request</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <MutationErrorAlert error={mutation.error} />
          {text('descr', 'Name', 'How it is listed on this firewall')}
          {text('dn_commonname', 'Common Name', 'e.g. firewall.example.com')}
          {text('dns', 'DNS Names', 'Separate with commas. Repeat the common name here: most clients only check these names')}
          {text('ips', 'IP Addresses', 'Separate with commas')}
          <TextField select label="Certificate Type" value={form.type} onChange={(e) => set('type', e.target.value as CsrForm['type'])}>
            <MenuItem value="server">Server</MenuItem>
            <MenuItem value="user">User</MenuItem>
          </TextField>
          <Box sx={{ display: 'flex', gap: 2, '& > *': { flex: 1 } }}>
            <TextField select label="Key Type" value={form.keytype} onChange={(e) => set('keytype', e.target.value as CsrForm['keytype'])}>
              <MenuItem value="RSA">RSA</MenuItem>
              <MenuItem value="ECDSA">ECDSA</MenuItem>
            </TextField>
            {form.keytype === 'RSA' ? (
              <TextField select label="Key Length" value={form.keylen} onChange={(e) => set('keylen', Number(e.target.value))}>
                {KEY_LENGTHS.map((n) => <MenuItem key={n} value={n}>{n}</MenuItem>)}
              </TextField>
            ) : (
              <TextField select label="Curve" value={form.ecname} onChange={(e) => set('ecname', e.target.value)}>
                {CURVES.map((c) => <MenuItem key={c.value} value={c.value}>{c.label}</MenuItem>)}
              </TextField>
            )}
            <TextField select label="Digest" value={form.digest_alg} onChange={(e) => set('digest_alg', e.target.value)}>
              {DIGESTS.map((d) => <MenuItem key={d} value={d}>{d}</MenuItem>)}
            </TextField>
          </Box>
          {text('dn_organization', 'Organization')}
          {text('dn_organizationalunit', 'Organizational Unit')}
          {text('dn_city', 'City')}
          {text('dn_state', 'State or Province')}
          {text('dn_country', 'Country Code', 'Two letters, such as US')}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={mutation.isPending}>Cancel</Button>
        <Button variant="contained" onClick={create} disabled={mutation.isPending}>
          {mutation.isPending ? 'Creating...' : 'Create'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
