import { Box } from '@mui/material';
import { NtpAclTab } from '../companion/NtpAclTab';

export function NtpAclPanel({ panelId }: { panelId: string }) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <NtpAclTab />
    </Box>
  );
}
