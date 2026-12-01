import { Box } from '@mui/material';
import { SshTab } from '../SshTab';

interface SshPanelProps {
  panelId: string;
}

export function SshPanel({ panelId }: SshPanelProps) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <SshTab />
    </Box>
  );
}