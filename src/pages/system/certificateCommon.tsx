import { useState, type ReactNode } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Paper, TextField, Typography,
} from '@mui/material';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import type { RenewOptions } from '@/api/modules/certificates';
import { useReloadCertificates } from './certificateFiles';

export function SectionHeader({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1 }}>
      <Typography variant="h6">{title}</Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>{children}</Box>
    </Box>
  );
}

export function Section({ children }: { children: ReactNode }) {
  return <Paper sx={{ p: 2, mb: 2 }}>{children}</Paper>;
}

export function PemField({ label, value, onChange, required, placeholder }: {
  label: string; value: string; onChange: (value: string) => void; required?: boolean; placeholder: string;
}) {
  return (
    <TextField
      label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      required={required}
      placeholder={placeholder}
      fullWidth
      multiline
      rows={4}
      slotProps={{ input: { sx: { fontFamily: 'monospace', fontSize: '0.8rem' } } }}
    />
  );
}

/** A dialog that saves once and closes when the lists are reloaded. Mount it per use. */
export function FormDialog({ title, submitLabel, onSubmit, onClose, disabled, children }: {
  title: string;
  submitLabel: string;
  /** Returns nothing when the form is not ready, after marking what is wrong. */
  onSubmit: () => Promise<unknown> | undefined;
  onClose: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  const reload = useReloadCertificates();
  const mutation = useMutation({
    mutationFn: (request: Promise<unknown>) => request,
    onSuccess: async () => {
      await reload();
      onClose();
    },
  });
  const submit = () => {
    const request = onSubmit();
    if (request) mutation.mutate(request);
  };
  return (
    <Dialog open onClose={mutation.isPending ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <MutationErrorAlert error={mutation.error} />
          {children}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={mutation.isPending}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={disabled || mutation.isPending}>
          {mutation.isPending ? 'Working...' : submitLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <FormControlLabel label={label} control={<Checkbox checked={checked} onChange={(e) => onChange(e.target.checked)} />} />;
}

export function RenewDialog({ name, renew, onClose }: {
  name: string; renew: (options: RenewOptions) => Promise<void>; onClose: () => void;
}) {
  const [options, setOptions] = useState<RenewOptions>({ reusekey: true, reuseserial: true, strictsecurity: false });
  const set = (patch: Partial<RenewOptions>) => setOptions((o) => ({ ...o, ...patch }));
  return (
    <FormDialog title={`Renew: ${name}`} submitLabel="Renew" onSubmit={() => renew(options)} onClose={onClose}>
      <Box sx={{ display: 'flex', flexDirection: 'column' }}>
        <Check label="Keep the private key" checked={options.reusekey} onChange={(reusekey) => set({ reusekey })} />
        <Check label="Keep the serial number" checked={options.reuseserial} onChange={(reuseserial) => set({ reuseserial })} />
        <Check label="Enforce current security rules (digest, key length, lifetime)" checked={options.strictsecurity} onChange={(strictsecurity) => set({ strictsecurity })} />
      </Box>
    </FormDialog>
  );
}
