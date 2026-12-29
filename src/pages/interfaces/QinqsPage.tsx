import { Box } from '@mui/material';
import { PageHeader } from '@/components/shared/PageHeader';
import { LayoutBuilder } from '@/layout/LayoutBuilder';
import './panels';

export function QinqsPage() {
  return (
    <Box>
      <PageHeader title="QinQs" />
      <LayoutBuilder pageId="interfaces-qinqs" />
    </Box>
  );
}
