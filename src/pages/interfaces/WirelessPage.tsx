import { useQuery } from '@tanstack/react-query';
import { Box } from '@mui/material';
import { PageHeader } from '@/components/shared/PageHeader';
import { PendingChangesBanner } from '@/components/shared/PendingChangesBanner';
import { LayoutBuilder } from '@/layout/LayoutBuilder';
import { useApplyChanges } from '@/hooks/useApplyChanges';
import { fetchInterfacesPending } from '@/api/modules/interfaces';
import './panels';

export function WirelessPage() {
  const { data: pending = false } = useQuery({ queryKey: ['interfaces', 'pending'], queryFn: fetchInterfacesPending });
  const apply = useApplyChanges({ endpoint: '/interface/apply', invalidateKeys: [['interfaces']] });

  return (
    <Box>
      <PageHeader title="Wireless" />
      <PendingChangesBanner
        hasChanges={pending}
        onApply={() => void apply.mutateAsync()}
        isApplying={apply.isPending}
        message="Interface changes are waiting. Applying them can disconnect you if you use this network to manage the firewall."
      />
      <LayoutBuilder pageId="interfaces-wireless" />
    </Box>
  );
}
