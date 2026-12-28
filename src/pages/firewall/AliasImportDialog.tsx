import { useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField } from '@mui/material';
import { createAlias, firewallQueryKeys } from '@/api/modules/firewall';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { parseAliasImport, type ImportKind } from './aliasImport';
import { useFirewallWrite } from './useFirewallWrite';

/** Mount it per use. */
export function AliasImportDialog({ existing, onClose }: { existing: string[]; onClose: () => void }) {
  const [kind, setKind] = useState<ImportKind>('ip');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [text, setText] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const save = useFirewallWrite(firewallQueryKeys.aliases, createAlias, onClose);

  const submit = () => {
    const result = parseAliasImport(kind, name.trim(), description.trim(), text, existing);
    setErrors(result.errors);
    if (result.input) save.mutate(result.input);
  };

  return (
    <Dialog open onClose={save.isPending ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Import alias</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <MutationErrorAlert error={save.error} />
          {errors.length > 0 && <Alert severity="error">{errors.slice(0, 5).map((e, i) => <div key={i}>{e}</div>)}</Alert>}
          <TextField select label="Kind" value={kind} onChange={(e) => setKind(e.target.value as ImportKind)}>
            <MenuItem value="ip">Addresses and networks</MenuItem>
            <MenuItem value="port">Ports</MenuItem>
          </TextField>
          <TextField label="Alias name" value={name} onChange={(e) => setName(e.target.value)} required />
          <TextField label="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
          <TextField
            label="Entries to import"
            value={text}
            onChange={(e) => setText(e.target.value)}
            required
            multiline
            rows={8}
            helperText={
              kind === 'ip'
                ? 'One per line: address, network, range or host name, then an optional description.'
                : 'One per line: port or from:to range, then an optional description.'
            }
            slotProps={{ input: { sx: { fontFamily: 'monospace', fontSize: '0.8rem' } } }}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={save.isPending}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={!name.trim() || !text.trim() || save.isPending}>
          {save.isPending ? 'Importing...' : 'Import'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
