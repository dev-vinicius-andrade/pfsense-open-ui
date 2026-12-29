import { Box } from '@mui/material';
import { PageHeader } from '@/components/shared/PageHeader';
import { LayoutBuilder } from '@/layout/LayoutBuilder';
import './panels';

export function PppsPage() {
  return (
    <Box>
      <PageHeader title="PPPs" />
      <LayoutBuilder pageId="interfaces-ppps" />
    </Box>
  );
}
