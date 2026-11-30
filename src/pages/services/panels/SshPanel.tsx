import { Box } from '@mui/material';
import { SshTab } from '../SshTab';
import { useServicesContext } from '../ServicesContext';

interface SshPanelProps {
 panelId: string;
}

export function SshPanel({ panelId }: SshPanelProps) {
 const { activeTab } = useServicesContext();

 if (activeTab !== 'ssh') {
 return <Box data-panel-id={panelId} sx={{ display: 'none' }} />;
 }

 return (
 <Box data-panel-id={panelId} sx={{ height: '100%' }}>
 <SshTab />
 </Box>
 );
}