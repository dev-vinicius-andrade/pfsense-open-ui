import { Box } from '@mui/material';
import { GatewaysSection } from '../GatewaysSection';

interface GatewaysPanelProps {
  panelId: string;
}

export function GatewaysPanel({ panelId }: GatewaysPanelProps) {
  return (
    <Box sx={{ height: '100%', overflow: 'auto' }} data-panel-id={panelId}>
      <GatewaysSection />
    </Box>
  );
}