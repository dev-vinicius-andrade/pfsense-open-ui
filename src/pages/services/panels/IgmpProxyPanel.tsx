import { Box } from '@mui/material';
import { IgmpProxyTab } from '../companion/IgmpProxyTab';

export function IgmpProxyPanel({ panelId }: { panelId: string }) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <IgmpProxyTab />
    </Box>
  );
}
