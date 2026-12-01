import { Box } from '@mui/material';
import { TrafficGraphsPage } from '../TrafficGraphsPage';

interface TrafficGraphsPanelProps {
  panelId: string;
}

export function TrafficGraphsPanel({ panelId }: TrafficGraphsPanelProps) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <TrafficGraphsPage />
    </Box>
  );
}