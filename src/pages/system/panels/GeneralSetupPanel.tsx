import { Box } from '@mui/material';
import { GeneralSetupTab } from '../GeneralSetupTab';

interface GeneralSetupPanelProps {
  panelId: string;
}

export function GeneralSetupPanel({ panelId }: GeneralSetupPanelProps) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <GeneralSetupTab />
    </Box>
  );
}