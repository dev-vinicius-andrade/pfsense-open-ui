import { Box } from '@mui/material';
import { FirmwareTab } from '../FirmwareTab';
import { useSystemContext } from '../SystemContext';

interface FirmwarePanelProps {
 panelId: string;
}

export function FirmwarePanel({ panelId }: FirmwarePanelProps) {
 const { activeTab } = useSystemContext();

 if (activeTab !== 'firmware') {
 return <Box data-panel-id={panelId} sx={{ display: 'none' }} />;
 }

 return (
 <Box data-panel-id={panelId} sx={{ height: '100%' }}>
 <FirmwareTab />
 </Box>
 );
}