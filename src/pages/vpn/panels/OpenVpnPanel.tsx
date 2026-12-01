import { Box } from '@mui/material';
import { OpenVpnTab } from '../OpenVpnTab';

interface OpenVpnPanelProps {
 panelId: string;
}

export function OpenVpnPanel({ panelId }: OpenVpnPanelProps) {
 return (
 <Box data-panel-id={panelId} sx={{ height: '100%' }}>
 <OpenVpnTab />
 </Box>
 );
}