import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, FormControlLabel,
  MenuItem, Paper, TextField, Typography,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import RestoreIcon from '@mui/icons-material/SettingsBackupRestore';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import {
  BACKUP_AREAS, downloadConfigBackup, isMissingEndpoint, restoreConfig, type BackupOptions, type RestoreOutcome,
} from '@/api/modules/backup';

const DEFAULTS: BackupOptions = { area: '', passphrase: '', skip_packages: false, skip_rrd: true, ssh_keys: true, extra_data: false };

const OUTCOME: Record<RestoreOutcome, string> = {
  rebooting: 'Configuration restored. The firewall restarts in a few seconds; sign in again when it is back.',
  restored: 'The section is restored. The firewall may need a restart for it to take full effect.',
  unfinished: 'The firewall took the file but did not finish: its interfaces may not match this hardware. Check Interfaces and assign them before restarting.',
};

const OPTIONS: [key: 'skip_packages' | 'skip_rrd' | 'ssh_keys' | 'extra_data', label: string][] = [
  ['skip_packages', 'Leave out package settings'],
  ['skip_rrd', 'Leave out graph data'],
  ['ssh_keys', 'Include SSH host keys'],
  ['extra_data', 'Include extra data such as DHCP leases'],
];

function AreaSelect({ value, onChange }: { value: string; onChange: (area: string) => void }) {
  return (
    <TextField select label="Area" value={value} onChange={(e) => onChange(e.target.value)} sx={{ minWidth: 220 }} slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}>
      {BACKUP_AREAS.map(([id, label]) => <MenuItem key={id} value={id}>{label}</MenuItem>)}
    </TextField>
  );
}

function Failure({ error }: { error: unknown }) {
  if (isMissingEndpoint(error)) {
    return <Alert severity="warning">This firewall does not have the backup endpoints. Run the installer again, also after a pfSense upgrade.</Alert>;
  }
  return <MutationErrorAlert error={error as Error | null} />;
}

function save(filename: string, data: Uint8Array<ArrayBuffer>) {
  const url = URL.createObjectURL(new Blob([data], { type: 'application/xml' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function BackupTab() {
  const [options, setOptions] = useState(DEFAULTS);
  const [file, setFile] = useState<File | null>(null);
  const [passphrase, setPassphrase] = useState('');
  const [area, setArea] = useState('');
  const [confirming, setConfirming] = useState(false);

  const backup = useMutation({
    mutationFn: async () => {
      const { filename, data } = await downloadConfigBackup(options);
      save(filename, data);
    },
  });
  const restore = useMutation({ mutationFn: async (chosen: File) => restoreConfig(await chosen.text(), passphrase, area) });
  const change = (changes: Partial<BackupOptions>) => setOptions((o) => ({ ...o, ...changes }));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Paper sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Typography variant="h6">Download Backup</Typography>
        <Alert severity="warning">The file holds every password and key of this firewall. Encrypt it if it leaves your computer.</Alert>
        <Failure error={backup.error} />
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
          <AreaSelect value={options.area} onChange={(next) => change({ area: next })} />
          <TextField type="password" label="Encryption Password" autoComplete="new-password" value={options.passphrase} onChange={(e) => change({ passphrase: e.target.value })} helperText="Empty: not encrypted" sx={{ flex: 1, minWidth: 220 }} />
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2 }}>
          {OPTIONS.map(([key, label]) => (
            <FormControlLabel key={key} label={label} control={<Checkbox checked={options[key]} onChange={(e) => change({ [key]: e.target.checked })} />} />
          ))}
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button variant="contained" startIcon={<DownloadIcon />} onClick={() => backup.mutate()} disabled={backup.isPending}>
            {backup.isPending ? 'Preparing...' : 'Download'}
          </Button>
        </Box>
      </Paper>

      <Paper sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Typography variant="h6">Restore Backup</Typography>
        <Failure error={restore.error} />
        {restore.data && <Alert severity={restore.data === 'unfinished' ? 'warning' : 'success'}>{OUTCOME[restore.data]}</Alert>}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'flex-start' }}>
          <Button variant="outlined" component="label" sx={{ mt: 1 }}>
            {file ? file.name : 'Choose File'}
            <input hidden type="file" accept=".xml" aria-label="Backup file" onChange={(e) => { setFile(e.target.files?.[0] ?? null); restore.reset(); }} />
          </Button>
          <AreaSelect value={area} onChange={setArea} />
          <TextField type="password" label="Decryption Password" autoComplete="new-password" value={passphrase} onChange={(e) => setPassphrase(e.target.value)} helperText="Only for an encrypted file" sx={{ flex: 1, minWidth: 220 }} />
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button variant="contained" color="error" startIcon={<RestoreIcon />} onClick={() => setConfirming(true)} disabled={!file || restore.isPending}>
            {restore.isPending ? 'Restoring...' : 'Restore'}
          </Button>
        </Box>
      </Paper>

      <Dialog open={confirming} onClose={() => setConfirming(false)}>
        <DialogTitle>Restore Configuration</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {area
              ? `The ${BACKUP_AREAS.find(([id]) => id === area)?.[1]} settings are replaced with those in ${file?.name}.`
              : `The whole configuration is replaced with ${file?.name} and the firewall restarts. Addresses and passwords may change, which can lock you out.`}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirming(false)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={() => { setConfirming(false); if (file) restore.mutate(file); }}>Restore</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
