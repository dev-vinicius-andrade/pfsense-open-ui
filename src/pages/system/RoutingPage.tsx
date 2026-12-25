import { Box } from '@mui/material';
import { PageHeader } from '@/components/shared/PageHeader';
import { LayoutBuilder } from '@/layout/LayoutBuilder';
import { RoutingPendingBanner } from './routing/RoutingPendingBanner';

// Side-effect import: registers the routing panels on module load
import './panels';

export function RoutingPage() {
  return (
    <Box>
      <PageHeader title="Routing" />
      <RoutingPendingBanner />
      <LayoutBuilder pageId="routing" />
    </Box>
  );
}
