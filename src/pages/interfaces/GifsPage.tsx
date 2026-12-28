import { Box } from '@mui/material';
import { PageHeader } from '@/components/shared/PageHeader';
import { LayoutBuilder } from '@/layout/LayoutBuilder';
import './panels';

export function GifsPage() {
  return (
    <Box>
      <PageHeader title="GIF Tunnels" />
      <LayoutBuilder pageId="interfaces-gifs" />
    </Box>
  );
}
