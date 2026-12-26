import { useMutation, useQueryClient } from '@tanstack/react-query';
import { waitUntilApplied } from '@/api/applyStatus';
import { post } from '@/api/client';

interface UseApplyChangesOptions {
  endpoint: string;
  invalidateKeys?: string[][];
  onSuccess?: () => void;
  onError?: (error: unknown) => void;
}

export function useApplyChanges({
  endpoint,
  invalidateKeys = [],
  onSuccess,
  onError,
}: UseApplyChangesOptions) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const response = await post(endpoint);
      await waitUntilApplied(endpoint);
      return response;
    },
    onSuccess: () => {
      for (const key of invalidateKeys) {
        void queryClient.invalidateQueries({ queryKey: key });
      }
      onSuccess?.();
    },
    onError,
  });
}