import { Box } from '@mui/material';
import { WireGuardTab } from '../WireGuardTab';

interface WireGuardPanelProps {
 panelId: string;
}

export function WireGuardPanel({ panelId }: WireGuardPanelProps) {
 return (
 <Box data-panel-id={panelId} sx={{ height: '100%' }}>
 <WireGuardTab />
 </Box>
 );
}