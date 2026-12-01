import { Box } from '@mui/material';
import { DnsResolverTab } from '../DnsResolverTab';

interface DnsResolverPanelProps {
  panelId: string;
}

export function DnsResolverPanel({ panelId }: DnsResolverPanelProps) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <DnsResolverTab />
    </Box>
  );
}