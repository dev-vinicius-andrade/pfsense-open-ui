import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import type { Alias, AliasInput, AliasType } from '@/api/modules/firewall';

const TYPE_HELP: Record<AliasType, string> = {
  host: 'IP addresses or hostnames (FQDN)',
  network: 'CIDR networks, e.g. 10.0.0.0/8',
  port: 'Ports or ranges, e.g. 443 or 8000:8100',
};

const NAME_RE = /^[A-Za-z0-9_]+$/;

interface Props {
  open: boolean;
  alias: Alias | null;
  saving: boolean;
  error?: string;
  onClose: () => void;
  onSubmit: (input: AliasInput) => void;
}

export function AliasFormDialog({ open, alias, saving, error, onClose, onSubmit }: Props) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      {/* Keyed so each open starts from the alias being edited (or blank). */}
      {open && <AliasForm key={alias?.id ?? 'new'} alias={alias} saving={saving} error={error} onClose={onClose} onSubmit={onSubmit} />}
    </Dialog>
  );
}

function AliasForm({ alias, saving, error, onClose, onSubmit }: Omit<Props, 'open'>) {
  const [name, setName] = useState(alias?.name ?? '');
  const [type, setType] = useState<AliasType>(alias?.type ?? 'host');
  const [description, setDescription] = useState(alias?.description ?? '');
  const [entries, setEntries] = useState<Array<{ value: string; detail: string }>>(
    alias && alias.content.length > 0
      ? alias.content.map((value, i) => ({ value, detail: alias.details[i] ?? '' }))
      : [{ value: '', detail: '' }],
  );
  const [touched, setTouched] = useState(false);

  const nameError = !NAME_RE.test(name) ? 'Letters, numbers and underscores only' : undefined;
  const filled = entries.filter((e) => e.value.trim());
  const entriesError = filled.length === 0 ? 'Add at least one entry' : undefined;

  const setEntry = (i: number, patch: Partial<{ value: string; detail: string }>) =>
    setEntries((prev) => prev.map((e, idx) => (idx === i ? { ...e, ...patch } : e)));

  const submit = () => {
    setTouched(true);
    if (nameError || entriesError) return;
    onSubmit({
      name,
      type,
      description,
      content: entries.map((e) => e.value),
      details: entries.map((e) => e.detail),
    });
  };

  return (
    <>
      <DialogTitle>{alias ? `Edit alias ${alias.name}` : 'Add alias'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField
            label="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={touched && !!nameError}
            helperText={touched ? nameError : undefined}
            required
            fullWidth
            size="small"
          />
          <TextField
            select
            label="Type"
            value={type}
            onChange={(e) => setType(e.target.value as AliasType)}
            helperText={TYPE_HELP[type]}
            fullWidth
            size="small"
          >
            <MenuItem value="host">Host(s)</MenuItem>
            <MenuItem value="network">Network(s)</MenuItem>
            <MenuItem value="port">Port(s)</MenuItem>
          </TextField>
          <TextField
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            fullWidth
            size="small"
          />
          <Box>
            <Typography variant="subtitle2" sx={{ mb: 1 }}>
              Entries
            </Typography>
            <Stack spacing={1}>
              {entries.map((entry, i) => (
                <Stack key={i} direction="row" spacing={1} sx={{ alignItems: "center" }}>
                  <TextField
                    label="Value"
                    value={entry.value}
                    onChange={(e) => setEntry(i, { value: e.target.value })}
                    size="small"
                    sx={{ flex: 1 }}
                    error={touched && i === 0 && !!entriesError}
                  />
                  <TextField
                    label="Detail"
                    value={entry.detail}
                    onChange={(e) => setEntry(i, { detail: e.target.value })}
                    size="small"
                    sx={{ flex: 1 }}
                  />
                  <IconButton
                    aria-label={`Remove entry ${i + 1}`}
                    onClick={() => setEntries((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== i) : [{ value: '', detail: '' }]))}
                  >
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Stack>
              ))}
            </Stack>
            {touched && entriesError && (
              <Typography variant="caption" color="error">
                {entriesError}
              </Typography>
            )}
            <Box sx={{ mt: 1 }}>
              <Button size="small" startIcon={<AddIcon />} onClick={() => setEntries((prev) => [...prev, { value: '', detail: '' }])}>
                Add entry
              </Button>
            </Box>
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button variant="contained" onClick={submit} disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
      </DialogActions>
    </>
  );
}
