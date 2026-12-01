import { Box } from '@mui/material';
import { DhcpServerTab } from '../DhcpServerTab';

interface DhcpServerPanelProps {
  panelId: string;
}

export function DhcpServerPanel({ panelId }: DhcpServerPanelProps) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <DhcpServerTab />
    </Box>
  );
}