import { Box } from '@mui/material';
import { VersionAndStatesSection } from '../VersionAndStatesSection';

interface VersionAndStatesPanelProps {
  panelId: string;
}

export function VersionAndStatesPanel({ panelId }: VersionAndStatesPanelProps) {
  return (
    <Box sx={{ height: '100%', overflow: 'auto' }} data-panel-id={panelId}>
      <VersionAndStatesSection />
    </Box>
  );
}