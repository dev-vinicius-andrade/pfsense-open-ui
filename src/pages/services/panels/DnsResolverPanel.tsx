import { Box } from '@mui/material';
import { DnsResolverTab } from '../DnsResolverTab';
import { useServicesContext } from '../ServicesContext';

interface DnsResolverPanelProps {
  panelId: string;
}

export function DnsResolverPanel({ panelId }: DnsResolverPanelProps) {
  const { activeTab } = useServicesContext();

  if (activeTab !== 'dns-resolver') {
    return <Box data-panel-id={panelId} sx={{ display: 'none' }} />;
  }

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <DnsResolverTab />
    </Box>
  );
}