import { Box } from '@mui/material';
import { Dhcp6RelayTab } from '../dhcp6/Dhcp6RelayTab';

export function Dhcp6RelayPanel({ panelId }: { panelId: string }) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <Dhcp6RelayTab />
    </Box>
  );
}
