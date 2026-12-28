import { create } from 'zustand';
import { vpnQueryKeys } from '@/api/modules/vpn';
import { useApplyChanges } from '@/hooks/useApplyChanges';

/** Kept outside the sections, which unmount when they are closed. */
const usePendingStore = create(() => ({ pending: false }));

/** Mobile client and key changes wait for the IPsec apply, like the phase entries. */
export function useIpsecPending() {
  const pending = usePendingStore((state) => state.pending);
  const apply = useApplyChanges({
    endpoint: '/vpn/ipsec/apply',
    invalidateKeys: [[...vpnQueryKeys.ipsecSaStatus]],
    onSuccess: () => usePendingStore.setState({ pending: false }),
  });
  return {
    markPending: () => usePendingStore.setState({ pending: true }),
    banner: { hasChanges: pending, onApply: () => apply.mutate(), isApplying: apply.isPending },
  };
}
