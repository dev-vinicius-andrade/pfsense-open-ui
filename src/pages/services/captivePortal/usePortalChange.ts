import { useMutation, useQueryClient } from '@tanstack/react-query';
import { changePortal } from '@/api/modules/captivePortal';

export const PORTAL_QUERY = ['services', 'captivePortal'] as const;

/** Every change answers the whole new state. */
export function usePortalChange() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: changePortal,
    onSuccess: (state) => queryClient.setQueryData(PORTAL_QUERY, state),
  });
}

export type PortalChange = ReturnType<typeof usePortalChange>;
