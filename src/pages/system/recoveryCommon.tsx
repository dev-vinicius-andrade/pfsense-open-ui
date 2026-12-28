import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { isMissingEndpoint } from '@/api/modules/backup';

export function RecoveryFailure({ error }: { error: unknown }) {
  if (isMissingEndpoint(error)) {
    return <Alert severity="warning">This firewall does not have the recovery endpoints. Run the installer again, also after a pfSense upgrade.</Alert>;
  }
  return <MutationErrorAlert error={error as Error | null} />;
}

/** A configuration or a comparison of two, shown as text. */
export function TextDialog({ title, text, onClose }: { title: string; text: string | null; onClose: () => void }) {
  return (
    <Dialog open={text !== null} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Alert severity="info" sx={{ mb: 1 }}>Passwords and keys that are recognised are replaced by [hidden n].</Alert>
        <Box component="pre" sx={{ m: 0, fontSize: 12, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
          {(text ?? '').split('\n').map((line, i) => (
            <Box component="span" key={i} sx={{ display: 'block', bgcolor: line.startsWith('+') ? 'rgba(46,160,67,0.2)' : line.startsWith('-') ? 'rgba(248,81,73,0.2)' : undefined }}>
              {line || ' '}
            </Box>
          ))}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
