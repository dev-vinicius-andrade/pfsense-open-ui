import { Box } from '@mui/material';
import { FirmwareTab } from '../FirmwareTab';

interface FirmwarePanelProps {
  panelId: string;
}

export function FirmwarePanel({ panelId }: FirmwarePanelProps) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <FirmwareTab />
    </Box>
  );
}