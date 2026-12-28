import { Box } from '@mui/material';
import { PageHeader } from '@/components/shared/PageHeader';
import { LayoutBuilder } from '@/layout/LayoutBuilder';

// Side-effect import: registers the panels of this page on module load
import './advancedPanels';

export function AdvancedPage() {
  return (
    <Box>
      <PageHeader title="Advanced Settings" />
      <LayoutBuilder pageId="system-advanced" />
    </Box>
  );
}
