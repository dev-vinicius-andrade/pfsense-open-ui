import type { ReactNode } from 'react';
import { Alert, Button, Skeleton } from '@mui/material';
import { isMissingEndpoint } from '@/api/modules/openui';
import { MutationErrorAlert } from './MutationErrorAlert';

interface Props<T> {
  query: { data: T | undefined; isPending: boolean; error: unknown; refetch: () => unknown };
  /** Set when the endpoint is one of ours, so a 404 means it is not installed. */
  companion?: boolean;
  children: (data: T) => ReactNode;
}

/** Loading, refusal and "endpoint not installed" for a read; renders the children once there is data. */
export function QueryBoundary<T>({ query, companion, children }: Props<T>) {
  if (query.isPending) return <Skeleton height={96} aria-label="Loading" />;
  if (companion && isMissingEndpoint(query.error)) {
    return (
      <Alert severity="warning" sx={{ mb: 2 }}>
        The firewall does not have this part installed. Run <code>install.sh</code> of pfsense-open-ui on it again (a
        pfSense upgrade can remove it).
      </Alert>
    );
  }
  if (query.data === undefined) {
    return (
      <>
        <MutationErrorAlert error={query.error} sx={{ mb: 1 }} />
        <Button variant="outlined" size="small" onClick={() => void query.refetch()}>Retry</Button>
      </>
    );
  }
  return <>{children(query.data)}</>;
}
