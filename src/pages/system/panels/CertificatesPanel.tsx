import { Box } from '@mui/material';
import { CertificatesTab } from '../CertificatesTab';

interface CertificatesPanelProps {
  panelId: string;
}

export function CertificatesPanel({ panelId }: CertificatesPanelProps) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <CertificatesTab />
    </Box>
  );
}