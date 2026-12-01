import { Box } from '@mui/material';
import { DnsForwarderTab } from '../DnsForwarderTab';

interface DnsForwarderPanelProps {
  panelId: string;
}

export function DnsForwarderPanel({ panelId }: DnsForwarderPanelProps) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <DnsForwarderTab />
    </Box>
  );
}