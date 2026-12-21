import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';
import { getErrorMessage } from '@/utils/errorMessage';

/**
 * Shows every failed mutation (create/update/delete) as a toast with the API's message, so a
 * rejected request is never silent. Without it, forms just stayed open when the firewall said no.
 */
export function MutationErrorToaster() {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  useEffect(() => {
    const seen = new WeakSet<object>();
    return queryClient.getMutationCache().subscribe((event) => {
      if (event.type !== 'updated' || event.mutation.state.status !== 'error') return;
      if (seen.has(event.mutation)) return;
      seen.add(event.mutation);
      const error = event.mutation.state.error as Error | null;
      enqueueSnackbar(getErrorMessage(error, error?.message || 'Operation failed'), { variant: 'error', preventDuplicate: true });
    });
  }, [queryClient, enqueueSnackbar]);

  return null;
}
