import { Box } from '@mui/material';
import { PageHeader } from '@/components/shared/PageHeader';
import { LayoutBuilder } from '@/layout/LayoutBuilder';

// Side-effect import: registers the status panels on module load
import './panels';

export function StatusPage() {
  return (
    <Box>
      <PageHeader title="Status" />
      <LayoutBuilder pageId="status" />
    </Box>
  );
}
