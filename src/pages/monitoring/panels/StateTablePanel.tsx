import { Box } from '@mui/material';
import { StateTablePage } from '../StateTablePage';

interface StateTablePanelProps {
 panelId: string;
}

export function StateTablePanel({ panelId }: StateTablePanelProps) {
 return (
 <Box data-panel-id={panelId} sx={{ height: '100%' }}>
 <StateTablePage />
 </Box>
 );
}