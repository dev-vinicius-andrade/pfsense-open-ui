import { Box } from '@mui/material';
import { PppoeServerTab } from '../companion/PppoeServerTab';

export function PppoeServerPanel({ panelId }: { panelId: string }) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <PppoeServerTab />
    </Box>
  );
}
