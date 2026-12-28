import { Box } from '@mui/material';
import { PageHeader } from '@/components/shared/PageHeader';
import { LayoutBuilder } from '@/layout/LayoutBuilder';

// Side-effect import: registers the shaper panels on module load
import './shaperPanels';

export function ShaperPage() {
  return (
    <Box>
      <PageHeader title="Traffic Shaper" />
      <LayoutBuilder pageId="firewall-shaper" />
    </Box>
  );
}
