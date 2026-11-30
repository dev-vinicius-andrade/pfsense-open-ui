import { Box } from '@mui/material';
import { OpenVpnTab } from '../OpenVpnTab';
import { useVpnContext } from '../VpnContext';

interface OpenVpnPanelProps {
 panelId: string;
}

export function OpenVpnPanel({ panelId }: OpenVpnPanelProps) {
 const { activeTab } = useVpnContext();

 if (activeTab !== 'openvpn') {
 return <Box data-panel-id={panelId} sx={{ display: 'none' }} />;
 }

 return (
 <Box data-panel-id={panelId} sx={{ height: '100%' }}>
 <OpenVpnTab />
 </Box>
 );
}