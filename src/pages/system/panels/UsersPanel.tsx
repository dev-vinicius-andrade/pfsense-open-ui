import { Box } from '@mui/material';
import { UsersTab } from '../UsersTab';

interface UsersPanelProps {
  panelId: string;
}

export function UsersPanel({ panelId }: UsersPanelProps) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <UsersTab />
    </Box>
  );
}