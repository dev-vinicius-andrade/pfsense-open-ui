import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert, Box, Button, Checkbox, FormControlLabel, IconButton, MenuItem, Paper, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import DownloadIcon from '@mui/icons-material/Download';
import RestoreIcon from '@mui/icons-material/SettingsBackupRestore';
import ViewIcon from '@mui/icons-material/Description';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import {
  backupNow, changeDeviceKey, deleteAcbBackup, downloadAcbBackup, getAcbSettings, getDeviceKey, listAcbBackups,
  restoreAcbBackup, saveAcbSettings, viewAcbBackup, type AcbEntry, type AcbSettings, type AcbSettingsInput,
} from '@/api/modules/recovery';
import { RecoveryFailure, TextDialog } from './recoveryCommon';
import { saveFile } from './recoveryFiles';

const KEY = ['system', 'auto-config-backup'] as const;

const SCHEDULE: [key: 'minute' | 'hour' | 'day' | 'month' | 'dow', label: string][] = [
  ['minute', 'Minute'], ['hour', 'Hour'], ['day', 'Day of month'], ['month', 'Month'], ['dow', 'Day of week'],
];

const paper = { p: 3, display: 'flex', flexDirection: 'column', gap: 2 } as const;
const row = { display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'flex-start' } as const;

function SettingsForm({ stored, onSaved }: { stored: AcbSettings; onSaved: () => void }) {
  const { has_password, ...fields } = stored;
  const [values, setValues] = useState<AcbSettingsInput>({ ...fields, encryption_password: '' });
  const [confirmation, setConfirmation] = useState('');
  const change = (changes: Partial<AcbSettingsInput>) => setValues((v) => ({ ...v, ...changes }));
  const password = values.encryption_password;
  const short = password !== '' && password.length < 8;
  const mismatch = password !== confirmation;
  const save = useMutation({
    mutationFn: () => saveAcbSettings(values),
    onSuccess: () => {
      change({ encryption_password: '' });
      setConfirmation('');
      onSaved();
    },
  });

  return (
    <Paper sx={paper}>
      <Typography variant="h6">Auto Config Backup</Typography>
      <Alert severity="info">Backups are encrypted with the password below and uploaded to Netgate servers. Keep the password and the device key: without them a backup cannot be used.</Alert>
      <RecoveryFailure error={save.error} />
      {save.isSuccess && <Alert severity="success">Settings saved.</Alert>}
      <FormControlLabel label="Enable automatic configuration backups" control={<Checkbox checked={values.enable} onChange={(e) => change({ enable: e.target.checked })} />} />
      <TextField select label="Backup Frequency" value={values.frequency} onChange={(e) => change({ frequency: e.target.value as AcbSettings['frequency'] })}>
        <MenuItem value="every">On every configuration change</MenuItem>
        <MenuItem value="cron">On a regular schedule</MenuItem>
      </TextField>
      {values.frequency === 'cron' && (
        <Box sx={row}>
          {SCHEDULE.map(([key, label]) => (
            <TextField key={key} label={label} value={values[key]} onChange={(e) => change({ [key]: e.target.value })} sx={{ width: 130 }} />
          ))}
        </Box>
      )}
      <Box sx={row}>
        <TextField
          type="password" label="Encryption Password" autoComplete="new-password" value={password} sx={{ flex: 1, minWidth: 220 }}
          onChange={(e) => change({ encryption_password: e.target.value })} error={short}
          helperText={has_password ? 'Empty: keep the stored password' : 'At least 8 characters'}
        />
        <TextField
          type="password" label="Confirm Encryption Password" autoComplete="new-password" value={confirmation} sx={{ flex: 1, minWidth: 220 }}
          onChange={(e) => setConfirmation(e.target.value)} error={mismatch}
          helperText={mismatch ? 'The passwords do not match' : ' '}
        />
      </Box>
      <TextField label="Hint/Identifier" value={values.hint} onChange={(e) => change({ hint: e.target.value })} helperText="Stored in plain text with each backup" />
      <TextField label="Manual Backup Limit" value={values.numman} onChange={(e) => change({ numman: e.target.value.replace(/\D/g, '') })} helperText="Manual backups kept on the server, up to 50" />
      <FormControlLabel label="List the newest backups first" control={<Checkbox checked={values.newest_first} onChange={(e) => change({ newest_first: e.target.checked })} />} />
      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button variant="contained" onClick={() => save.mutate()} disabled={save.isPending || short || mismatch || (!has_password && !password)}>
          Save
        </Button>
      </Box>
    </Paper>
  );
}

function BackupNow({ enabled, onQueued }: { enabled: boolean; onQueued: () => void }) {
  const [reason, setReason] = useState('');
  const now = useMutation({ mutationFn: () => backupNow(reason), onSuccess: () => { setReason(''); onQueued(); } });
  return (
    <Paper sx={paper}>
      <Typography variant="h6">Backup Now</Typography>
      {!enabled && <Alert severity="info">Auto Config Backup is disabled, so manual backups are not possible.</Alert>}
      <RecoveryFailure error={now.error} />
      {now.isSuccess && <Alert severity="success">Backup queued. It is uploaded within a few minutes.</Alert>}
      <Box sx={row}>
        <TextField label="Revision Reason" value={reason} onChange={(e) => setReason(e.target.value)} sx={{ flex: 1, minWidth: 220 }} slotProps={{ htmlInput: { maxLength: 900 } }} />
        <Button variant="outlined" sx={{ mt: 1 }} onClick={() => now.mutate()} disabled={!enabled || !reason || now.isPending}>Backup</Button>
      </Box>
    </Paper>
  );
}

function DeviceKey() {
  const [entered, setEntered] = useState('');
  const [confirming, setConfirming] = useState(false);
  const show = useMutation({ mutationFn: getDeviceKey });
  const replace = useMutation({
    mutationFn: () => changeDeviceKey(entered),
    onSuccess: () => { setEntered(''); show.mutate(); },
  });
  return (
    <Paper sx={paper}>
      <Typography variant="h6">Device Key</Typography>
      <RecoveryFailure error={show.error ?? replace.error} />
      <Box sx={row}>
        {show.data
          ? <Box component="code" sx={{ overflowWrap: 'anywhere' }}>{show.data.device_key}</Box>
          : <Button variant="outlined" onClick={() => show.mutate()} disabled={show.isPending}>Show Device Key</Button>}
      </Box>
      <Box sx={row}>
        <TextField label="New Device Key" value={entered} onChange={(e) => setEntered(e.target.value.trim())} helperText="64 hexadecimal characters, empty: generate one" sx={{ flex: 1, minWidth: 220 }} />
        <Button variant="outlined" color="warning" sx={{ mt: 1 }} onClick={() => setConfirming(true)} disabled={replace.isPending || (entered !== '' && !/^[0-9a-f]{64}$/i.test(entered))}>
          Change Key
        </Button>
      </Box>
      <ConfirmDialog
        open={confirming} destructive title="Change Device Key" confirmLabel="Change"
        message="Backups made with the current key are no longer listed for this firewall. Keep a copy of the current key to reach them."
        onConfirm={() => { setConfirming(false); replace.mutate(); }}
        onCancel={() => setConfirming(false)}
      />
    </Paper>
  );
}

function Backups() {
  const queryClient = useQueryClient();
  const [typedKey, setTypedKey] = useState('');
  const [deviceKey, setDeviceKey] = useState('');
  const list = useQuery({ queryKey: [...KEY, 'list', deviceKey], queryFn: () => listAcbBackups(deviceKey), retry: false });
  const [shown, setShown] = useState<{ title: string; text: string } | null>(null);
  const [pending, setPending] = useState<{ action: 'restore' | 'delete'; entry: AcbEntry } | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: [...KEY, 'list'] });

  const view = useMutation({
    mutationFn: (e: AcbEntry) => viewAcbBackup(e.revision, deviceKey),
    onSuccess: ({ content }, e) => setShown({ title: `Backup of ${e.time}`, text: content }),
  });
  const download = useMutation({ mutationFn: async (e: AcbEntry) => saveFile(await downloadAcbBackup(e.revision, deviceKey)) });
  const restore = useMutation({ mutationFn: (e: AcbEntry) => restoreAcbBackup(e.revision, deviceKey) });
  const remove = useMutation({ mutationFn: (e: AcbEntry) => deleteAcbBackup(e.revision, deviceKey), onSuccess: refresh });
  const entries = list.data?.entries ?? [];

  return (
    <Paper sx={paper}>
      <Typography variant="h6">Restore from Auto Config Backup</Typography>
      <RecoveryFailure error={list.error ?? view.error ?? download.error ?? restore.error ?? remove.error} />
      {restore.isSuccess && <Alert severity="success">The configuration was restored. Restart the firewall to activate all changes.</Alert>}
      <Box sx={row}>
        <TextField label="Search another device key" value={typedKey} onChange={(e) => setTypedKey(e.target.value.trim())} helperText="Empty: this firewall" sx={{ flex: 1, minWidth: 220 }} />
        <Button variant="outlined" sx={{ mt: 1 }} onClick={() => { setDeviceKey(typedKey); void refresh(); }}>Search</Button>
      </Box>
      {!!list.data?.staged && <Alert severity="info">Staged backups waiting to upload: {list.data.staged}</Alert>}
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Date</TableCell>
              <TableCell>Configuration Change</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {entries.map((e) => (
              <TableRow key={e.revision}>
                <TableCell>{e.time}</TableCell>
                <TableCell>{e.reason}</TableCell>
                <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                  <Tooltip title="View"><IconButton aria-label={`View ${e.reason}`} onClick={() => view.mutate(e)}><ViewIcon fontSize="small" /></IconButton></Tooltip>
                  <Tooltip title="Download (includes secrets)"><IconButton aria-label={`Download ${e.reason}`} onClick={() => download.mutate(e)}><DownloadIcon fontSize="small" /></IconButton></Tooltip>
                  <Tooltip title="Restore"><IconButton aria-label={`Restore ${e.reason}`} onClick={() => setPending({ action: 'restore', entry: e })}><RestoreIcon fontSize="small" /></IconButton></Tooltip>
                  <Tooltip title="Delete"><IconButton aria-label={`Delete ${e.reason}`} onClick={() => setPending({ action: 'delete', entry: e })}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
                </TableCell>
              </TableRow>
            ))}
            {list.isSuccess && entries.length === 0 && (
              <TableRow><TableCell colSpan={3}>The AutoConfigBackup service has no backups for this device key.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      <TextDialog title={shown?.title ?? ''} text={shown?.text ?? null} onClose={() => setShown(null)} />
      <ConfirmDialog
        open={pending !== null}
        destructive
        title={pending?.action === 'restore' ? 'Restore Backup' : 'Delete Backup'}
        confirmLabel={pending?.action === 'restore' ? 'Restore' : 'Delete'}
        message={pending?.action === 'restore'
          ? `Replace the current configuration with the backup of ${pending.entry.time}? Addresses and passwords may change, which can lock you out.`
          : `Delete the backup of ${pending?.entry.time} from the server?`}
        onConfirm={() => {
          if (pending) (pending.action === 'restore' ? restore : remove).mutate(pending.entry);
          setPending(null);
        }}
        onCancel={() => setPending(null)}
      />
    </Paper>
  );
}

export interface AutoConfigBackupConfig {
  showSettings: boolean;
  showBackupNow: boolean;
  showDeviceKey: boolean;
  showBackups: boolean;
}

export function AutoConfigBackupTab({ config }: { config: AutoConfigBackupConfig }) {
  const queryClient = useQueryClient();
  const settings = useQuery({ queryKey: [...KEY, 'settings'], queryFn: getAcbSettings, retry: false });
  const refresh = () => queryClient.invalidateQueries({ queryKey: KEY });

  if (settings.error) return <RecoveryFailure error={settings.error} />;
  if (!settings.data) return <Typography>Loading...</Typography>;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {config.showSettings && <SettingsForm key={settings.dataUpdatedAt} stored={settings.data} onSaved={refresh} />}
      {config.showBackupNow && <BackupNow enabled={settings.data.enable} onQueued={refresh} />}
      {config.showDeviceKey && <DeviceKey />}
      {config.showBackups && (settings.data.has_password
        ? <Backups />
        : <Alert severity="info">Set an encryption password to list and restore backups.</Alert>)}
    </Box>
  );
}
