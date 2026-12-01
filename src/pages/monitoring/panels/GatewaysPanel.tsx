import { Box } from '@mui/material';
import { GatewaysPage } from '../GatewaysPage';

interface GatewaysPanelProps {
 panelId: string;
}

export function GatewaysPanel({ panelId }: GatewaysPanelProps) {
 return (
 <Box data-panel-id={panelId} sx={{ height: '100%' }}>
 <GatewaysPage />
 </Box>
 );
}