import { useQuery } from '@tanstack/react-query';
import { Box } from '@mui/material';
import { PageHeader } from '@/components/shared/PageHeader';
import { PendingChangesBanner } from '@/components/shared/PendingChangesBanner';
import { LayoutBuilder } from '@/layout/LayoutBuilder';
import { useApplyChanges } from '@/hooks/useApplyChanges';
import { fetchInterfacesPending } from '@/api/modules/interfaces';
import './panels';

export function InterfacesPage() {
  // Under the `interfaces` key, so every change that reloads the list asks for this again.
  const { data: hasPendingChanges = false } = useQuery({
    queryKey: ['interfaces', 'pending'],
    queryFn: fetchInterfacesPending,
  });
  const applyMutation = useApplyChanges({
    endpoint: '/interface/apply',
    invalidateKeys: [['interfaces']],
  });

  return (
    <Box>
      <PageHeader title="Interfaces" />

      <PendingChangesBanner
        hasChanges={hasPendingChanges}
        onApply={() => void applyMutation.mutateAsync()}
        isApplying={applyMutation.isPending}
        message="Interface changes have been made. Apply them to activate. This may cause brief connectivity loss."
      />

      <LayoutBuilder pageId="interfaces" />
    </Box>
  );
}