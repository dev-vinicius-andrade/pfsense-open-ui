import { Box } from '@mui/material';
import { PageHeader } from '@/components/shared/PageHeader';
import { LayoutBuilder } from '@/layout/LayoutBuilder';

// Side-effect import: registers monitoring panels on module load
import './panels';

export function MonitoringPage() {
  return (
    <Box>
      <PageHeader title="Real-Time Monitoring" />
      <LayoutBuilder pageId="monitoring" />
    </Box>
  );
}