import { Box } from '@mui/material';
import { TrafficGraphsPage } from '../TrafficGraphsPage';
import { useMonitoringContext } from '../MonitoringContext';

interface TrafficGraphsPanelProps {
  panelId: string;
}

export function TrafficGraphsPanel({ panelId }: TrafficGraphsPanelProps) {
  const { activeTab } = useMonitoringContext();

  if (activeTab !== 'traffic') {
    return <Box data-panel-id={panelId} sx={{ display: 'none' }} />;
  }

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <TrafficGraphsPage />
    </Box>
  );
}