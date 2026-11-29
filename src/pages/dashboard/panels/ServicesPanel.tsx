import { Box } from '@mui/material';
import { ServicesSection } from '../ServicesSection';

interface ServicesPanelProps {
  panelId: string;
}

export function ServicesPanel({ panelId }: ServicesPanelProps) {
  return (
    <Box sx={{ height: '100%', overflow: 'auto' }} data-panel-id={panelId}>
      <ServicesSection />
    </Box>
  );
}