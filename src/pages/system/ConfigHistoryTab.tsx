import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert, Box, Button, IconButton, MenuItem, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TextField, Tooltip, Typography,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import DownloadIcon from '@mui/icons-material/Download';
import RevertIcon from '@mui/icons-material/SettingsBackupRestore';
import ViewIcon from '@mui/icons-material/Description';
import CompareIcon from '@mui/icons-material/Difference';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import {
  deleteRevision, diffRevisions, downloadRevision, getHistoryInfo, listRevisions, revertRevision, setRevisionCount,
  viewRevision, type HistoryInfo, type Revision,
} from '@/api/modules/recovery';
import { RecoveryFailure, TextDialog } from './recoveryCommon';
import { saveFile } from './recoveryFiles';

const KEY = ['system', 'config-history'] as const;

const when = (time: number) => (time ? new Date(time * 1000).toLocaleString() : 'Unknown');

function CountForm({ info, onSaved }: { info: HistoryInfo; onSaved: () => void }) {
  const [count, setCount] = useState(info.count);
  const save = useMutation({ mutationFn: () => setRevisionCount(count), onSuccess: onSaved });
  return (
    <>
      <RecoveryFailure error={save.error} />
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'flex-start' }}>
        <TextField
          label="Maximum Backups" value={count} onChange={(e) => setCount(e.target.value.replace(/\D/g, ''))}
          placeholder={String(info.default_count)} helperText={`Empty: default. Used space: ${info.used}`}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <Button variant="outlined" sx={{ mt: 1 }} onClick={() => save.mutate()} disabled={save.isPending}>Save</Button>
      </Box>
    </>
  );
}

export function ConfigHistoryTab({ config }: { config: { showVersion: boolean; showSize: boolean; showCount: boolean } }) {
  const queryClient = useQueryClient();
  // `info` first, as it removes deleted revisions from the list; without the companion endpoint the list still loads.
  const history = useQuery({
    queryKey: KEY,
    queryFn: async () => {
      let info: HistoryInfo | undefined;
      let infoError: unknown = null;
      try {
        info = await getHistoryInfo();
      } catch (error) {
        infoError = error;
      }
      return { info, infoError, revisions: await listRevisions() };
    },
  });
  const info = history.data?.info;
  const [older, setOlder] = useState('');
  const [newer, setNewer] = useState('current');
  const [shown, setShown] = useState<{ title: string; text: string } | null>(null);
  const [pending, setPending] = useState<{ action: 'revert' | 'delete'; revision: Revision } | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: KEY });

  const view = useMutation({
    mutationFn: (r: Revision) => viewRevision(r.time),
    onSuccess: ({ content }, r) => setShown({ title: `Configuration of ${when(r.time)}`, text: content }),
  });
  const compare = useMutation({
    mutationFn: () => diffRevisions(Number(older), newer),
    onSuccess: ({ diff }) => setShown({ title: 'Configuration Difference', text: diff || 'No differences.' }),
  });
  const download = useMutation({ mutationFn: async (r: Revision) => saveFile(await downloadRevision(r.time)) });
  const revert = useMutation({ mutationFn: (r: Revision) => revertRevision(r.time), onSuccess: refresh });
  const remove = useMutation({
    mutationFn: (r: Revision) => deleteRevision(r.time),
    onSuccess: async () => {
      setOlder('');
      setNewer('current');
      await refresh();
    },
  });

  const rows = history.data?.revisions ?? [];
  const options = rows.map((r) => <MenuItem key={r.time} value={String(r.time)}>{when(r.time)}</MenuItem>);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="h6">Configuration History</Typography>
      {[history.error, history.data?.infoError, view.error, compare.error, download.error, revert.error, remove.error]
        .filter(Boolean).slice(0, 1).map((error, i) => <RecoveryFailure key={i} error={error} />)}
      {revert.isSuccess && (
        <Alert severity="success">The configuration was reverted. Restart the firewall, or apply the affected features, to activate it.</Alert>
      )}
      {config.showCount && info && <CountForm key={info.count} info={info} onSaved={refresh} />}

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
        <TextField select label="Older" value={older} onChange={(e) => setOlder(e.target.value)} sx={{ minWidth: 220 }}>{options}</TextField>
        <TextField select label="Newer" value={newer} onChange={(e) => setNewer(e.target.value)} sx={{ minWidth: 220 }}>
          <MenuItem value="current">Current configuration</MenuItem>
          {options}
        </TextField>
        <Button variant="outlined" startIcon={<CompareIcon />} onClick={() => compare.mutate()} disabled={!older || older === newer || compare.isPending}>
          Compare
        </Button>
      </Box>

      <TableContainer component={Paper}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Date</TableCell>
              {config.showVersion && <TableCell>Version</TableCell>}
              {config.showSize && <TableCell>Size</TableCell>}
              <TableCell>Configuration Change</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.time}>
                <TableCell>{when(r.time)}</TableCell>
                {config.showVersion && <TableCell>{r.version}</TableCell>}
                {config.showSize && <TableCell>{(r.filesize / 1024).toFixed(0)} KiB</TableCell>}
                <TableCell>{r.description}</TableCell>
                <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                  <Tooltip title="View"><IconButton aria-label={`View ${r.description}`} onClick={() => view.mutate(r)}><ViewIcon fontSize="small" /></IconButton></Tooltip>
                  <Tooltip title="Download (includes secrets)"><IconButton aria-label={`Download ${r.description}`} onClick={() => download.mutate(r)}><DownloadIcon fontSize="small" /></IconButton></Tooltip>
                  <Tooltip title="Revert"><IconButton aria-label={`Revert to ${r.description}`} onClick={() => setPending({ action: 'revert', revision: r })}><RevertIcon fontSize="small" /></IconButton></Tooltip>
                  <Tooltip title="Delete"><IconButton aria-label={`Delete ${r.description}`} onClick={() => setPending({ action: 'delete', revision: r })}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
                </TableCell>
              </TableRow>
            ))}
            {history.isSuccess && rows.length === 0 && (
              <TableRow><TableCell colSpan={5}>No backups found.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <TextDialog title={shown?.title ?? ''} text={shown?.text ?? null} onClose={() => setShown(null)} />
      <ConfirmDialog
        open={pending !== null}
        title={pending?.action === 'revert' ? 'Revert Configuration' : 'Delete Revision'}
        message={pending?.action === 'revert'
          ? `Replace the current configuration with the one of ${when(pending.revision.time)}? Addresses and passwords may change, which can lock you out.`
          : `Delete the revision of ${when(pending?.revision.time ?? 0)}?`}
        onConfirm={() => {
          if (pending) (pending.action === 'revert' ? revert : remove).mutate(pending.revision);
          setPending(null);
        }}
        onCancel={() => setPending(null)}
        confirmLabel={pending?.action === 'revert' ? 'Revert' : 'Delete'}
        destructive
      />
    </Box>
  );
}
