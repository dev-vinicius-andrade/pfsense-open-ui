import { Box } from '@mui/material';
import { GatewaysPage } from '../GatewaysPage';
import { useMonitoringContext } from '../MonitoringContext';

interface GatewaysPanelProps {
 panelId: string;
}

export function GatewaysPanel({ panelId }: GatewaysPanelProps) {
 const { activeTab } = useMonitoringContext();

 if (activeTab !== 'gateways') {
 return <Box data-panel-id={panelId} sx={{ display: 'none' }} />;
 }

 return (
 <Box data-panel-id={panelId} sx={{ height: '100%' }}>
 <GatewaysPage />
 </Box>
 );
}