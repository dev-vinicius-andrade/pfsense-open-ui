import { Box } from '@mui/material';
import { CronJobsTab } from '../CronJobsTab';

interface CronJobsPanelProps {
  panelId: string;
}

export function CronJobsPanel({ panelId }: CronJobsPanelProps) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <CronJobsTab />
    </Box>
  );
}