import { Box } from '@mui/material';
import { FactoryResetTab } from '../FactoryResetTab';

export function FactoryResetPanel({ panelId }: { panelId: string }) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <FactoryResetTab />
    </Box>
  );
}
