import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Paper, Skeleton, Typography } from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import { isMissingEndpoint } from '@/api/modules/backup';
import { fetchCompanion, saveCompanion } from '@/api/modules/miscServices';
import { retryUnlessClientError } from '@/api/modules/services';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';

interface Props<T> {
  path: string;
  title: string;
  intro?: string;
  /** Why the current values cannot be saved. */
  problem?: (values: T) => string | null;
  children: (values: T, change: (changes: Partial<T>) => void) => ReactNode;
}

/**
 * A card for one companion endpoint: loads it, keeps the edits and sends only what changed. It says so when the
 * firewall does not have the endpoint.
 */
export function CompanionForm<T extends object>({ path, title, intro, problem, children }: Props<T>) {
  const queryClient = useQueryClient();
  const queryKey = ['services', 'companion', path];
  const query = useQuery({ queryKey, queryFn: () => fetchCompanion<T>(path), retry: retryUnlessClientError });
  const [changes, setChanges] = useState<Partial<T>>({});

  const save = useMutation({
    mutationFn: () => saveCompanion(path, changes),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey });
      setChanges({});
    },
  });

  const heading = <Typography variant="h6">{title}</Typography>;

  if (query.isLoading) return <Paper sx={{ p: 3 }}>{heading}<Skeleton height={160} /></Paper>;
  if (!query.data) {
    return (
      <Paper sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
        {heading}
        {isMissingEndpoint(query.error) ? (
          <Alert severity="warning">
            This firewall does not have the endpoint for {title} yet. Run the pfsense-open-ui installer again (a pfSense
            upgrade that reinstalls the REST API package removes it).
          </Alert>
        ) : (
          <Alert severity="error" action={<Button onClick={() => void query.refetch()}>Retry</Button>}>
            Failed to load {title}.
          </Alert>
        )}
      </Paper>
    );
  }

  const values = { ...query.data, ...changes };
  const why = problem?.(values) ?? null;
  const change = (next: Partial<T>) => {
    save.reset();
    setChanges((current) => ({ ...current, ...next }));
  };

  return (
    <Paper sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
      {heading}
      {intro && <Typography variant="body2" color="text.secondary">{intro}</Typography>}
      <MutationErrorAlert error={save.error} />
      {children(values, change)}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 2 }}>
        {why && <Typography variant="body2" color="text.secondary">{why}</Typography>}
        <Button
          variant="contained"
          startIcon={<SaveIcon />}
          onClick={() => save.mutate()}
          disabled={save.isPending || Object.keys(changes).length === 0 || why !== null}
        >
          {save.isPending ? 'Saving...' : 'Save'}
        </Button>
      </Box>
    </Paper>
  );
}
