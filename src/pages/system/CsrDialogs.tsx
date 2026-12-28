import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, TextField,
} from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { createCertificateSigningRequest, systemQueryKeys } from '@/api/modules/system';
import { EMPTY_CSR, checkCsr, toCsrInput } from './csrForm';
import { KeyFields, PlaceFields, SubjectField } from './KeyFields';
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

  const change = (patch: Partial<CsrForm>) => setForm((f) => ({ ...f, ...patch }));
  const fields = { form, onChange: change, errors: submitted ? errors : {} };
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
          <SubjectField {...fields} name="descr" label="Name" help="How it is listed on this firewall" />
          <SubjectField {...fields} name="dn_commonname" label="Common Name" help="e.g. firewall.example.com" />
          <SubjectField {...fields} name="dns" label="DNS Names" help="Separate with commas. Repeat the common name here: most clients only check these names" />
          <SubjectField {...fields} name="ips" label="IP Addresses" help="Separate with commas" />
          <TextField select label="Certificate Type" value={form.type} onChange={(e) => change({ type: e.target.value as CsrForm['type'] })}>
            <MenuItem value="server">Server</MenuItem>
            <MenuItem value="user">User</MenuItem>
          </TextField>
          <KeyFields form={form} onChange={change} />
          <PlaceFields {...fields} />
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
