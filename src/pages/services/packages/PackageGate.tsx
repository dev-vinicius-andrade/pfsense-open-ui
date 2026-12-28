import type { ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Alert, AlertTitle, Button, Link, Paper, Skeleton, Typography } from '@mui/material';
import { missingPackage } from '@/api/modules/bindRadius';
import { retryUnlessClientError } from '@/api/modules/services';
import { getErrorMessage } from '@/utils/errorMessage';

/** Reads from the firewall and renders `children` with the answer, or says why there is none. */
export function PackageGate<T>({ queryKey, queryFn, children }: {
  queryKey: readonly unknown[];
  queryFn: () => Promise<T>;
  children: (data: T) => ReactNode;
}) {
  const query = useQuery({ queryKey, queryFn, retry: retryUnlessClientError });
  if (query.isPending) return <Paper sx={{ p: 3 }}><Skeleton height={160} /></Paper>;
  if (query.isError) {
    const missing = missingPackage(query.error);
    if (missing) {
      return (
        <Alert severity="info">
          <AlertTitle>Package not installed</AlertTitle>
          This needs the {missing} package. Install it under{' '}
          <Link component={RouterLink} to="/system/packages">System, Packages</Link>, then come back.
        </Alert>
      );
    }
    return (
      <Paper sx={{ p: 4, textAlign: 'center' }}>
        <Typography color="error" sx={{ mb: 2 }}>{getErrorMessage(query.error, 'Failed to load.')}</Typography>
        <Button variant="outlined" onClick={() => void query.refetch()}>Retry</Button>
      </Paper>
    );
  }
  return <>{children(query.data)}</>;
}
