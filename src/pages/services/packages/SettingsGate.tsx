import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, AlertTitle, Button, Skeleton } from '@mui/material';
import { fetchObject } from '@/api/modules/packageServices';
import { retryUnlessClientError } from '@/api/modules/services';
import { describeMutationError } from '@/components/shared/mutationError';

/** Draws a package's page once its settings answer; says what to do when the package is not there. */
export function SettingsGate({ title, queryKey, path, children }: {
  title: string;
  queryKey: readonly string[];
  path: string;
  children: (settings: Record<string, unknown>) => ReactNode;
}) {
  const { data, error, refetch } = useQuery({
    queryKey: [...queryKey, 'settings'], queryFn: () => fetchObject(path), retry: retryUnlessClientError,
  });
  if (data) return children(data);
  if (!error) return <Skeleton variant="rounded" height={200} />;

  const info = describeMutationError(error);
  if (info?.missingPackage) {
    return (
      <Alert severity="info" action={<Button component={RouterLink} to="/system/packages">Package Manager</Button>}>
        <AlertTitle>{title} is not installed</AlertTitle>
        Install the {info.missingPackage} package from System &gt; Package Manager to configure {title} here.
      </Alert>
    );
  }
  return (
    <Alert severity="error" action={<Button onClick={() => void refetch()}>Retry</Button>}>
      <AlertTitle>{title} could not be read</AlertTitle>
      {info?.message}
    </Alert>
  );
}
