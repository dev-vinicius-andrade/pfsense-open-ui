import { Box } from '@mui/material';
import { SnmpTab } from '../companion/SnmpTab';

export function SnmpPanel({ panelId }: { panelId: string }) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <SnmpTab />
    </Box>
  );
}
