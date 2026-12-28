import { Alert, Box } from '@mui/material';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { isMissingEndpoint } from '@/api/modules/backup';

export function DiagnosticsFailure({ error }: { error: unknown }) {
  if (isMissingEndpoint(error)) {
    return <Alert severity="warning">This firewall does not have the diagnostics endpoints. Run the installer again, also after a pfSense upgrade.</Alert>;
  }
  return <MutationErrorAlert error={error} />;
}

export function Output({ text, label }: { text: string; label: string }) {
  return (
    <Box
      component="pre"
      aria-label={label}
      sx={{ m: 0, p: 2, maxHeight: 400, overflow: 'auto', bgcolor: 'grey.900', color: 'grey.100', fontSize: '0.8rem', borderRadius: 1 }}
    >
      {text || 'No output.'}
    </Box>
  );
}
