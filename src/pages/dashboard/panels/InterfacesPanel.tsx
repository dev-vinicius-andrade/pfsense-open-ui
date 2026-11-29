import { Box } from '@mui/material';
import { InterfacesSection } from '../InterfacesSection';

interface InterfacesPanelProps {
  panelId: string;
}

export function InterfacesPanel({ panelId }: InterfacesPanelProps) {
  return (
    <Box sx={{ height: '100%', overflow: 'auto' }} data-panel-id={panelId}>
      <InterfacesSection />
    </Box>
  );
}