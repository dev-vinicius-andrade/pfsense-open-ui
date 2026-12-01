import { Box } from '@mui/material';
import { LiveLogsPage } from '../LiveLogsPage';

interface LiveLogsPanelProps {
 panelId: string;
}

export function LiveLogsPanel({ panelId }: LiveLogsPanelProps) {
 return (
 <Box data-panel-id={panelId} sx={{ height: '100%' }}>
 <LiveLogsPage />
 </Box>
 );
}