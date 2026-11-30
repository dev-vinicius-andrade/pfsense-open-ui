import { Box } from '@mui/material';
import { DhcpServerTab } from '../DhcpServerTab';
import { useServicesContext } from '../ServicesContext';

interface DhcpServerPanelProps {
  panelId: string;
}

export function DhcpServerPanel({ panelId }: DhcpServerPanelProps) {
  const { activeTab } = useServicesContext();

  if (activeTab !== 'dhcp') {
    return <Box data-panel-id={panelId} sx={{ display: 'none' }} />;
  }

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <DhcpServerTab />
    </Box>
  );
}