import { useState } from 'react';
import { Box, Button, Paper, Typography } from '@mui/material';
import UploadIcon from '@mui/icons-material/Upload';
import type { PortalPage, PortalZone } from '@/api/modules/captivePortal';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { SimpleTable } from '@/components/shared/SimpleTable';
import { saveDownload, toBase64 } from './files';
import { usePortalChange, type PortalChange } from './usePortalChange';

function UploadButton({ label, change, send, accept }: {
  label: string;
  change: PortalChange;
  accept?: string;
  send: (file: File, content: string) => Record<string, unknown>;
}) {
  return (
    <Button component="label" size="small" variant="outlined" startIcon={<UploadIcon />} disabled={change.isPending}>
      {label}
      <input
        type="file"
        hidden
        accept={accept}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void toBase64(file).then((content) => change.mutate(send(file, content)));
        }}
      />
    </Button>
  );
}

const PAGES: [PortalPage, string][] = [['html', 'Portal page'], ['err', 'Authentication error page'], ['logout', 'Logout page']];

/** The page and image uploads of the Configuration tab. */
export function PageUploads({ zone }: { zone: PortalZone }) {
  const change = usePortalChange();
  return (
    <Paper sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Typography variant="subtitle1">Pages and images</Typography>
      <MutationErrorAlert error={change.error} />
      {PAGES.map(([page, label]) => (
        <Box key={page} sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
          <Typography variant="body2" sx={{ minWidth: 200 }}>{label}: {zone.pages[page] ? 'custom' : 'default'}</Typography>
          <UploadButton label={`Upload ${label.toLowerCase()}`} change={change} send={(_, content) => ({ action: 'page_upload', zone: zone.name, page, content })} />
          {zone.pages[page] && (
            <>
              <Button size="small" disabled={change.isPending} onClick={() => change.mutate({ action: 'page_get', zone: zone.name, page }, { onSuccess: (s) => s.result && saveDownload(s.result) })}>
                Download
              </Button>
              <Button size="small" color="warning" disabled={change.isPending} onClick={() => change.mutate({ action: 'page_reset', zone: zone.name, page })}>
                Restore default
              </Button>
            </>
          )}
        </Box>
      ))}
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        {(['logo', 'background'] as const).map((page) => (
          <UploadButton key={page} accept="image/*" label={`Upload ${page} image`} change={change} send={(_, content) => ({ action: 'page_upload', zone: zone.name, page, content })} />
        ))}
      </Box>
    </Paper>
  );
}

export function FileManager({ zone, limit, dense }: { zone: PortalZone; limit: number; dense: boolean }) {
  const change = usePortalChange();
  const [deleting, setDeleting] = useState<string | null>(null);
  const used = zone.files.filter((f) => !f.image).reduce((sum, f) => sum + f.size, 0);
  return (
    <>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, mb: 1, flexWrap: 'wrap' }}>
        <Typography variant="body2" color="text.secondary">
          {Math.round(used / 1024)} of {Math.round(limit / 1024)} KiB used. Names get the prefix captiveportal-; refer to them by that name in the portal pages.
        </Typography>
        <UploadButton label="Upload file" change={change} send={(file, content) => ({ action: 'file_upload', zone: zone.name, name: file.name, content })} />
      </Box>
      <MutationErrorAlert error={change.error} sx={{ mb: 1 }} />
      <SimpleTable
        dense={dense}
        empty="No files uploaded."
        rows={zone.files}
        columns={[
          ['Name', (f) => f.name],
          ['Size', (f) => `${Math.ceil(f.size / 1024)} KiB`],
          ['Actions', (f) => <Button size="small" color="error" aria-label={`Delete file ${f.name}`} onClick={() => setDeleting(f.name)}>Delete</Button>],
        ]}
      />
      <ConfirmDialog
        open={deleting !== null}
        title="Delete file"
        message={`Delete ${deleting}?`}
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          change.mutate({ action: 'file_delete', zone: zone.name, name: deleting });
          setDeleting(null);
        }}
      />
    </>
  );
}
