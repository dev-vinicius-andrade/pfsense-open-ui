import { Box } from '@mui/material';
import { UpnpTab } from '../companion/UpnpTab';

export function UpnpPanel({ panelId }: { panelId: string }) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <UpnpTab />
    </Box>
  );
}
