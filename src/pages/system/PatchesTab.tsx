/** System > Patches, for the System Patches package. */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert, Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Link, Typography,
} from '@mui/material';
import { writeOpenUi, type FormValues } from '@/api/modules/openui';
import type { CustomPatch, Patch, PatchState } from '@/api/modules/openuiSystem';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { QueryBoundary } from '@/components/shared/QueryBoundary';
import { SimpleTable } from '@/components/shared/SimpleTable';
import { SpecForm, type Field } from '@/components/shared/SpecForm';

const KEY = ['system', 'patches'];
const call = (input: Record<string, unknown>) => writeOpenUi<PatchState>('system/patches', input);

const FIELDS: Field[] = [
  { key: 'descr', label: 'Description' },
  { key: 'location', label: 'URL or commit ID', help: 'A patch URL, or a commit ID from the main pfSense repository.' },
  { key: 'patch', label: 'Patch contents', type: 'lines', help: 'Paste a unified diff here, or enter a URL or commit ID above.' },
  { key: 'pathstrip', label: 'Path strip count' },
  { key: 'basedir', label: 'Base directory' },
  { key: 'ignorewhitespace', label: 'Ignore whitespace', type: 'check' },
  { key: 'autoapply', label: 'Apply automatically at boot', type: 'check' },
];

const NEW_PATCH: FormValues = {
  uniqid: '', descr: '', location: '', patch: '', pathstrip: '2', basedir: '/', ignorewhitespace: true, autoapply: false,
};

interface Confirmation {
  message: string;
  input: Record<string, unknown>;
}

export function PatchesTab({ showRecommended, showCustom }: { showRecommended: boolean; showCustom: boolean }) {
  const queryClient = useQueryClient();
  // Listing tests every patch, so it is a request of its own rather than a plain read.
  const query = useQuery({ queryKey: KEY, queryFn: () => call({ action: 'list' }), refetchOnWindowFocus: false });
  const [editing, setEditing] = useState<FormValues | null>(null);
  const [confirm, setConfirm] = useState<Confirmation | null>(null);
  const [shown, setShown] = useState<{ title: string; text: string } | null>(null);

  const change = useMutation({
    mutationFn: call,
    onSuccess: (state) => queryClient.setQueryData(KEY, state),
  });
  const look = useMutation({
    mutationFn: async ({ action, type, patch }: { action: 'view' | 'debug' | 'edit'; type: string; patch: Patch }) => {
      const state = await call({ action: action === 'edit' ? 'view' : action, type, uniqid: patch.uniqid });
      return { action, patch, text: state.output ?? '' };
    },
    onSuccess: ({ action, patch, text }) => {
      if (action !== 'edit') {
        setShown({ title: patch.descr || patch.uniqid, text });
        return;
      }
      const { can_apply: _a, can_revert: _r, has_patch: _h, ...fields } = patch as CustomPatch;
      setEditing({ ...fields, patch: text });
    },
  });
  const save = useMutation({
    mutationFn: (values: FormValues) => call({ ...values, action: 'save' }),
    onSuccess: (state) => {
      queryClient.setQueryData(KEY, state);
      setEditing(null);
    },
  });
  const busy = change.isPending || look.isPending;

  const actions = (type: 'custom' | 'recommended', patch: Patch) => (
    <>
      {patch.can_apply && (
        <Button size="small" disabled={busy} onClick={() => setConfirm({ message: `Apply "${patch.descr || patch.uniqid}"? It changes files of the running system.`, input: { action: 'apply', type, uniqid: patch.uniqid } })}>Apply</Button>
      )}
      {patch.can_revert && (
        <Button size="small" disabled={busy} onClick={() => setConfirm({ message: `Revert "${patch.descr || patch.uniqid}"?`, input: { action: 'revert', type, uniqid: patch.uniqid } })}>Revert</Button>
      )}
      <Button size="small" disabled={busy} onClick={() => look.mutate({ action: 'view', type, patch })}>View</Button>
      <Button size="small" disabled={busy} onClick={() => look.mutate({ action: 'debug', type, patch })}>Debug</Button>
    </>
  );

  const bulk = (type: 'custom' | 'recommended') => (
    <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
      {(['apply_all', 'revert_all'] as const).map((action) => (
        <Button
          key={action}
          size="small"
          variant="outlined"
          disabled={busy}
          onClick={() => setConfirm({ message: `${action === 'apply_all' ? 'Apply' : 'Revert'} all ${type} patches?`, input: { action, type } })}
        >
          {action === 'apply_all' ? `Apply all ${type}` : `Revert all ${type}`}
        </Button>
      ))}
    </Box>
  );

  return (
    <>
      <Alert severity="warning" sx={{ mb: 2 }}>Patches change the system itself. Use with caution.</Alert>
      <MutationErrorAlert error={change.error ?? look.error} sx={{ mb: 1 }} />
      {change.data?.message && <Alert severity="info" sx={{ mb: 1 }}>{change.data.message}</Alert>}
      <QueryBoundary query={query} companion>
        {(data) => {
          if (!data.installed) {
            return <Alert severity="info">The System Patches package is not installed. Install it from the Packages panel.</Alert>;
          }
          return (
            <>
              {showRecommended && (
                <>
                  <Typography variant="h6" gutterBottom>Recommended patches</Typography>
                  <FormControlLabel
                    label="Apply recommended patches automatically"
                    control={<Checkbox checked={data.autoapply_recommended} disabled={busy} onChange={(e) => change.mutate({ action: 'autoapply', enabled: e.target.checked })} />}
                  />
                  {bulk('recommended')}
                  <SimpleTable
                    empty="No recommended patches for this version."
                    rows={data.recommended}
                    columns={[
                      ['Description', (p) => (
                        <>
                          {p.descr}{' '}
                          {p.links.map((l) => (
                            <Link key={l.url} href={l.url} target="_blank" rel="noreferrer" sx={{ mr: 1 }}>{l.text}</Link>
                          ))}
                        </>
                      )],
                      ['State', (p) => <Chip size="small" label={p.can_revert && !p.can_apply ? 'Applied' : p.can_apply ? 'Not applied' : 'Does not apply'} />],
                      ['Auto apply', (p) => (
                        <Checkbox
                          size="small"
                          slotProps={{ input: { 'aria-label': `Auto apply ${p.descr}` } }}
                          disabled={busy || !data.autoapply_recommended}
                          checked={data.autoapply_recommended && !p.excluded}
                          onChange={(e) => change.mutate({
                            action: 'exclude',
                            excluded: data.recommended.filter((o) => (o.uniqid === p.uniqid ? !e.target.checked : o.excluded)).map((o) => o.uniqid),
                          })}
                        />
                      )],
                      ['Actions', (p) => actions('recommended', p)],
                    ]}
                  />
                </>
              )}
              {showCustom && (
                <>
                  <Typography variant="h6" gutterBottom>Custom patches</Typography>
                  <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
                    <Button size="small" variant="contained" onClick={() => { save.reset(); setEditing(NEW_PATCH); }}>Add patch</Button>
                    {bulk('custom')}
                  </Box>
                  <SimpleTable
                    empty="No custom patches."
                    rows={data.custom}
                    columns={[
                      ['Description', (p) => p.descr || p.location || p.uniqid],
                      ['Auto apply', (p) => (p.autoapply ? 'Yes' : 'No')],
                      ['Actions', (p, i) => (
                        <>
                          {p.location && (
                            <Button size="small" disabled={busy} onClick={() => change.mutate({ action: 'fetch', type: 'custom', uniqid: p.uniqid })}>
                              {p.has_patch ? 'Re-fetch' : 'Fetch'}
                            </Button>
                          )}
                          {p.has_patch && actions('custom', p)}
                          <Button size="small" disabled={busy} onClick={() => { save.reset(); look.mutate({ action: 'edit', type: 'custom', patch: p }); }}>Edit</Button>
                          <Button size="small" disabled={busy || i === 0} onClick={() => change.mutate({ action: 'move', type: 'custom', uniqid: p.uniqid, direction: 'up' })}>Up</Button>
                          <Button size="small" disabled={busy || i === data.custom.length - 1} onClick={() => change.mutate({ action: 'move', type: 'custom', uniqid: p.uniqid, direction: 'down' })}>Down</Button>
                          <Button size="small" color="error" disabled={busy} onClick={() => setConfirm({ message: `Delete "${p.descr || p.uniqid}"? This does not revert it.`, input: { action: 'delete', type: 'custom', uniqid: p.uniqid } })}>Delete</Button>
                        </>
                      )],
                    ]}
                  />
                </>
              )}
            </>
          );
        }}
      </QueryBoundary>

      {editing && (
        <Dialog open fullWidth maxWidth="md" onClose={() => setEditing(null)}>
          <DialogTitle>{editing.uniqid ? 'Edit patch' : 'Add patch'}</DialogTitle>
          <DialogContent>
            <MutationErrorAlert error={save.error} sx={{ mb: 1 }} />
            <SpecForm fields={FIELDS} values={editing} onChange={setEditing} />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setEditing(null)}>Cancel</Button>
            <Button variant="contained" disabled={save.isPending} onClick={() => save.mutate(editing)}>Save</Button>
          </DialogActions>
        </Dialog>
      )}
      {shown && (
        <Dialog open fullWidth maxWidth="md" onClose={() => setShown(null)}>
          <DialogTitle>{shown.title}</DialogTitle>
          <DialogContent>
            <Box component="pre" sx={{ fontSize: '0.75rem', overflow: 'auto' }}>{shown.text || 'Nothing to show.'}</Box>
          </DialogContent>
          <DialogActions><Button onClick={() => setShown(null)}>Close</Button></DialogActions>
        </Dialog>
      )}
      <ConfirmDialog
        open={confirm !== null}
        title="System Patches"
        message={confirm?.message ?? ''}
        destructive
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm) change.mutate(confirm.input);
          setConfirm(null);
        }}
      />
    </>
  );
}
