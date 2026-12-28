import { Box } from '@mui/material';
import { BackupTab } from '../BackupTab';

export function BackupPanel({ panelId }: { panelId: string }) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <BackupTab />
    </Box>
  );
}
