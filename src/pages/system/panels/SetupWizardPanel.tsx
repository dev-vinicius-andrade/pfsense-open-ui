import { Box } from '@mui/material';
import { SetupWizard } from '../SetupWizard';

export function SetupWizardPanel({ panelId }: { panelId: string }) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%', overflow: 'auto' }}>
      <SetupWizard />
    </Box>
  );
}
