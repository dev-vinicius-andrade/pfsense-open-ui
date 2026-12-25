import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PendingChangesBanner } from '@/components/shared/PendingChangesBanner';
import { applyRoutingChanges, fetchRoutingPending, routingQueryKeys } from '@/api/modules/routing';
import { useCurrentPageId } from '@/layout/useCurrentPageId';

/** Offers to apply saved gateways, gateway groups and static routes; they share one pending state. */
export function RoutingPendingBanner() {
  const queryClient = useQueryClient();
  const { data: hasPendingChanges = false } = useQuery({
    queryKey: routingQueryKeys.pending,
    queryFn: fetchRoutingPending,
  });
  const applyMutation = useMutation({
    mutationFn: () => applyRoutingChanges(),
    onSettled: async () => {
      void queryClient.invalidateQueries({ queryKey: ['gateways'] });
      await queryClient.invalidateQueries({ queryKey: routingQueryKeys.all });
    },
  });

  return (
    <PendingChangesBanner
      hasChanges={hasPendingChanges}
      onApply={() => applyMutation.mutate()}
      isApplying={applyMutation.isPending}
      message="Gateway and route changes are saved. Apply them to make them active. This may cause brief connectivity loss."
    />
  );
}

/** The routing page shows the banner once, above its panels; a panel placed on another page brings its own. */
export function RoutingPendingBannerOffPage() {
  return useCurrentPageId() === 'routing' ? null : <RoutingPendingBanner />;
}
