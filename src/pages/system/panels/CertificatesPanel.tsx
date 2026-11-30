import { Box } from '@mui/material';
import { CertificatesTab } from '../CertificatesTab';
import { useSystemContext } from '../SystemContext';

interface CertificatesPanelProps {
 panelId: string;
}

export function CertificatesPanel({ panelId }: CertificatesPanelProps) {
 const { activeTab } = useSystemContext();

 if (activeTab !== 'certificates') {
 return <Box data-panel-id={panelId} sx={{ display: 'none' }} />;
 }

 return (
 <Box data-panel-id={panelId} sx={{ height: '100%' }}>
 <CertificatesTab />
 </Box>
 );
}