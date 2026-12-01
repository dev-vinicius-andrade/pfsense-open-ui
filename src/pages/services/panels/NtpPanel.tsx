import { Box } from '@mui/material';
import { NtpTab } from '../NtpTab';

interface NtpPanelProps {
  panelId: string;
}

export function NtpPanel({ panelId }: NtpPanelProps) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <NtpTab />
    </Box>
  );
}