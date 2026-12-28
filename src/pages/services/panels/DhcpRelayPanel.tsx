import { Box } from '@mui/material';
import { DhcpRelayTab } from '../DhcpRelayTab';

export function DhcpRelayPanel({ panelId }: { panelId: string }) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <DhcpRelayTab />
    </Box>
  );
}
