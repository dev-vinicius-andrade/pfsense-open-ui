import { Box } from '@mui/material';
import { NtpClocksTab } from '../companion/NtpClocksTab';

export function NtpClocksPanel({ panelId }: { panelId: string }) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <NtpClocksTab />
    </Box>
  );
}
