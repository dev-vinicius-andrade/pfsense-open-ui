import { Alert } from '@mui/material';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { isMissingEndpoint } from '@/api/modules/systemSettings';

export function Failure({ error, companion = false }: { error: unknown; companion?: boolean }) {
  if (companion && isMissingEndpoint(error)) {
    return (
      <Alert severity="warning">
        This firewall does not have the endpoint for these settings. Run the installer again, also after a pfSense upgrade.
      </Alert>
    );
  }
  return <MutationErrorAlert error={error} />;
}
