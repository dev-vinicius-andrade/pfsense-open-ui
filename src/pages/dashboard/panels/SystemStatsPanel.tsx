import { Box } from '@mui/material';
import { SystemStatsSection } from '../SystemStatsSection';

interface SystemStatsPanelProps {
  panelId: string;
}

export function SystemStatsPanel({ panelId }: SystemStatsPanelProps) {
  return (
    <Box sx={{ height: '100%', overflow: 'auto' }} data-panel-id={panelId}>
      <SystemStatsSection />
    </Box>
  );
}