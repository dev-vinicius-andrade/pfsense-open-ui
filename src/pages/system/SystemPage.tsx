import { Box } from '@mui/material';
import { PageHeader } from '@/components/shared/PageHeader';
import { LayoutBuilder } from '@/layout/LayoutBuilder';

// Side-effect import: registers system panels on module load
import './panels';

export function SystemPage() {
  return (
    <Box>
      <PageHeader title="System Administration" />
      <LayoutBuilder pageId="system" />
    </Box>
  );
}