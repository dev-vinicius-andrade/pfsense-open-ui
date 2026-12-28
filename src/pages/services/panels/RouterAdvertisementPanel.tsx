import { Box } from '@mui/material';
import { RouterAdvertisementTab } from '../dhcp6/RouterAdvertisementTab';

export function RouterAdvertisementPanel({ panelId }: { panelId: string }) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <RouterAdvertisementTab />
    </Box>
  );
}
