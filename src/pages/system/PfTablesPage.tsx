import { Box } from '@mui/material';
import { PageHeader } from '@/components/shared/PageHeader';
import { LayoutBuilder } from '@/layout/LayoutBuilder';

// Side-effect import: registers the pf tables panel on module load
import './panels';

export function PfTablesPage() {
  return (
    <Box>
      <PageHeader title="pf Tables" />
      <LayoutBuilder pageId="pf-tables" />
    </Box>
  );
}
