import { useMutation, useQueryClient } from '@tanstack/react-query';
import { changeDhcp6, dhcp6QueryKeys } from '@/api/modules/dhcp6';

/** One change, after which the settings and leases are read again. */
export function useDhcp6Change(onDone?: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: changeDhcp6,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: dhcp6QueryKeys.state }),
        queryClient.invalidateQueries({ queryKey: dhcp6QueryKeys.leases }),
      ]);
      onDone?.();
    },
  });
}
