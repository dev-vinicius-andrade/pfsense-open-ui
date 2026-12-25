import { Alert, AlertTitle } from '@mui/material';
import type { SxProps, Theme } from '@mui/material';
import { describeMutationError } from './mutationError';

interface Props {
  /** The failed mutation's error (e.g. `createMutation.error ?? updateMutation.error`). Nothing renders when empty. */
  error: unknown;
  sx?: SxProps<Theme>;
}

/**
 * Says inside a create/edit dialog why the firewall refused the save, so the dialog that stays open
 * is never silent. A refusal for a missing pfSense package gets a plain "package not installed" notice.
 */
export function MutationErrorAlert({ error, sx }: Props) {
  const info = describeMutationError(error);
  if (!info) return null;
  if (info.missingPackage) {
    return (
      <Alert severity="error" sx={sx}>
        <AlertTitle>Package not installed</AlertTitle>
        This needs the {info.missingPackage} package, which is not installed on this firewall. Install it from the
        pfSense Package Manager, then try again.
      </Alert>
    );
  }
  return (
    <Alert severity="error" sx={sx}>
      {info.message}
    </Alert>
  );
}
